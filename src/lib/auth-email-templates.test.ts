import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

import { emailFooterHtml } from './email-footer';

/**
 * The sign-in service sends these files as they are (they are pasted into the Supabase dashboard), so there is no
 * function to call: the files are what is checked.
 */
const FOLDER = 'supabase/templates';
const templates = readdirSync(FOLDER).filter((name) => name.endsWith('.html'));

describe('the sign-in service e-mails', () => {
  it('covers every template the config names', () => {
    const named = [...readFileSync('supabase/config.toml', 'utf8').matchAll(/content_path = "\.\/supabase\/templates\/(.+)"/g)];
    expect(named.map((match) => match[1]).sort()).toEqual([...templates].sort());
  });

  it.each(templates)('%s names where to write and uses readable colours', (name) => {
    const html = readFileSync(`${FOLDER}/${name}`, 'utf8');
    expect(html).toContain('mailto:support@shoonaya.com');
    expect(html).not.toMatch(/contact support|background:#c5a059|color:#999/i);
    for (const link of html.match(/<a [^>]*\.ConfirmationURL[^>]*>/g) ?? []) expect(link).toContain('background:#8A5A14');
  });

  // After changing the footer: UPDATE_EMAIL_FOOTERS=1 npx vitest run src/lib/auth-email-templates.test.ts
  it.each(templates)('%s ends with the same footer as the app e-mails', (name) => {
    const path = `${FOLDER}/${name}`;
    const html = readFileSync(path, 'utf8');
    const wanted = html.replace(/<!-- footer -->[\s\S]*<!-- \/footer -->/, () => `<!-- footer -->\n${emailFooterHtml('quiet')}\n<!-- /footer -->`);
    if (process.env.UPDATE_EMAIL_FOOTERS) writeFileSync(path, wanted);
    expect(readFileSync(path, 'utf8')).toBe(wanted);
    expect(wanted).toContain('Know when tomorrow is sacred.');
  });
});
