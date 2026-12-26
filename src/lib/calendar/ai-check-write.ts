/**
 * Writing the AI date check's conclusions back to stored dates.
 *
 * A row a person has settled is left exactly as it is. The check still reports what it found,
 * but every field it would write either records that person's decision or decides whether the
 * public reviewed lists show the row (`audit_status` as much as `verification_status`).
 */

import { buildAIUpdatePayload, type FestivalVerificationResult } from '@/lib/festival-verify';
import { HAND_DECIDED_WRITER } from './hand-decided';

export type AiCheckedRow = {
  id: string;
  date: string;
  observance_definitions?: any;
  verification_status?: string | null;
  locked_for_regeneration?: boolean | null;
  manual_date_override?: string | null;
  final_date_source?: string | null;
  calculated_by?: string | null;
  audit_retry_count?: number | null;
};

export function isSettledByAPerson(row: AiCheckedRow): boolean {
  return row.verification_status === 'verified'
    || row.locked_for_regeneration === true
    || Boolean(row.manual_date_override)
    || row.final_date_source === 'manual_override'
    || HAND_DECIDED_WRITER.test(row.calculated_by ?? '');
}

/** The row a result is about: by id, and only for a result without a matching id by name and date. */
function rowFor(rows: AiCheckedRow[], result: FestivalVerificationResult): AiCheckedRow | undefined {
  return rows.find(row => row.id === result.id)
    ?? rows.find(row => row.observance_definitions?.display_name === result.name && row.date === result.storedDate);
}

export async function applyAiCheckResults(
  supabase: any,
  rows: AiCheckedRow[],
  report: { runAt: string; results: FestivalVerificationResult[] },
): Promise<{ leftAsSettled: number }> {
  let leftAsSettled = 0;

  await Promise.all(report.results.map(async (result) => {
    const row = rowFor(rows, result);
    if (!row) return;
    if (isSettledByAPerson(row)) {
      leftAsSettled += 1;
      return;
    }
    // The check can take minutes, so the conditions are asked again in the write itself: a row
    // approved, held or corrected while it ran matches nothing.
    const { data, error } = await supabase
      .from('observance_occurrences')
      .update(buildAIUpdatePayload(result, report.runAt, row.audit_retry_count ?? 0))
      .eq('id', row.id)
      .or('verification_status.is.null,verification_status.neq.verified')
      .eq('locked_for_regeneration', false)
      .is('manual_date_override', null)
      .neq('final_date_source', 'manual_override')
      .select('id');
    if (error) console.error(`[ai-check] could not write ${row.id}:`, error.message);
    else if (!data?.length) leftAsSettled += 1;
  }));

  return { leftAsSettled };
}
