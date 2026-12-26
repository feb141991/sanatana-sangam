/**
 * PostgREST returns at most 1000 rows a request and does not say when it stopped there. A job that
 * takes that first page for the whole table then acts on what it never saw.
 *
 * `page` must apply a stable order, or a row can be read twice and another missed. The offset moves
 * by what actually arrived, so a server with a smaller limit is still read to the end.
 */
export async function readAllRows<T>(
  page: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown }>,
  pageSize = 1000,
): Promise<T[]> {
  const rows: T[] = [];
  for (;;) {
    const { data, error } = await page(rows.length, rows.length + pageSize - 1);
    if (error) throw error;
    if (!data || data.length === 0) return rows;
    rows.push(...data);
  }
}
