/**
 * An in-memory stand-in for the calendar tables that keeps the two things the real database does and
 * a hand-written mock does not: a request returns at most 1000 rows without saying so, and two dates
 * cannot share the unique instance key.
 */
export type Row = Record<string, any>;

/** `observance_definitions.slug` reads the joined definition, as an inner-join filter does. */
const valueOf = (row: Row, column: string): any => column.split('.').reduce<any>((value, key) => value?.[key], row);

const compare = (left: any, right: any) => (
  typeof left === 'number' && typeof right === 'number' ? left - right : String(left).localeCompare(String(right))
);

const UNIQUE: Record<string, string[]> = {
  observance_occurrences: ['definition_id', 'year', 'calendar_profile', 'occurrence_date', 'variant_key',
    'computed_latitude', 'computed_longitude', 'computed_timezone'],
};

export function makeFakeCalendarDb(
  seed: Record<string, Row[]> = {},
  options: { maxRows?: number; refuse?: (table: string, row: Row) => boolean } = {},
) {
  const maxRows = options.maxRows ?? 1000;
  const tables = new Map<string, Row[]>(Object.entries(seed).map(([name, rows]) => [name, rows.map(r => ({ ...r }))]));
  const rowsOf = (name: string) => tables.get(name) ?? tables.set(name, []).get(name)!;
  let sequence = 0;
  const newId = () => `new-${String(sequence++).padStart(7, '0')}`;
  const keyOf = (columns: string[], row: Row) => JSON.stringify(columns.map(c => row[c] ?? null));
  const duplicate = { code: '23505', message: 'duplicate key value violates unique constraint' };
  const refused = { code: '23514', message: 'refused by the test' };

  function from(table: string) {
    const rows = rowsOf(table);
    const filters: Array<(r: Row) => boolean> = [];
    let op: 'select' | 'insert' | 'upsert' | 'update' | 'delete' = 'select';
    let payload: any;
    let conflict: string[] = ['id'];
    let keepExisting = false;
    const orders: Array<{ column: string; ascending: boolean }> = [];
    let range: [number, number] | null = null;
    let single = false;
    let joinsDefinition = false;

    const clashes = (candidate: Row, self?: Row) => {
      const columns = UNIQUE[table];
      return !!columns && rows.some(r => r !== self && keyOf(columns, r) === keyOf(columns, candidate));
    };
    const matching = () => rows.filter(r => filters.every(f => f(r)));

    function run(): { data: any; error: any } {
      let result: Row[] = [];
      if (op === 'insert') {
        const incoming = payload as Row[];
        if (incoming.some(r => options.refuse?.(table, r))) return { data: null, error: refused };
        if (incoming.some(r => clashes(r))) return { data: null, error: duplicate };
        result = incoming.map(r => ({ id: newId(), batch_id: null, ...r }));
        rows.push(...result);
      } else if (op === 'upsert') {
        // One statement: a row the unique key refuses undoes the ones before it.
        const before = rows.map(r => ({ ...r }));
        for (const r of payload as Row[]) {
          const existing = rows.find(candidate => keyOf(conflict, candidate) === keyOf(conflict, r));
          if (existing && keepExisting) continue;
          const next = { ...(existing ?? { id: newId() }), ...r };
          if (options.refuse?.(table, next) || clashes(next, existing)) {
            rows.splice(0, rows.length, ...before);
            return { data: null, error: options.refuse?.(table, next) ? refused : duplicate };
          }
          if (existing) Object.assign(existing, r);
          else rows.push(next);
          result.push(existing ?? next);
        }
      } else if (op === 'update') {
        for (const row of matching()) {
          const next = { ...row, ...payload };
          if (options.refuse?.(table, next)) return { data: null, error: refused };
          if (clashes(next, row)) return { data: null, error: duplicate };
          Object.assign(row, payload);
          result.push(row);
        }
      } else if (op === 'delete') {
        result = matching();
        for (const row of result) rows.splice(rows.indexOf(row), 1);
      } else {
        result = matching();
        if (orders.length) {
          result = [...result].sort((a, b) => {
            for (const { column, ascending } of orders) {
              const difference = compare(valueOf(a, column), valueOf(b, column));
              if (difference) return ascending ? difference : -difference;
            }
            return 0;
          });
        }
        const [first, last] = range ?? [0, Number.MAX_SAFE_INTEGER];
        result = result.slice(first, Math.min(last + 1, first + maxRows));
      }
      const data = result.map(r => ({
        ...r,
        ...(joinsDefinition && !r.observance_definitions
          ? { observance_definitions: rowsOf('observance_definitions').find(d => d.id === r.definition_id) }
          : {}),
      }));
      return { data: single ? data[0] ?? null : data, error: null };
    }

    const query: any = {
      select: (columns?: string) => { joinsDefinition = !!columns?.includes('observance_definitions'); return query; },
      insert: (value: Row | Row[]) => { op = 'insert'; payload = [value].flat(); return query; },
      upsert: (value: Row | Row[], settings?: { onConflict?: string; ignoreDuplicates?: boolean }) => {
        op = 'upsert'; payload = [value].flat(); conflict = settings?.onConflict?.split(',') ?? ['id'];
        keepExisting = settings?.ignoreDuplicates === true; return query;
      },
      update: (value: Row) => { op = 'update'; payload = value; return query; },
      delete: () => { op = 'delete'; return query; },
      eq: (column: string, value: unknown) => { filters.push(r => valueOf(r, column) === value); return query; },
      neq: (column: string, value: unknown) => { filters.push(r => valueOf(r, column) !== value); return query; },
      in: (column: string, values: unknown[]) => { const set = new Set(values); filters.push(r => set.has(valueOf(r, column))); return query; },
      is: (column: string, value: unknown) => { filters.push(r => (valueOf(r, column) ?? null) === value); return query; },
      gt: (column: string, value: unknown) => { filters.push(r => compare(valueOf(r, column), value) > 0); return query; },
      gte: (column: string, value: unknown) => { filters.push(r => compare(valueOf(r, column), value) >= 0); return query; },
      lt: (column: string, value: unknown) => { filters.push(r => compare(valueOf(r, column), value) < 0); return query; },
      lte: (column: string, value: unknown) => { filters.push(r => compare(valueOf(r, column), value) <= 0); return query; },
      // Only the forms the calendar code writes: `column.eq|lt|gt|neq.value`, `column.is.null`, `not.in (a,b)`,
      // and `and(...)` groups of `column.gte|lte.value`.
      or: (expression: string, settings?: { foreignTable?: string }) => {
        if (expression.startsWith('and(')) {
          const groups = [...expression.matchAll(/and\(([^)]*)\)/g)].map(([, group]) => group.split(',').map(term => term.split('.')));
          filters.push(row => groups.some(group => group.every(([column, operator, value]) => {
            if (operator !== 'gte' && operator !== 'lte') throw new Error(`fake database: unsupported filter ${operator}`);
            if (row[column] == null) return false;
            const difference = compare(row[column], value);
            return operator === 'gte' ? difference >= 0 : difference <= 0;
          })));
          return query;
        }
        const terms = expression.split(',').map(term => term.split('.'));
        filters.push(row => terms.some(([column, operator, value]) => {
          const r = settings?.foreignTable ? row[settings.foreignTable] ?? {} : row;
          if (operator === 'eq') return String(r[column]) === value;
          if (operator === 'is' && value === 'null') return (r[column] ?? null) === null;
          if (operator === 'neq') return r[column] != null && r[column] !== value;
          if (operator === 'lt') return Number(r[column]) < Number(value);
          if (operator === 'gt') return Number(r[column]) > Number(value);
          throw new Error(`fake database: unsupported filter ${operator}`);
        }));
        return query;
      },
      filter: (column: string, operator: string, list: string) => {
        if (operator !== 'not.in') throw new Error(`fake database: unsupported filter ${operator}`);
        const excluded = new Set(list.slice(1, -1).split(','));
        filters.push(r => !excluded.has(String(valueOf(r, column))));
        return query;
      },
      order: (column: string, settings?: { ascending?: boolean }) => {
        orders.push({ column, ascending: settings?.ascending !== false });
        return query;
      },
      range: (first: number, last: number) => { range = [first, last]; return query; },
      limit: (count: number) => { range = [0, count - 1]; return query; },
      single: () => { single = true; return query; },
      maybeSingle: () => { single = true; return query; },
      then: (resolve: (value: unknown) => unknown, reject?: (reason: unknown) => unknown) =>
        Promise.resolve(run()).then(resolve, reject),
    };
    return query;
  }

  return { client: { from }, rows: rowsOf };
}
