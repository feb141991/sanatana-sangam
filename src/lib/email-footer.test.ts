import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

import { buildPremiumHtml } from './email';
import { emailFooterHtml } from './email-footer';

const mail = { shloka: '', meaning: '', title: 'T', body: 'B', ctaText: 'Open', ctaUrl: 'https://www.shoonaya.com' };

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16) / 255)
    .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

describe('the footer of every e-mail', () => {
  it.each(['full', 'quiet'] as const)('has the promise, four social pages, help and the policies (%s)', (kind) => {
    const html = emailFooterHtml(kind);
    expect(html).toContain('Know when tomorrow is sacred.');
    for (const name of ['Instagram', 'YouTube', 'Facebook', 'LinkedIn']) expect(html).toContain(`alt="${name}"`);
    for (const link of ['mailto:support@shoonaya.com', 'https://www.shoonaya.com/contact', 'https://www.shoonaya.com/privacy', 'https://www.shoonaya.com/terms']) {
      expect(html).toContain(`href="${link}"`);
    }
  });

  it('offers the app on friendly and optional mail, never on account mail', () => {
    const store = 'play.google.com';
    expect(buildPremiumHtml(mail)).not.toContain(store);
    expect(buildPremiumHtml({ ...mail, footer: 'full' })).toContain(store);
    expect(buildPremiumHtml({ ...mail, unsubUrl: 'https://www.shoonaya.com/api/unsubscribe?token=t' })).toContain(store);
  });

  it('says a service message has no unsubscribe link only when it has none', () => {
    expect(buildPremiumHtml(mail)).toContain('has no unsubscribe link');
    const optional = buildPremiumHtml({ ...mail, unsubUrl: 'https://www.shoonaya.com/api/unsubscribe?token=t', unsubType: 'festivals' });
    expect(optional).not.toContain('has no unsubscribe link');
    expect(optional).toContain('Unsubscribe from festival emails');
  });

  it('uses only pictures that ship with the website', () => {
    const files = [...emailFooterHtml('full').matchAll(/src="https:\/\/www\.shoonaya\.com(\/[^"]+)"/g)].map((match) => match[1]);
    expect(files).toHaveLength(6);
    for (const file of files) expect(existsSync(`public${file}`), file).toBe(true);
  });

  it('keeps every colour of text readable on its dark ground', () => {
    const html = emailFooterHtml('full');
    const ground = luminance('#1A140E');
    const colours = new Set([...html.matchAll(/[;"]color:(#[0-9A-F]{6})/gi)].map((match) => match[1]));
    expect(colours.size).toBeGreaterThan(2);
    for (const colour of colours) expect((luminance(colour) + 0.05) / (ground + 0.05), colour).toBeGreaterThanOrEqual(4.5);
  });
});
