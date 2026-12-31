import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { buildPremiumHtml, emailPreheader, escapeEmailHtml, renderEmailBody, sendShoonayaEmail } from './email';

const fetchMock = vi.fn();

beforeEach(() => {
  vi.stubEnv('RESEND_API_KEY', 're_test_key');
  vi.stubGlobal('fetch', fetchMock);
  fetchMock.mockReset();
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('email rendering and delivery contract', () => {
  it('escapes text inserted into HTML', () => {
    expect(escapeEmailHtml(`<script a="b">it's & done</script>`)).toBe(
      '&lt;script a=&quot;b&quot;&gt;it&#39;s &amp; done&lt;/script&gt;',
    );
  });

  it('escapes dynamic email copy and refuses unsafe action links', async () => {
    fetchMock.mockResolvedValueOnce(new Response('{}', { status: 200 }));

    await sendShoonayaEmail({
      to: 'devotee@example.com',
      subject: 'Welcome',
      shloka: '<img src=x onerror=alert(1)>',
      meaning: '<b>meaning</b>',
      title: '<script>title()</script>',
      body: '<script>body()</script>',
      ctaText: '<b>Open</b>',
      ctaUrl: 'javascript:alert(1)',
      unsubUrl: 'javascript:alert(2)',
    });

    const request = fetchMock.mock.calls[0][1] as RequestInit;
    const payload = JSON.parse(String(request.body));
    expect(payload.html).toContain('&lt;script&gt;title()&lt;/script&gt;');
    expect(payload.html).toContain('&lt;img src=x onerror=alert(1)&gt;');
    expect(payload.html).not.toContain('<script>');
    expect(payload.html).not.toContain('href="javascript:');
    expect(payload.html).toContain('href="https://www.shoonaya.com/"');
    expect(payload.html).toContain('Find your infinite.');
  });

  it('returns an explicit failure when the provider is not configured', async () => {
    vi.stubEnv('RESEND_API_KEY', '');

    const result = await sendShoonayaEmail({
      to: 'devotee@example.com',
      subject: 'Welcome',
      shloka: '',
      meaning: '',
      title: 'Welcome',
      body: 'Welcome to Shoonaya.',
      ctaText: 'Open',
      ctaUrl: 'https://www.shoonaya.com',
    });

    expect(result).toEqual({ success: false, error: 'email_provider_not_configured', retryable: true });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('sends a stable idempotency key and a category-specific one-click unsubscribe', async () => {
    fetchMock.mockResolvedValueOnce(new Response(JSON.stringify({ id: 'email_123' }), { status: 200 }));

    const result = await sendShoonayaEmail({
      to: 'devotee@example.com',
      subject: 'Festival reminder',
      shloka: '',
      meaning: '',
      title: 'Upcoming sacred day',
      body: 'A reviewed observance is approaching.',
      ctaText: 'Open Panchang',
      ctaUrl: 'https://www.shoonaya.com/panchang',
      unsubUrl: 'https://www.shoonaya.com/api/unsubscribe?token=secure-token',
      unsubType: 'festivals',
    }, { idempotencyKey: 'festival-reminder:user:occurrence' });

    const request = fetchMock.mock.calls[0][1] as RequestInit;
    const payload = JSON.parse(String(request.body));
    expect(request.headers).toMatchObject({ 'Idempotency-Key': 'festival-reminder:user:occurrence' });
    expect(payload.headers['List-Unsubscribe-Post']).toBe('List-Unsubscribe=One-Click');
    expect(payload.headers['List-Unsubscribe']).toContain('type=festivals');
    expect(payload.html).toContain('Unsubscribe from festival emails');
    expect(payload.html).not.toContain('Unsubscribe from the digest');
    expect(result).toEqual({ success: true, id: 'email_123' });
  });

  describe('the footer of commercial mail', () => {
    const base = {
      to: 'devotee@example.com', subject: 'Digest', shloka: '', meaning: '', title: 'This week', body: 'Text',
      ctaText: 'Open', ctaUrl: 'https://www.shoonaya.com', unsubUrl: 'https://www.shoonaya.com/api/unsubscribe?token=t',
    };
    async function html(options: Partial<typeof base> & { unsubType?: 'newsletter' | 'festivals' }) {
      fetchMock.mockResolvedValueOnce(new Response(JSON.stringify({ id: 'e1' }), { status: 200 }));
      await sendShoonayaEmail({ ...base, ...options });
      return JSON.parse(String((fetchMock.mock.calls[0][1] as RequestInit).body)).html as string;
    }

    it.each([
      ['newsletter', 'you chose to get the Shoonaya digest'],
      ['festivals', 'you chose to get festival emails from Shoonaya'],
      [undefined, 'you chose to get optional emails from Shoonaya'],
    ] as const)('says why the person is receiving it (%s) and where to change it', async (unsubType, reason) => {
      const out = await html({ unsubType });
      expect(out).toContain(reason);
      expect(out).toContain('Settings, then Email');
    });

    it('shows the postal address from SHOONAYA_POSTAL_ADDRESS, escaped, one line per row, on commercial mail only', async () => {
      vi.stubEnv('SHOONAYA_POSTAL_ADDRESS', 'Shoonaya <Test> & Co\n12 Example Road\n\nCity 000000');
      const commercial = await html({ unsubType: 'newsletter' });
      expect(commercial).toContain('Shoonaya &lt;Test&gt; &amp; Co<br>12 Example Road<br>City 000000');
      expect(commercial).not.toContain('<Test>');

      fetchMock.mockReset();
      fetchMock.mockResolvedValueOnce(new Response(JSON.stringify({ id: 'e2' }), { status: 200 }));
      await sendShoonayaEmail({ ...base, unsubUrl: undefined });
      const transactional = JSON.parse(String((fetchMock.mock.calls[0][1] as RequestInit).body)).html as string;
      expect(transactional).not.toContain('12 Example Road');
      expect(transactional).not.toContain('you chose to get');
    });

    it('invents no address when none is configured, and caps what is shown', async () => {
      vi.stubEnv('SHOONAYA_POSTAL_ADDRESS', '');
      expect(await html({ unsubType: 'newsletter' })).not.toMatch(/Road|Street|Pin|<br>\s*<\/p>/);
      fetchMock.mockReset();
      vi.stubEnv('SHOONAYA_POSTAL_ADDRESS', 'L1\nL2\nL3\nL4\nL5\nL6');
      const capped = await html({ unsubType: 'newsletter' });
      expect(capped).toContain('L1<br>L2<br>L3<br>L4');
      expect(capped).not.toContain('L5');
    });
  });

  it.each([
    [409, false, 'provider_http_409'],
    [429, true, 'provider_rate_limited'],
    [503, true, 'provider_http_503'],
    [401, false, 'provider_http_401'],
  ])('classifies Resend HTTP %i without exposing provider response content', async (status, retryable, error) => {
    fetchMock.mockResolvedValueOnce(new Response('private-provider-detail', { status }));
    const result = await sendShoonayaEmail({
      to: 'devotee@example.com',
      subject: 'Test',
      shloka: '',
      meaning: '',
      title: 'Test',
      body: 'Test',
      ctaText: 'Open',
      ctaUrl: 'https://www.shoonaya.com',
    });
    expect(result).toMatchObject({ success: false, retryable, error });
    expect(JSON.stringify(result)).not.toContain('private-provider-detail');
  });
});

describe('the body keeps its shape', () => {
  it('keeps paragraphs and line breaks', () => {
    expect(renderEmailBody('First line.\nSecond line.\n\nNew paragraph.'))
      .toBe('<p>First line.<br>Second line.</p>\n<p>New paragraph.</p>');
  });

  it('formats a campaign written in Markdown instead of showing the marks', () => {
    const html = renderEmailBody('## A pause\n\n---\n\n### This week • Ahead\n- **Japa** for *five* minutes\n- [See the day](https://www.shoonaya.com/panchang)\n\n1. one\n2. two');
    expect(html).toContain('<h2>A pause</h2>');
    expect(html).toContain('<h2>This week • Ahead</h2>');
    expect(html).toContain('<hr>');
    expect(html).toContain('<ul><li><strong>Japa</strong> for <em>five</em> minutes</li><li><a href="https://www.shoonaya.com/panchang">See the day</a></li></ul>');
    expect(html).toContain('<ol><li>one</li><li>two</li></ol>');
    expect(html).not.toMatch(/##|\*\*|---|\]\(/);
  });

  it('makes a bare address a link and leaves its closing full stop outside', () => {
    expect(renderEmailBody('Open https://www.shoonaya.com/panchang.'))
      .toBe('<p>Open <a href="https://www.shoonaya.com/panchang">https://www.shoonaya.com/panchang</a>.</p>');
  });

  it('never passes HTML or an unsafe address through any mark', () => {
    const html = renderEmailBody('## <img src=x>\n**<b>bold</b>**\n[x](javascript:alert(1))\n- <script>a()</script>\n[<i>](https://a.example/"><script>)');
    expect(html).not.toMatch(/<(img|b|script|i)\b/);
    expect(html).not.toContain('href="javascript');
    expect(html).not.toContain('"><script');
  });

  it('writes the inbox line from the first real sentence, without marks or addresses', () => {
    expect(emailPreheader('## Weekly\n\nDear seeker,\n\nThe **week** that ended held [two days](https://x.example) worth noting.'))
      .toBe('The week that ended held two days worth noting.');
    expect(emailPreheader('Short.')).toBe('Short.');
    expect(emailPreheader('x'.repeat(200))).toHaveLength(128);
  });

  it('gives a way to get help, this year, a preview line and readable colours', () => {
    const html = buildPremiumHtml({
      shloka: '', meaning: '', title: 'T', body: 'A sentence long enough to be the preview line.',
      ctaText: 'Open', ctaUrl: 'https://www.shoonaya.com',
    });
    expect(html).toContain('mailto:support@shoonaya.com');
    expect(html).toContain(`© ${new Date().getFullYear()} Shoonaya`);
    expect(html).toContain('mso-hide:all">A sentence long enough to be the preview line.</div>');
    expect(html).not.toMatch(/opacity|#999|A daily spiritual sanctuary|🕉/);
    expect(html).toContain('background: #8A5A14; color: #ffffff');
  });

  it('replies go to the support mailbox, from a verified domain unless one is configured', async () => {
    vi.stubEnv('SHOONAYA_EMAIL_FROM', undefined as unknown as string);
    fetchMock.mockResolvedValueOnce(new Response('{}', { status: 200 }));
    await sendShoonayaEmail({
      to: 'devotee@example.com', subject: 'S', shloka: '', meaning: '', title: 'T', body: 'B',
      ctaText: 'Open', ctaUrl: 'https://www.shoonaya.com',
    });
    const payload = JSON.parse(String((fetchMock.mock.calls[0][1] as RequestInit).body));
    expect(payload.reply_to).toBe('support@shoonaya.com');
    expect(payload.from).toBe('Shoonaya <noreply@mail.shoonaya.com>');
  });

  it('renders founder note header and overrides reply-to and sender display name safely', async () => {
    vi.stubEnv('SHOONAYA_EMAIL_FROM', undefined as unknown as string);
    fetchMock.mockResolvedValueOnce(new Response('{}', { status: 200 }));
    await sendShoonayaEmail({
      to: 'devotee@example.com',
      subject: 'A note from Prince at Shoonaya',
      shloka: '',
      meaning: '',
      title: 'A note from Prince at Shoonaya',
      body: 'Hi Asha,\n\nWelcome to Shoonaya.',
      ctaText: 'Open Shoonaya',
      ctaUrl: 'https://www.shoonaya.com',
      footer: 'full',
      fromName: 'Prince from Shoonaya',
      replyTo: 'prince@shoonaya.com',
      founderNote: {
        headline: 'A note from Prince at Shoonaya',
        authorName: 'Prince Sharma',
        authorRole: 'Founder of Shoonaya',
        avatarUrl: 'https://www.shoonaya.com/email/founder.png',
      },
    });
    const payload = JSON.parse(String((fetchMock.mock.calls[0][1] as RequestInit).body));
    expect(payload.reply_to).toBe('prince@shoonaya.com');
    expect(payload.from).toBe('Prince from Shoonaya <noreply@mail.shoonaya.com>');
    expect(payload.html).toContain('<h1>A note from Prince at Shoonaya</h1>');
    expect(payload.html).toContain('https://www.shoonaya.com/email/founder.png');
    expect(payload.html).toContain('Prince Sharma');
    expect(payload.html).toContain('Founder of Shoonaya');
    expect(payload.html).not.toContain('<div class="header">');
    expect(payload.html).toContain('Get the app on Google Play');
  });
});
