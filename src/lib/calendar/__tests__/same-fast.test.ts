/**
 * A repeating fast is listed on its day unless that same fast is already there under its own name.
 * Origin 2026-12-22: the date writer dropped Purnima, Pradosh, Sankashti, the Mahadvadashis and a solar eclipse
 * whenever any named day shared the date. These tests run the writer itself against an in-memory database.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import rules from '../../../../packages/dharma-rules/src/festivals/rules.json';
import { materializeOccurrencesForYears } from '../materialize';
import { isSameFastAlreadyListed } from '../same-fast';

type Row = Record<string, any>;

function makeDatabase() {
  const list: any[] = Array.isArray(rules) ? rules : (rules as any).rules ?? (rules as any).festivals;
  const definitions = [...new Set(list.map(rule => rule.slug as string))]
    .map(slug => ({ id: slug, slug, display_name: slug, kind: 'vrat', active: true }));
  const store: Record<string, Row[]> = { observance_definitions: definitions };
  let next = 0;

  function from(table: string) {
    const call = { op: 'select', payload: null as any, options: null as any, single: false, filters: [] as Array<(r: Row) => boolean>, range: null as null | [number, number] };
    const run = (): Row[] => {
      const rows = (store[table] ??= []);
      const matching = () => rows.filter(row => call.filters.every(filter => filter(row)));
      if (call.op === 'select') return matching().slice(...(call.range ?? [0])).map(row => ({ ...row }));
      if (call.op === 'delete') {
        const gone = matching();
        store[table] = rows.filter(row => !gone.includes(row));
        return gone;
      }
      if (call.op === 'update') return matching().map(row => Object.assign(row, call.payload));
      return [call.payload].flat().map((item: Row) => {
        const keys: string[] | undefined = call.options?.onConflict?.split(',');
        const found = call.op === 'upsert' && keys
          ? rows.find(row => keys.every(key => (row[key] ?? null) === (item[key] ?? null)))
          : undefined;
        if (found) return Object.assign(found, item);
        const made = { id: `row-${++next}`, ...item };
        rows.push(made);
        return made;
      });
    };
    const chain: any = new Proxy({}, {
      get(_target, method: string) {
        if (method === 'then') {
          return (resolve: (value: unknown) => void) => {
            const data = run();
            resolve({ data: call.single ? data[0] ?? null : data, error: null });
          };
        }
        return (...args: any[]) => {
          if (['insert', 'update', 'upsert', 'delete'].includes(method)) Object.assign(call, { op: method, payload: args[0], options: args[1] });
          else if (method === 'eq') call.filters.push(row => row[args[0]] === args[1]);
          else if (method === 'in') call.filters.push(row => args[1].includes(row[args[0]]));
          else if (method === 'single') call.single = true;
          else if (method === 'range') call.range = [args[0], args[1] + 1];
          else if (method !== 'select' && method !== 'order') throw new Error(`the in-memory database does not support ${method}`);
          return chain;
        };
      },
    });
    return chain;
  }
  return { client: { from }, store };
}

describe('the 2027 dates the writer saves', () => {
  const database = makeDatabase();
  const datesOf = (slug: string) => (database.store.observance_occurrences ?? [])
    .filter(row => row.definition_id === slug).map(row => row.date as string);

  beforeAll(async () => {
    await materializeOccurrencesForYears({ supabase: database.client, targetYears: [2027], calculatedBy: 'test', commit: true });
  }, 300_000);

  it('keeps Purnima when the other day is another faith\'s or a named festival', () => {
    // Guru Ravidas Jayanti, Hanuman Jayanti, Buddha Purnima, Guru Purnima.
    expect(datesOf('purnima-vrat')).toEqual(expect.arrayContaining(['2027-02-20', '2027-04-20', '2027-05-20', '2027-07-18']));
  });

  it('keeps Pradosh, Sankashti and Amavasya beside a shraddha, a Sankranti or another festival', () => {
    expect(datesOf('pradosh-vrat')).toEqual(expect.arrayContaining(['2027-09-27', '2027-10-27'])); // Dvadashi shraddha, Dhanteras
    expect(datesOf('sankashti-chaturthi')).toEqual(expect.arrayContaining(['2027-09-19', '2027-10-18', '2027-12-16'])); // shraddha, Karva Chauth, Sankranti
    expect(datesOf('amavasya-vrat')).toEqual(expect.arrayContaining(['2027-06-04', '2027-09-30']));
    expect(datesOf('shravan-somvar')).toContain('2027-08-16'); // Rigveda Upakarma
  });

  it('keeps the Mahadvadashi that only unrelated days share', () => {
    expect(datesOf('vijaya-mahadvadashi')).toContain('2027-09-12'); // Onam, Vamana Jayanti, Ganeshotsav
  });

  it('does not list one fast twice', () => {
    // The named Ekadashi stands for the plain one, and covers a Mahadvadashi on its own day.
    const named = database.store.observance_occurrences.filter(row => row.definition_id.endsWith('-ekadashi'));
    expect(named.length).toBeGreaterThan(20);
    const plain = new Set(datesOf('ekadashi'));
    expect(named.filter(row => plain.has(row.date))).toEqual([]);
    for (const slug of ['trisprisha-mahadvadashi', 'unmilani-mahadvadashi', 'pakshavardhini-mahadvadashi']) {
      expect(datesOf(slug)).toEqual([]);
    }
    // Ganesh Jayanti (10 February) and Ganesh Chaturthi (4 September) are those months' Vinayaka Chaturthi.
    expect(datesOf('vinayaka-chaturthi')).not.toContain('2027-09-04');
    for (const row of database.store.observance_occurrences.filter(r => r.definition_id === 'ganesh-jayanti')) {
      expect(datesOf('vinayaka-chaturthi')).not.toContain(row.date);
    }
  });

  it('closes every batch with the rows it expected', () => {
    const batches = database.store.observance_materialisation_batches;
    expect(batches.length).toBeGreaterThan(0);
    expect(batches.filter(b => b.status !== 'complete' || b.produced_row_count !== b.expected_row_count)).toEqual([]);
  });
});

describe('which named day is the same fast', () => {
  const vrat = (slug: string, date = '2027-05-05') => ({ slug, date, recurring: true });
  const named = (slug: string, date = '2027-05-05', variant_key = 'legacy-default') => ({ slug, date, variant_key });

  it('never lets a festival take the place of an eclipse, a Purnima or a Sankashti', () => {
    expect(isSameFastAlreadyListed(vrat('surya-grahan'), [named('shani-jayanti')])).toBe(false);
    expect(isSameFastAlreadyListed(vrat('purnima-vrat'), [named('guru-purnima')])).toBe(false);
    expect(isSameFastAlreadyListed(vrat('sankashti-chaturthi'), [named('karva-chauth')])).toBe(false);
  });

  it('keeps a Mahadvadashi when the Ekadashi on that day is not the one a Vaishnava keeps', () => {
    const smarta = named('jaya-ekadashi', '2027-05-05');
    const vaishnava = named('jaya-ekadashi', '2027-05-06', 'vaishnava_vidhava');
    expect(isSameFastAlreadyListed(vrat('jaya-mahadvadashi'), [smarta, vaishnava])).toBe(false);
    expect(isSameFastAlreadyListed(vrat('jaya-mahadvadashi', '2027-05-06'), [smarta, vaishnava])).toBe(true);
    expect(isSameFastAlreadyListed(vrat('jaya-mahadvadashi'), [smarta])).toBe(true);
  });
});
