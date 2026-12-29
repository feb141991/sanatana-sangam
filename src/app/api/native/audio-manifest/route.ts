import { SUPABASE_INTERACTIVE_TIMEOUT_MS } from '@/lib/supabase-timeouts';
import { NextRequest, NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase-admin';
import { buildAudioCatalogue } from '@/lib/tts/audio-catalogue';
import { getApiUser, getApiAuthFailureResponse } from '@/lib/api-auth';
import { rateLimitByIp } from '@/lib/api-security';

export const runtime = 'nodejs';
const PAGE_SIZE = 1000;
const MAX_PAGES = 100;

/** Lists cached canonical audio through short-lived signed URLs; never generates audio. */
export async function GET(req: NextRequest) {
  const auth = await getApiUser(req);
  if (!auth.user || !auth.supabase) return getApiAuthFailureResponse(auth.error);
  const type = req.nextUrl.searchParams.get('type');
  const lang = req.nextUrl.searchParams.get('lang');
  if ((type && !['katha', 'stotram', 'mantra'].includes(type)) || (lang && !['en', 'hi', 'pa', 'sa'].includes(lang))) {
    return NextResponse.json({ error: 'Invalid audio filter' }, { status: 400 });
  }
  const limited = rateLimitByIp(req, { keyPrefix: 'audio-manifest', limit: 20, windowMs: 60_000 });
  if (limited) return limited;
  try {
    const storage = createAdminClient({ timeoutMs: SUPABASE_INTERACTIVE_TIMEOUT_MS }).storage.from('shoonaya-tts-cache');
    const keys = new Set<string>();
    let exhausted = false;
    for (let page = 0; page < MAX_PAGES; page++) {
      const { data, error } = await storage.list('v1/audio', {
        limit: PAGE_SIZE, offset: page * PAGE_SIZE, sortBy: { column: 'name', order: 'asc' },
      });
      if (error || !data) throw new Error('Storage listing unavailable');
      for (const file of data) {
        if (file.id && /^[a-f0-9]{64}\.mp3$/.test(file.name)) keys.add(file.name.slice(0, -4));
      }
      if (data.length < PAGE_SIZE) { exhausted = true; break; }
    }
    if (!exhausted) throw new Error('Catalogue listing exceeded its bound');
    const tasks = buildAudioCatalogue().filter((task) => (!type || task.type === type) && (!lang || task.lang === lang) && keys.has(task.cacheKey));
    const paths = [...new Set(tasks.map((task) => `v1/audio/${task.cacheKey}.mp3`))];
    const urls = new Map<string, string>();
    for (let offset = 0; offset < paths.length; offset += 100) {
      const { data, error } = await storage.createSignedUrls(paths.slice(offset, offset + 100), 300);
      if (error || !data || data.some((item) => item.error || !item.signedUrl || !item.path)) throw new Error('Audio signing unavailable');
      for (const item of data) urls.set(item.path!, item.signedUrl!);
    }
    const manifest = tasks.map(({ text, ...task }) => {
      const audioUrl = urls.get(`v1/audio/${task.cacheKey}.mp3`);
      if (!audioUrl) throw new Error('Audio signing incomplete');
      return { ...task, charCount: text.length, audioUrl };
    });
    return NextResponse.json({ schemaVersion: 1, expiresIn: 300, manifest }, {
      headers: { 'Cache-Control': 'private, no-store' },
    });
  } catch {
    return NextResponse.json({ error: 'Audio catalogue is temporarily unavailable' }, { status: 503, headers: { 'Cache-Control': 'no-store' } });
  }
}
