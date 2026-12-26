import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const requireHere = createRequire(import.meta.url);
const inNext = (file: string) => requireHere(join(process.cwd(), 'node_modules/next/dist/compiled/@next/font/dist/google', file));
const { validateGoogleFontFunctionCall } = inNext('validate-google-font-function-call.js');
const { getFontAxes } = inNext('get-font-axes.js');
const { getGoogleFontsUrl } = inNext('get-google-fonts-url.js');

const styles: Record<string, string> = JSON.parse(readFileSync(join(process.cwd(), 'src/fonts/google/styles.json'), 'utf8'));

/** Every font a layout asks next/font/google for, as the address next/font will look up. */
function addressesIn(file: string): string[] {
  const code = readFileSync(join(process.cwd(), file), 'utf8');
  const names = code.match(/import\s*{([^}]+)}\s*from\s*["']next\/font\/google["']/)![1].split(',').map(name => name.trim()).filter(Boolean);
  return names.map(name => {
    const options = new Function(`return (${code.match(new RegExp(`= ${name}\\((\\{[\\s\\S]*?\\})\\)`))![1]})`)();
    const { fontFamily, weights, styles: slants, display, selectedVariableAxes } = validateGoogleFontFunctionCall(name, options);
    return getGoogleFontsUrl(fontFamily, getFontAxes(fontFamily, weights, slants, selectedVariableAxes), display);
  });
}

describe('fonts saved for the build', () => {
  it.each(['src/app/layout.tsx', 'src/app/embed/layout.tsx'])('holds every font %s uses', file => {
    const addresses = addressesIn(file);
    expect(addresses.length).toBeGreaterThan(1);
    expect(addresses.filter(address => !styles[address])).toEqual([]);
  });

  it('has a readable file for every style', () => {
    const files = Object.values(styles).flatMap(css => [...css.matchAll(/src: url\((.+?)\)/g)].map(([, name]) => name));
    expect(files.length).toBeGreaterThan(18);
    expect(files.filter(name => !/^[\w.-]+\.woff2$/.test(name) || !existsSync(join(process.cwd(), 'src/fonts/google', name)))).toEqual([]);
  });
});
