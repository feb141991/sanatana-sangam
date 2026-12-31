import { OFFICIAL_ENTITY_NAME, OFFICIAL_SOCIAL_LINKS, OFFICIAL_STORE_LINKS } from '@/config/official-links';
import { SUPPORT_EMAIL } from '@/lib/config';

/**
 * The footer of every e-mail.
 *
 * Every e-mail ends with the moon, the promise and the social pages. `full` (welcome, invitation, festivals, digest) also
 * offers the app; `quiet` (account and security mail) does not, because asking somebody to install the app they are
 * leaving would be out of place.
 *
 * Tables and inline styles only: Outlook ignores most CSS, and some apps drop the <style> block. Every picture has words
 * beside it or as its alt text, because many inboxes hide pictures at first. Links and pictures use the public
 * website address even in development, where a local address would be dead in an inbox.
 */
export type EmailFooterKind = 'full' | 'quiet';

const SITE = 'https://www.shoonaya.com';
const NIGHT = '#1A140E';
const IVORY = '#FAF6EF';
const SAND = '#CFC2AE';
const GOLD = '#E3C27E';
const HAIRLINE = '#3A2F22';
const SANS = "-apple-system,'Segoe UI',Roboto,Arial,sans-serif";

const SOCIAL = [
  { name: 'Instagram', file: 'instagram', url: OFFICIAL_SOCIAL_LINKS.instagram },
  { name: 'YouTube', file: 'youtube', url: OFFICIAL_SOCIAL_LINKS.youtube },
  { name: 'Facebook', file: 'facebook', url: OFFICIAL_SOCIAL_LINKS.facebook },
  { name: 'LinkedIn', file: 'linkedin', url: OFFICIAL_SOCIAL_LINKS.linkedin },
];

function textLink(url: string, words: string, color = SAND): string {
  return `<a href="${url}" style="color:${color};text-decoration:underline;white-space:nowrap">${words}</a>`;
}

const DOT = '<span style="color:#8F806B">&nbsp;&nbsp;&middot;&nbsp;&nbsp;</span>';

/** The app, for iPhone too once it is in the App Store. The Google Play page is the only store page that is live. */
const STORE_BUTTON = `<a href="${OFFICIAL_STORE_LINKS.googlePlayCanonical}" style="display:inline-block;border:1px solid ${GOLD};border-radius:12px;padding:12px 20px;color:${GOLD};font-size:14px;font-weight:bold;text-decoration:none">Get the app on Google Play</a>`;

const SOCIAL_ROW = `<table role="presentation" cellpadding="0" cellspacing="0" border="0" align="center" style="margin:0 auto"><tr>${SOCIAL.map(
  ({ name, file, url }) => `<td style="padding:0 2px"><a href="${url}" style="display:block;color:${GOLD};font-size:12px;text-decoration:none"><img src="${SITE}/email/${file}.png" width="44" height="44" alt="${name}" style="display:block;border:0"></a></td>`,
).join('')}</tr></table>`;

/**
 * `optionalMailHtml` is the reason, unsubscribe link and postal address of optional mail, already escaped. `year` is left
 * out of the sign-in templates, which are pasted once and would go stale.
 */
export function emailFooterHtml(kind: EmailFooterKind, optionalMailHtml = '', year?: number): string {
  const row = (html: string, padding: string) => `<tr><td align="center" style="padding:${padding}">${html}</td></tr>`;
  const rows = [
    row(`<img src="${SITE}/email/emblem.png" width="56" height="56" alt="" style="display:block;border:0;margin:0 auto"><div style="font-family:Georgia,serif;font-size:20px;font-weight:bold;color:${IVORY};margin-top:6px">Shoonaya</div>`, '30px 24px 0'),
    row(`<img src="${SITE}/email/moons.png" width="252" height="36" alt="" style="display:block;border:0;margin:0 auto"><div style="font-family:Georgia,serif;font-size:21px;line-height:1.35;font-style:italic;color:${GOLD};margin-top:12px">Know when tomorrow is sacred.</div>`, '18px 24px 0'),
    ...(kind === 'full' ? [row(STORE_BUTTON, '20px 24px 0')] : []),
    row(SOCIAL_ROW, '16px 24px 0'),
    row(`<div style="border-top:1px solid ${HAIRLINE};padding-top:20px">Need help? Write to ${textLink(`mailto:${SUPPORT_EMAIL}`, SUPPORT_EMAIL, GOLD)}</div>`, '24px 24px 0'),
    row([
      textLink(SITE, 'Website'),
      textLink(`${SITE}/contact`, 'Contact'),
      textLink(`${SITE}/privacy`, 'Privacy'),
      textLink(`${SITE}/terms`, 'Terms'),
    ].join(DOT), '16px 24px 0'),
    row(optionalMailHtml || 'This is a service message, so it has no unsubscribe link.', '20px 24px 0'),
    row(`${year ? `© ${year} ` : ''}Shoonaya by ${OFFICIAL_ENTITY_NAME}`, '16px 24px 30px'),
  ];
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${NIGHT}" style="background:${NIGHT};color:${SAND};font-family:${SANS};font-size:13px;line-height:1.6">
${rows.join('\n')}
</table>`;
}

/** Colours a caller needs to style what it passes in. */
export const EMAIL_FOOTER_LINK_STYLE = `color:${GOLD};text-decoration:underline`;
