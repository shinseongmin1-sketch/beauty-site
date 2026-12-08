// Supabase 는 한 번에 최대 1000행만 돌려준다. 통계처럼 전체가 필요한 조회는 나눠서 끝까지 읽는다.
const PAGE = 1000;
const MAX_ROWS = 200_000; // 안전 상한 (매장 하나 기준으로 충분)

export async function fetchAll<T>(
  page: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>
): Promise<T[]> {
  const rows: T[] = [];
  for (let from = 0; from < MAX_ROWS; from += PAGE) {
    const { data, error } = await page(from, from + PAGE - 1);
    if (error) throw new Error(error.message);
    rows.push(...(data ?? []));
    if (!data || data.length < PAGE) break;
  }
  return rows;
}
