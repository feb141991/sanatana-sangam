import { APP, SUPPORT_EMAIL } from '@/lib/config';
import { EMAIL_FOOTER_LINK_STYLE, emailFooterHtml, type EmailFooterKind } from '@/lib/email-footer';

const SHOONAYA_GOLD = '#C5A059';
const SHOONAYA_IVORY = '#FAF6EF';
const SHOONAYA_TEXT = '#1A140E';
/** Button fill. Passes 4.5:1; white on the lighter gold was 2.46:1. */
const SHOONAYA_DEEP_GOLD = '#8A5A14';

/** Sends from a domain verified with the provider. SHOONAYA_EMAIL_FROM overrides it. */
const DEFAULT_SENDER = 'Shoonaya <noreply@mail.shoonaya.com>';

export interface EmailFounderNote {
  headline: string;
  authorName: string;
  authorRole: string;
  avatarUrl: string;
}

export interface EmailOptions {
  to: string;
  subject: string;
  shloka: string;
  meaning: string;
  title: string;
  body: string;
  ctaText: string;
  ctaUrl: string;
  unsubUrl?: string;
  unsubType?: 'newsletter' | 'festivals';
  /** The line an inbox shows beside the subject. Taken from the body when not given. */
  preheader?: string;
  /** Optional mail always gets the full footer. Everything else is quiet unless it asks. */
  footer?: EmailFooterKind;
  /** Overrides default SUPPORT_EMAIL reply-to for founder-answered messages. */
  replyTo?: string;
  /** Overrides display name while preserving the verified sender email domain. */
  fromName?: string;
  /** Renders a founder letter header block (headline, circular avatar, name, role). */
  founderNote?: EmailFounderNote;
}

export type EmailSendResult =
  | { success: true; id?: string }
  | { success: false; error: string; retryable: boolean; status?: number };

/**
 * Builds the Shoonaya Zenith-themed HTML wrapper for all emails.
 */
export function escapeEmailHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[character]!);
}

function safeHttpUrl(value: string): URL | null {
  try {
    const url = new URL(value, APP.BASE_URL);
    return url.protocol === 'http:' || url.protocol === 'https:' ? url : null;
  } catch {
    return null;
  }
}

/**
 * The sender's postal address for commercial mail, from SHOONAYA_POSTAL_ADDRESS (up to four lines, newline separated). Shown only on mail
 * that carries an unsubscribe link. Nothing is invented: unset means no address line, and the founder owns the text.
 */
function postalAddressHtml(): string {
  const raw = process.env.SHOONAYA_POSTAL_ADDRESS?.trim();
  if (!raw) return '';
  const lines = raw.slice(0, 400).split(/\r?\n/).map((line) => line.trim()).filter(Boolean).slice(0, 4);
  return lines.length > 0 ? `<br><br>${lines.map(escapeEmailHtml).join('<br>')}` : '';
}

function reasonLine(unsubType: EmailOptions['unsubType']): string {
  const what = unsubType === 'newsletter'
    ? 'the Shoonaya digest'
    : unsubType === 'festivals'
      ? 'festival emails from Shoonaya'
      : 'optional emails from Shoonaya';
  return `You are receiving this because you chose to get ${what}. You can change this at any time in the Shoonaya app under Settings, then Email.`;
}

const INLINE_MARKS = /\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)\)|(https?:\/\/[^\s<>()[\]"']*[^\s<>()[\]"'.,;:!?])|\*\*([^*\n]+)\*\*|\*(?=\S)([^*\n]*?\S)\*/g;

/** Links, bare web addresses, bold and italic. Everything else is escaped. */
function renderInline(text: string): string {
  let html = '';
  let last = 0;
  for (const match of text.matchAll(INLINE_MARKS)) {
    const [whole, linkText, linkUrl, bareUrl, bold, italic] = match;
    html += escapeEmailHtml(text.slice(last, match.index));
    last = (match.index ?? 0) + whole.length;
    const address = linkUrl ?? bareUrl;
    if (address) {
      const url = safeHttpUrl(address);
      html += url
        ? `<a href="${escapeEmailHtml(url.toString())}">${linkText ? renderInline(linkText) : escapeEmailHtml(address)}</a>`
        : escapeEmailHtml(whole);
    } else if (bold) {
      html += `<strong>${renderInline(bold)}</strong>`;
    } else {
      html += `<em>${renderInline(italic ?? '')}</em>`;
    }
  }
  return html + escapeEmailHtml(text.slice(last));
}

const HEADING_LINE = /^#{1,6}\s+(.+?)(?:\s+#+)?$/;
const RULE_LINE = /^([-*_])\1{2,}$/;
const BULLET_LINE = /^[-*•]\s+(.+)$/;
const NUMBERED_LINE = /^\d{1,2}[.)]\s+(.+)$/;

/**
 * The body as HTML. Campaigns are written in Markdown and the app's own messages in plain paragraphs: both keep their
 * line breaks. Raw HTML in a body is never passed through.
 */
export function renderEmailBody(body: string): string {
  const out: string[] = [];
  let paragraph: string[] = [];
  let list: { tag: 'ul' | 'ol'; items: string[] } | null = null;
  const endParagraph = () => {
    if (paragraph.length) out.push(`<p>${paragraph.map(renderInline).join('<br>')}</p>`);
    paragraph = [];
  };
  const endList = () => {
    if (list) out.push(`<${list.tag}>${list.items.map((item) => `<li>${renderInline(item)}</li>`).join('')}</${list.tag}>`);
    list = null;
  };

  for (const raw of body.split(/\r\n?|\n/)) {
    const line = raw.trim();
    const heading = HEADING_LINE.exec(line);
    const bullet = BULLET_LINE.exec(line);
    const numbered = NUMBERED_LINE.exec(line);
    if (!line) {
      endParagraph();
      endList();
    } else if (RULE_LINE.test(line)) {
      endParagraph();
      endList();
      out.push('<hr>');
    } else if (heading) {
      endParagraph();
      endList();
      out.push(`<h2>${renderInline(heading[1])}</h2>`);
    } else if (bullet || numbered) {
      endParagraph();
      const tag = bullet ? 'ul' : 'ol';
      if (list && list.tag !== tag) endList();
      list ??= { tag, items: [] };
      list.items.push((bullet ?? numbered)![1]);
    } else {
      endList();
      paragraph.push(line);
    }
  }
  endParagraph();
  endList();
  return out.join('\n');
}

/** The first real sentence of the body, without its marks: what an inbox shows beside the subject. */
export function emailPreheader(body: string): string {
  const lines = body.split(/\r\n?|\n/).map((line) => line.trim())
    .filter((line) => line && !HEADING_LINE.test(line) && !RULE_LINE.test(line));
  const picked = (lines.find((line) => line.length >= 30) ?? lines[0] ?? '')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/https?:\/\/\S+/g, '')
    .replace(/^(?:[-*•]|\d{1,2}[.)])\s+/, '')
    .replace(/\*/g, '')
    .trim();
  return picked.length > 130 ? `${picked.slice(0, 127).trimEnd()}…` : picked;
}

function founderNoteHtml(note: EmailFounderNote): string {
  const safeAvatar = safeHttpUrl(note.avatarUrl);
  const avatarCell = safeAvatar
    ? `<td width="64" valign="middle" style="padding:0 12px 0 0"><img src="${escapeEmailHtml(safeAvatar.toString())}" width="52" height="52" alt="${escapeEmailHtml(note.authorName)}" style="display:block;border:0;border-radius:26px"></td>`
    : '';
  return `<h1>${escapeEmailHtml(note.headline)}</h1>
<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 18px">
  <tr>
    ${avatarCell}<td valign="middle">
      <div style="font-size:15px;font-weight:bold;color:${SHOONAYA_TEXT};line-height:1.3">${escapeEmailHtml(note.authorName)}</div>
      <div style="font-size:13px;color:#854F0B;line-height:1.35">${escapeEmailHtml(note.authorRole)}</div>
    </td>
  </tr>
</table>`;
}

export function buildPremiumHtml({ shloka, meaning, title, body, ctaText, ctaUrl, unsubUrl, unsubType, preheader, footer, founderNote }: Omit<EmailOptions, 'to' | 'subject'>) {
  const safeCtaUrl = safeHttpUrl(ctaUrl) ?? new URL('https://www.shoonaya.com');
  const safeUnsubUrl = unsubUrl ? safeHttpUrl(unsubUrl) : null;
  const categoryUnsubUrl = safeUnsubUrl ? new URL(safeUnsubUrl) : null;
  categoryUnsubUrl?.searchParams.set('type', unsubType ?? 'all');
  const unsubscribeLabel = unsubType === 'newsletter'
    ? 'Unsubscribe from the digest'
    : unsubType === 'festivals'
      ? 'Unsubscribe from festival emails'
      : 'Unsubscribe from optional emails';
  const optionalMail = categoryUnsubUrl
    ? `${escapeEmailHtml(reasonLine(unsubType))}<br><a href="${escapeEmailHtml(categoryUnsubUrl.toString())}" style="${EMAIL_FOOTER_LINK_STYLE}">${unsubscribeLabel}</a>${postalAddressHtml()}`
    : '';
  const inboxLine = preheader ?? emailPreheader(body);
  const topBannerHtml = founderNote
    ? `<div style="height:4px;background:${SHOONAYA_GOLD};font-size:0;line-height:0">&nbsp;</div>`
    : `<div class="header">
          <div class="logo-text">Shoonaya</div>
          <div class="subtitle">Find your infinite.</div>
        </div>`;

  return `
    <!DOCTYPE html>
    <html lang="en">
    <head>
      <meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1">
      <style>
        body { font-family: -apple-system, 'Segoe UI', Roboto, Arial, sans-serif; background-color: ${SHOONAYA_IVORY}; color: ${SHOONAYA_TEXT}; margin: 0; padding: 0; }
        .container { max-width: 600px; margin: 24px auto; background: #ffffff; border-radius: 16px; overflow: hidden; border: 1px solid #EAE2D5; }
        .header { padding: 22px 28px 16px; border-bottom: 3px solid ${SHOONAYA_GOLD}; }
        .logo-text { font-family: Georgia, serif; font-size: 24px; font-weight: bold; color: ${SHOONAYA_TEXT}; }
        .subtitle { font-size: 13px; color: #854F0B; margin-top: 2px; }
        .content { padding: 24px 28px 28px; font-size: 16px; line-height: 1.6; }
        .content h1 { font-family: Georgia, serif; font-size: 22px; line-height: 1.3; margin: 0 0 16px; }
        .content h2 { font-family: Georgia, serif; font-size: 17px; line-height: 1.4; margin: 22px 0 8px; }
        .content p { margin: 0 0 14px; }
        .content ul, .content ol { margin: 0 0 14px; padding-left: 22px; }
        .content li { margin-bottom: 6px; }
        .content hr { border: 0; border-top: 1px solid #EAE2D5; margin: 18px 0; }
        .content a { color: ${SHOONAYA_DEEP_GOLD}; }
        .shloka { font-family: Georgia, serif; font-style: italic; font-size: 18px; margin-bottom: 20px; }
        .meaning { font-size: 14px; color: #854F0B; margin-bottom: 24px; }
        .content a.button { display: inline-block; margin-top: 8px; background: ${SHOONAYA_DEEP_GOLD}; color: #ffffff !important; padding: 14px 26px; border-radius: 12px; text-decoration: none; font-weight: bold; font-size: 15px; }
      </style>
    </head>
    <body>
      <div style="display:none;max-height:0;overflow:hidden;mso-hide:all">${escapeEmailHtml(inboxLine)}</div>
      <div class="container">
        ${topBannerHtml}
        <div class="content">
          ${founderNote ? founderNoteHtml(founderNote) : `<h1>${escapeEmailHtml(title)}</h1>`}
          ${shloka ? `<div class="shloka">“${escapeEmailHtml(shloka)}”</div>` : ''}
          ${meaning ? `<div class="meaning">${escapeEmailHtml(meaning)}</div>` : ''}
          ${renderEmailBody(body)}
          <p><a href="${escapeEmailHtml(safeCtaUrl.toString())}" class="button">${escapeEmailHtml(ctaText)}</a></p>
        </div>
        ${emailFooterHtml(optionalMail ? 'full' : footer ?? 'quiet', optionalMail, new Date().getFullYear())}
      </div>
    </body>
    </html>
  `;
}

function senderWithDisplayName(baseSender: string, fromName?: string): string {
  const cleanName = fromName?.replace(/[\r\n<>"]+/g, ' ').trim();
  if (!cleanName) return baseSender;
  const match = /<([^>\s]+)>/.exec(baseSender);
  const address = match ? match[1] : baseSender.trim();
  return address ? `${cleanName} <${address}>` : baseSender;
}

/**
 * Sends a premium themed email via Resend. An outbox idempotency key is
 * forwarded to Resend so a retry after an ambiguous network response does not
 * create a second message during Resend's 24-hour idempotency window.
 */
async function sendResendEmail(input: {
  to: string;
  subject: string;
  html: string;
  from?: string;
  fromName?: string;
  replyTo?: string;
  idempotencyKey?: string;
  unsubUrl?: string;
  unsubType?: 'newsletter' | 'festivals';
}): Promise<EmailSendResult> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    return { success: false, error: 'email_provider_not_configured', retryable: true };
  }

  try {
    const headers: Record<string, string> = {
      'Authorization': `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    };
    if (input.idempotencyKey) headers['Idempotency-Key'] = input.idempotencyKey;

    const requestHeaders: Record<string, string> = {};
    if (input.unsubUrl) {
      const oneClickUrl = safeHttpUrl(input.unsubUrl);
      if (oneClickUrl) {
        oneClickUrl.searchParams.set('type', input.unsubType ?? 'all');
        requestHeaders['List-Unsubscribe'] = `<${oneClickUrl.toString()}>`;
        requestHeaders['List-Unsubscribe-Post'] = 'List-Unsubscribe=One-Click';
      }
    }

    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers,
      signal: AbortSignal.timeout(10_000),
      body: JSON.stringify({
        from: senderWithDisplayName(input.from ?? process.env.SHOONAYA_EMAIL_FROM ?? DEFAULT_SENDER, input.fromName),
        reply_to: (input.replyTo ?? SUPPORT_EMAIL).replace(/[\r\n]+/g, '').trim(),
        to: [input.to],
        subject: input.subject,
        html: input.html,
        ...(Object.keys(requestHeaders).length > 0 ? { headers: requestHeaders } : {}),
      }),
    });

    if (!response.ok) {
      // Resend returns 409 when the same idempotency key is reused with a
      // different request body. Retrying that unchanged row cannot recover.
      const retryable = response.status === 408 || response.status === 429 || response.status >= 500;
      return {
        success: false,
        error: response.status === 429 ? 'provider_rate_limited' : `provider_http_${response.status}`,
        retryable,
        status: response.status,
      };
    }

    const body: unknown = await response.json().catch(() => null);
    const id = typeof body === 'object' && body !== null && 'id' in body && typeof body.id === 'string'
      ? body.id
      : undefined;
    return { success: true, ...(id ? { id } : {}) };
  } catch (err) {
    const isTimeout = err instanceof Error && err.name === 'TimeoutError';
    return { success: false, error: isTimeout ? 'provider_timeout' : 'provider_network_error', retryable: true };
  }
}

export async function sendShoonayaEmail(
  options: EmailOptions,
  delivery: { idempotencyKey?: string } = {},
): Promise<EmailSendResult> {
  return sendResendEmail({
    to: options.to,
    subject: options.subject,
    html: buildPremiumHtml(options),
    fromName: options.fromName,
    replyTo: options.replyTo,
    idempotencyKey: delivery.idempotencyKey,
    unsubUrl: options.unsubUrl,
    unsubType: options.unsubType,
  });
}
