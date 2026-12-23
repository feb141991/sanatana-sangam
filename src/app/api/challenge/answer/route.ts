import { SUPABASE_CRON_TIMEOUT_MS } from '@/lib/supabase-timeouts';
import { NextRequest, NextResponse } from 'next/server';
import { createServerSupabaseClient } from '@/lib/supabase-server';
import { createAdminClient } from '@/lib/supabase-admin';
import { assertNotBanned } from '@/lib/api-guards';
import { awardKarmaOnce } from '@/lib/karma-once';

export async function POST(req: NextRequest) {
  const supabase = await createServerSupabaseClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const banned = await assertNotBanned(supabase, user.id);
  if (banned) return banned;

  try {
    const { question_id, selected_idx } = await req.json();

    if (!question_id || typeof selected_idx !== 'number') {
      return NextResponse.json({ error: 'question_id and selected_idx are required.' }, { status: 400 });
    }

    // 1. Fetch question details
    const { data: question, error: questionError } = await supabase
      .from('challenge_questions')
      .select('id, pack_id, correct_option_idx, explanation')
      .eq('id', question_id)
      .maybeSingle();

    if (questionError) throw questionError;
    if (!question) {
      return NextResponse.json({ error: 'Question not found.' }, { status: 404 });
    }

    // 2. Fetch pack details
    const { data: pack, error: packError } = await supabase
      .from('challenge_packs')
      .select('id, is_free, challenge_id')
      .eq('id', question.pack_id)
      .maybeSingle();

    if (packError) throw packError;
    if (!pack) {
      return NextResponse.json({ error: 'Pack not found.' }, { status: 404 });
    }

    // 3. Fetch user progress for this pack
    let { data: progress, error: progressError } = await supabase
      .from('user_challenge_progress')
      .select('unlocked, completed, score, answers')
      .eq('user_id', user.id)
      .eq('pack_id', pack.id)
      .maybeSingle();

    if (progressError) throw progressError;

    const isUnlocked = pack.is_free || (progress && progress.unlocked);
    if (!isUnlocked) {
      return NextResponse.json({ error: 'Pack is locked. Unlock it first.' }, { status: 403 });
    }

    // 4. Initialize progress if it doesn't exist (e.g. for free packs)
    let answers = progress?.answers || {};
    let score = progress?.score || 0;
    let completed = progress?.completed || false;

    // 5. If question already answered, return cached result
    if (answers[question.id]) {
      return NextResponse.json({
        success: true,
        correct: answers[question.id].is_correct,
        correct_option_idx: question.correct_option_idx,
        explanation: question.explanation,
        already_answered: true
      });
    }

    // 6. Check if correct
    const isCorrect = selected_idx === question.correct_option_idx;
    answers[question.id] = { selected: selected_idx, is_correct: isCorrect };
    const newScore = isCorrect ? score + 1 : score;

    const today = new Date().toISOString().slice(0, 10);
    let karmaEarned = 0;
    // Each reward is paid once. A failed award is logged and never fails the recorded answer.
    const award = async (reason: string, amount: number) => {
      try {
        karmaEarned += await awardKarmaOnce({ userId: user.id, reason, amount, date: today, sourceRoute: '/api/challenge/answer' });
      } catch (awardError) {
        console.error('[challenge/answer] Karma award failed:', reason, awardError);
      }
    };

    // Award +3 karma for correct answer
    if (isCorrect) {
      await award(`challenge_correct_${question.id}`, 3);
    }

    // 7. Check if pack is now complete
    const { data: packQuestions, error: pqError } = await supabase
      .from('challenge_questions')
      .select('id')
      .eq('pack_id', pack.id);

    if (pqError) throw pqError;
    const totalQuestions = packQuestions?.length || 0;
    const answeredCount = Object.keys(answers).length;
    const packJustCompleted = !completed && answeredCount === totalQuestions;

    if (packJustCompleted) {
      completed = true;

      // Award +15 karma for pack completion
      await award(`challenge_pack_complete_${pack.id}`, 15);

      // Check for perfect score (all questions in the pack answered correctly)
      const isPerfectScore = newScore === totalQuestions;
      if (isPerfectScore) {
        await award(`challenge_perfect_${pack.id}`, 25);
      }
    }

    // 8. Update progress state in DB
    const { error: upsertError } = await supabase
      .from('user_challenge_progress')
      .upsert({
        user_id: user.id,
        pack_id: pack.id,
        unlocked: true,
        completed,
        score: newScore,
        answers,
        updated_at: new Date().toISOString()
      }, { onConflict: 'user_id,pack_id' });

    if (upsertError) throw upsertError;

    // 9. If pack was just completed, check if all challenge packs are completed (Month complete)
    let monthlyChallengeCompleted = false;
    if (packJustCompleted) {
      const { data: siblingPacks, error: siblingError } = await supabase
        .from('challenge_packs')
        .select('id')
        .eq('challenge_id', pack.challenge_id);

      if (siblingError) throw siblingError;

      const siblingPackIds = siblingPacks.map(p => p.id);

      const { data: completedProgressRows, error: compProgressError } = await supabase
        .from('user_challenge_progress')
        .select('pack_id')
        .eq('user_id', user.id)
        .eq('completed', true)
        .in('pack_id', siblingPackIds);

      if (compProgressError) throw compProgressError;

      const completedPackIdsSet = new Set((completedProgressRows || []).map(r => r.pack_id));

      const allCompleted = siblingPackIds.every(id => completedPackIdsSet.has(id));

      if (allCompleted) {
        monthlyChallengeCompleted = true;

        // Award +50 karma for monthly challenge completion
        await award(`monthly_challenge_complete_${pack.challenge_id}`, 50);

        // Award the "monthly_challenge_complete" badge
        const { error: badgeError } = await (createAdminClient({ timeoutMs: SUPABASE_CRON_TIMEOUT_MS }) as any).rpc('award_badge_if_earned', {
          p_user_id: user.id,
          p_badge_slug: 'monthly_challenge_complete',
          p_context: { challenge_id: pack.challenge_id }
        });

        if (badgeError) console.error('[challenge/answer] Badge award error:', badgeError.message);
      }
    }

    return NextResponse.json({
      success: true,
      correct: isCorrect,
      correct_option_idx: question.correct_option_idx,
      explanation: question.explanation,
      karma_earned: karmaEarned,
      pack_completed: packJustCompleted,
      monthly_completed: monthlyChallengeCompleted
    });
  } catch (err: any) {
    console.error('[challenge/answer] POST error:', err);
    return NextResponse.json({ error: 'Failed to submit answer.' }, { status: 500 });
  }
}
