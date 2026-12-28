import { describe, expect, it } from 'vitest';

import { buildKutumbInviteEmail, kutumbPhrase } from './kul-invite-email';

describe('the Kutumb invitation e-mail', () => {
  it('names who invited and the Kutumb in the subject', () => {
    const email = buildKutumbInviteEmail({ inviterName: ' Asha ', kutumbName: 'Verma' });
    expect(email.subject).toBe('Asha invited you to the Verma Kutumb');
    expect(email.title).toBe(email.subject);
    expect(email.body).toContain('private family circle');
    expect(email.body).not.toMatch(/KUL|family family/i);
    expect(email.ctaText).toBe('View invitation');
  });

  it('does not say family twice when the name already says it', () => {
    for (const name of ['Verma Family', 'Verma Parivar', 'Verma Kutumb', 'The Verma Kul']) {
      expect(kutumbPhrase(name)).toBe(name);
    }
    expect(kutumbPhrase('Kulkarni')).toBe('the Kulkarni Kutumb');
  });

  it('stays readable when a name is missing', () => {
    const email = buildKutumbInviteEmail({ inviterName: null, kutumbName: '  ' });
    expect(email.subject).toBe('A Shoonaya family member invited you to their Kutumb');
  });
});
