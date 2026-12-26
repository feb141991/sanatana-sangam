/**
 * Saves the Google fonts the site builds with into src/fonts/google, so a build never has to ask Google.
 *   node scripts/save-google-fonts.mjs
 * Run it again after changing a font, weight or style in src/app/layout.tsx or src/app/embed/layout.tsx: a build that
 * needs a font this has not saved stops with "Missing mocked response for URL" and names the address to add below.
 */
import { mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ADDRESSES = [
  'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&display=swap',
  'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap',
  'https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@400;500;600;700&display=swap',
  'https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@400;600;700&display=swap',
  'https://fonts.googleapis.com/css2?family=Noto+Sans+Devanagari:wght@400;600&display=swap',
  'https://fonts.googleapis.com/css2?family=Noto+Sans+Gurmukhi:wght@400;600&display=swap',
];
// The browser next/font introduces itself as: Google answers with the same woff2 files.
const BROWSER = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/104.0.0.0 Safari/537.36';

const folder = fileURLToPath(new URL('../src/fonts/google/', import.meta.url));
const read = async address => {
  const answer = await fetch(address, { headers: { 'User-Agent': BROWSER } });
  if (!answer.ok) throw new Error(`${answer.status} for ${address}`);
  return answer;
};

const styles = {};
const files = new Map();
for (const address of ADDRESSES) {
  let css = await (await read(address)).text();
  for (const [, url] of css.matchAll(/src: url\((.+?)\)/g)) {
    if (!/^https:\/\/fonts\.gstatic\.com\/s\/[\w/.-]+\.woff2$/.test(url)) throw new Error(`Google sent an unexpected file address: ${url}`);
    const name = url.split('/s/')[1].replaceAll('/', '-');
    if (!files.has(name)) files.set(name, Buffer.from(await (await read(url)).arrayBuffer()));
    css = css.replaceAll(url, name);
  }
  styles[address] = css;
}

mkdirSync(folder, { recursive: true });
for (const old of readdirSync(folder)) if (old.endsWith('.woff2')) rmSync(join(folder, old));
for (const [name, bytes] of files) writeFileSync(join(folder, name), bytes);
writeFileSync(join(folder, 'styles.json'), `${JSON.stringify(styles, null, 2)}\n`);
console.log(`${files.size} files, ${[...files.values()].reduce((sum, bytes) => sum + bytes.length, 0)} bytes`);
