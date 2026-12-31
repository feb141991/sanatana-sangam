/**
 * /invite/[userId] — Personalised referral landing page.
 *
 * Public route (no auth required). Shows who invited you, their tradition,
 * and a compelling CTA to join. Resolves the core conversion gap where
 * InviteCard previously shared /?ref=userId which dumped cold visitors at the
 * login wall and silently lost the ref param.
 *
 * Pipeline:
 *   InviteCard share → /invite/:userId → /join?ref=:code → /signup?ref=:code
 *   → profile.referred_by_code stored on account creation
 */

export const dynamic = 'force-dynamic';

import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import { createAdminClient } from '@/lib/supabase-admin';
import { SUPABASE_INTERACTIVE_TIMEOUT_MS } from '@/lib/supabase-timeouts';

// Same deterministic code as HomeDashboard → InviteModal (6 hex chars, uppercase)
function generateInviteCode(userId: string): string {
  return userId.replace(/-/g, '').slice(-6).toUpperCase();
}

interface TraditionCopy {
  symbol: string;
  label: string;
  headline: string;
  subline: string;
  bullets: string[];
  accentHex: string;
}

const TRADITION_COPY: Record<string, TraditionCopy> = {
  hindu: {
    symbol: '🕉️',
    label: 'Sanatan Dharma',
    headline: 'Make room for daily practice',
    subline: 'Shoonaya is rooted in Sanatan Dharma, with sacred time, practice, and learning experiences.',
    bullets: ['Explore your local Panchang and selected observances', 'Return to Japa, sadhana, scripture, and reflection', 'Connect through family and community features'],
    accentHex: '#C5A059',
  },
  sikh: {
    symbol: '☬',
    label: 'Sikhi',
    headline: 'Waheguru Ji Ka Khalsa, Waheguru Ji Ki Fateh',
    subline: 'Explore selected Sikh teachings and experiences in their own context where available.',
    bullets: ['Explore sacred time and selected observances', 'Return to practice, scripture, and reflection', 'Connect through family and community features'],
    accentHex: '#4f9ef8',
  },
  buddhist: {
    symbol: '☸️',
    label: 'Bauddha Dharma',
    headline: 'Make space for reflection',
    subline: 'Explore selected Buddhist teachings and reflective practices in their own context where available.',
    bullets: ['Explore sacred time and selected observances', 'Return to practice, scripture, and reflection', 'Connect through family and community features'],
    accentHex: '#8fa054',
  },
  jain: {
    symbol: '🤲',
    label: 'Jain Dharma',
    headline: 'Jai Jinendra',
    subline: 'Explore selected Jain teachings, observances, and practice references in their own context where available.',
    bullets: ['Explore sacred time and selected observances', 'Return to practice, scripture, and reflection', 'Connect through family and community features'],
    accentHex: '#c09a5e',
  },
  other: {
    symbol: '✨',
    label: 'Dharmic practice',
    headline: 'Know when tomorrow is sacred.',
    subline: 'Festival and vrat reminders, Panchang and daily practice in one calm place.',
    bullets: ['Explore your local Panchang and selected observances', 'Return to daily practice, scripture, and reflection', 'Connect through family and community features'],
    accentHex: '#C5A059',
  },
};

interface PageProps {
  params: Promise<{ userId: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { userId } = await params;
  const supabase = createAdminClient({ timeoutMs: SUPABASE_INTERACTIVE_TIMEOUT_MS });
  const { data: profileRaw } = await supabase
    .from('profiles')
    .select('username')
    .eq('id', userId)
    .maybeSingle();
  const profile = profileRaw as { username: string | null } | null;

  const name = profile?.username ?? 'A seeker';
  const copy = TRADITION_COPY.other;

  const title = `${name} invited you to Shoonaya`;
  const description = copy.subline;

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      url: `${process.env.NEXT_PUBLIC_APP_URL ?? 'https://www.shoonaya.com'}/invite/${userId}`,
      siteName: 'Shoonaya',
      type: 'website',
    },
    twitter: {
      card: 'summary',
      title,
      description,
    },
  };
}

export default async function InvitePage({ params }: PageProps) {
  const { userId } = await params;

  // Validate UUID shape before hitting the DB
  const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  if (!UUID_RE.test(userId)) notFound();

  const supabase = createAdminClient({ timeoutMs: SUPABASE_INTERACTIVE_TIMEOUT_MS });
  const { data: profileRaw } = await supabase
    .from('profiles')
    .select('username, avatar_url')
    .eq('id', userId)
    .maybeSingle();
  const profile = profileRaw as {
    username: string | null;
    avatar_url: string | null;
  } | null;

  if (!profile) notFound();

  const name = profile.username ?? 'A seeker';
  const firstName = name.split(' ')[0];
  const copy = TRADITION_COPY.other;
  const inviteCode = generateInviteCode(userId);
  const joinHref = `/join?ref=${encodeURIComponent(inviteCode)}`;
  const accent = copy.accentHex;

  return (
    <main
      className="min-h-screen flex items-center justify-center px-4 py-12"
      style={{ background: 'radial-gradient(ellipse at top, #1a1107 0%, #0c0a06 60%)' }}
    >
      <div
        className="w-full max-w-md rounded-[2rem] p-8"
        style={{
          background: 'rgba(255,255,255,0.04)',
          border: `1px solid ${accent}30`,
          boxShadow: `0 0 60px ${accent}18`,
        }}
      >
        {/* Tradition symbol */}
        <div className="text-center mb-6">
          <div
            className="inline-flex items-center justify-center w-16 h-16 rounded-2xl text-3xl mb-4"
            style={{ background: `${accent}15`, border: `1px solid ${accent}30` }}
          >
            {copy.symbol}
          </div>
          <p className="text-[10px] uppercase tracking-[0.22em] mb-1" style={{ color: `${accent}99` }}>
            {copy.label}
          </p>
        </div>

        {/* Inviter identity */}
        <div className="flex items-center gap-3 mb-6 p-3 rounded-xl" style={{ background: `${accent}0a`, border: `1px solid ${accent}18` }}>
          {profile.avatar_url ? (
            <Image
              src={profile.avatar_url}
              alt={name}
              width={40}
              height={40}
              className="rounded-full w-10 h-10 object-cover shrink-0"
            />
          ) : (
            <div
              className="w-10 h-10 rounded-full flex items-center justify-center text-sm font-bold shrink-0"
              style={{ background: `${accent}25`, color: accent }}
            >
              {firstName[0]?.toUpperCase()}
            </div>
          )}
          <div>
            <p className="text-[11px]" style={{ color: 'rgba(255,255,255,0.5)' }}>
              Your personal invitation from
            </p>
            <p className="text-sm font-semibold" style={{ color: 'rgba(255,255,255,0.9)' }}>
              {name}
            </p>
          </div>
        </div>

        {/* Headline */}
        <h1
          className="text-2xl font-bold text-center mb-2 leading-snug"
          style={{ color: 'rgba(255,255,255,0.92)' }}
        >
          {copy.headline}
        </h1>
        <p className="text-sm text-center mb-6 leading-relaxed" style={{ color: 'rgba(255,255,255,0.5)' }}>
          {firstName} uses Shoonaya for their daily practice. {copy.subline}
        </p>

        {/* Feature bullets */}
        <ul className="space-y-2 mb-8">
          {copy.bullets.map((bullet) => (
            <li key={bullet} className="flex items-start gap-2.5 text-sm" style={{ color: 'rgba(255,255,255,0.7)' }}>
              <span className="mt-0.5 text-xs shrink-0" style={{ color: accent }}>✓</span>
              {bullet}
            </li>
          ))}
        </ul>

        {/* CTA */}
        <Link
          href={joinHref}
          className="block w-full text-center rounded-2xl px-5 py-3.5 text-sm font-bold transition-all active:scale-95"
          style={{
            background: accent,
            color: '#0E0E0F',
            boxShadow: `0 0 20px ${accent}44`,
          }}
        >
          Accept {firstName}&apos;s invitation →
        </Link>

        <p className="text-center text-[10px] mt-4" style={{ color: 'rgba(255,255,255,0.28)' }}>
          Free to join · No credit card required
        </p>

        {/* Already have account */}
        <div className="mt-4 text-center">
          <Link
            href="/login"
            className="text-xs"
            style={{ color: `${accent}77` }}
          >
            Already have an account? Sign in
          </Link>
        </div>
      </div>
    </main>
  );
}
