/**
 * The e-mail that goes with a Kutumb invitation. The app calls the family circle "Kutumb"; a family often names it
 * "Sharma Family" or "... Parivar", and that name is then used as it is.
 */
const ALREADY_SAYS_FAMILY = /\b(kutumb|kul|family|parivaar|parivar|pariwar)\b/i;

export function kutumbPhrase(name: string | null | undefined): string {
  const family = name?.trim();
  if (!family) return 'their Kutumb';
  return ALREADY_SAYS_FAMILY.test(family) ? family : `the ${family} Kutumb`;
}

export function buildKutumbInviteEmail(input: { inviterName: string | null | undefined; kutumbName: string | null | undefined }) {
  const inviter = input.inviterName?.trim() || 'A Shoonaya family member';
  const kutumb = kutumbPhrase(input.kutumbName);
  return {
    subject: `${inviter} invited you to ${kutumb}`,
    title: `${inviter} invited you to ${kutumb}`,
    body: `${inviter} has invited you to join ${kutumb}, a private family circle on Shoonaya.\n\nOpen the invitation to read it and choose whether to join.\n\nIf you were not expecting this, you can ignore this email.`,
    ctaText: 'View invitation',
  };
}
