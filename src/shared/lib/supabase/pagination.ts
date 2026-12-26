// Keep this at or below api.max_rows; a server-truncated page would look final.
const batchSize = 1000;

type BatchQuery<T> = {
  range(
    from: number,
    to: number,
  ): {
    abortSignal(signal: AbortSignal): {
      throwOnError(): PromiseLike<{ data: Array<T> }>;
    };
  };
};

export async function* iterateQuery<T>(query: BatchQuery<T>, signal: AbortSignal) {
  for (let offset = 0; ; offset += batchSize) {
    const { data } = await query
      .range(offset, offset + batchSize - 1)
      .abortSignal(signal)
      .throwOnError();
    yield* data;
    if (data.length < batchSize) break;
  }
}

/**
 * Fetches all rows from a Supabase query in successive 1000-row ranges.
 */
export function batchQuery<T>(query: BatchQuery<T>, signal: AbortSignal) {
  return Array.fromAsync(iterateQuery(query, signal));
}
