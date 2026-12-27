import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/supabase-admin', () => ({ createAdminClient: () => { throw new Error('no env'); } }));
import { checkAiDailyBudget } from './ip-budget';

const api = (route: string) => resolve(__dirname, '../../app/api', route, 'route.ts');

describe('paid AI work that needs no sign-in', () => {
  it('stops one address at its daily ceiling, and only that address', async () => {
    const from = (address: string) => new Request('http://localhost', { headers: { 'x-forwarded-for': address } });
    expect(await checkAiDailyBudget(from('1.1.1.1'), 't', 2)).toBeNull();
    expect(await checkAiDailyBudget(from('1.1.1.1'), 't', 2)).toBeNull();
    expect((await checkAiDailyBudget(from('1.1.1.1'), 't', 2))?.status).toBe(429);
    expect(await checkAiDailyBudget(from('2.2.2.2'), 't', 2)).toBeNull();
  });

  it.each(['tts', 'japa/completion-insight', 'support/deflect'])('%s asks the ceiling', (route) => {
    expect(readFileSync(api(route), 'utf8')).toContain('await checkAiDailyBudget(');
  });

  it.each(['ai/marketing', 'ai/mandali/ground', 'jyotish/reading'])('%s had no caller and stays removed', (route) => {
    expect(existsSync(api(route))).toBe(false);
  });
});
