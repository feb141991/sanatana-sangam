import { purgeAfterFromRequestedAt } from '@/lib/account-deletion-policy';
import { APP, SUPPORT_EMAIL } from '@/lib/config';

export type DeletionNoticeKind = 'scheduled' | 'reminder_7d' | 'reminder_1d' | 'completed' | 'cancelled';

const DAY_MS = 24 * 60 * 60 * 1000;

/** Which reminder is due, if any, for a purge at `purgeAfter` as of `now`. */
export function dueDeletionReminder(purgeAfter: string, now: number): 'reminder_7d' | 'reminder_1d' | null {
  const msLeft = new Date(purgeAfter).getTime() - now;
  if (!(msLeft > 0)) return null;
  const daysLeft = Math.ceil(msLeft / DAY_MS);
  if (daysLeft <= 1) return 'reminder_1d';
  if (daysLeft <= 7) return 'reminder_7d';
  return null;
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
}

/**
 * The deletion date is in every subject that is about a date still to come: "tomorrow" or "in 7 days" is wrong as soon
 * as the e-mail is read late.
 */
export function buildDeletionNotice(kind: DeletionNoticeKind, deletionRequestedAt?: string) {
  const ctaUrl = `${APP.BASE_URL}/profile`;

  if (kind === 'completed') {
    return {
      subject: 'Your Shoonaya account has been deleted',
      title: 'Account deletion complete',
      body: 'Your Shoonaya account and associated personal profile data have been deleted.\n\nThis receipt confirms the deletion request completed; records that must be retained for security, legal, or operational reasons may remain only as required.',
      ctaText: 'Visit Shoonaya',
      ctaUrl: APP.BASE_URL,
    };
  }

  if (kind === 'cancelled') {
    return {
      subject: 'Your Shoonaya account is safe',
      title: 'Your account is safe',
      body: `Your deletion request was cancelled, and your account will not be deleted.\n\nIf you did not do this, write to us at ${SUPPORT_EMAIL}.`,
      ctaText: 'Open Shoonaya',
      ctaUrl: APP.BASE_URL,
    };
  }

  if (!deletionRequestedAt) throw new Error('deletion_request_timestamp_required');
  const purgeDate = formatDate(purgeAfterFromRequestedAt(deletionRequestedAt));
  const cancelHow = `To keep your account, open Shoonaya, sign in and tap "Cancel deletion" on your Profile or in Settings before ${purgeDate}.`;
  const notYou = `If you did not ask for this, cancel now and write to us at ${SUPPORT_EMAIL}.`;

  if (kind === 'scheduled') {
    const title = `Your account will be deleted on ${purgeDate}`;
    return {
      subject: `Your Shoonaya account will be deleted on ${purgeDate}`,
      title,
      body: `On ${formatDate(deletionRequestedAt)} we received a request to delete your account.\n\nNothing has been deleted yet, and your reminders have stopped.\n\n${cancelHow} After that it cannot be undone.\n\n${notYou}`,
      ctaText: 'Keep my account',
      ctaUrl,
    };
  }
  const label = kind === 'reminder_1d' ? 'Last reminder' : 'Reminder';
  return {
    subject: `${label}: your Shoonaya account will be deleted on ${purgeDate}`,
    title: `Your account will be deleted on ${purgeDate}`,
    body: `Your account and data will be permanently deleted on ${purgeDate}. This cannot be undone.\n\n${cancelHow}\n\n${notYou}`,
    ctaText: 'Keep my account',
    ctaUrl,
  };
}
