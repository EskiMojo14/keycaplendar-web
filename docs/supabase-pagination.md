# Supabase pagination

The Data API limits the number of rows returned by an individual request.
[`batchQuery` and `iterateQuery`](../src/shared/lib/supabase-pagination.ts) fetch results
in successive 1,000-row ranges. Use `batchQuery` when a query needs the full
result as an array; use `iterateQuery` to process rows as they are fetched.

The batch size must not exceed the configured Data API `max_rows` value in
[`supabase/config.jsonc`](../supabase/config.jsonc) or the deployed project. A
smaller server cap would make a truncated page look like the final page.

Pass the query before awaiting it, along with the caller's `AbortSignal`:

```ts
import { batchQuery } from "#/shared/lib/supabase";

const colours = await batchQuery(
  supabase.from("colors").select("*").order("system_name").order("code"),
  signal,
);
```

For incremental processing, iterate instead:

```ts
import { iterateQuery } from "#/shared/lib/supabase";

const query = supabase.from("colors").select("*").order("system_name").order("code");
for await (const colour of iterateQuery(query, signal)) {
  processColour(colour);
}
```

`iterateQuery` starts the first request when iteration begins and loads each
page in full before yielding its rows. It requests the next page only after the
current page has been consumed; breaking out early avoids later requests. It
does not accumulate prior pages, but callers that retain rows still use memory
for them. `batchQuery` collects the iterator into an array.

Order each query deterministically, using a unique tie-breaker when the primary
sort field is not unique. Supabase ranges are zero-based and inclusive, and
range pagination follows the query order. When fully consumed, the iterator
keeps fetching while a page contains 1,000 rows, so a result whose length is an
exact multiple of 1,000 requires one final empty request. Query errors and
cancellation propagate to the caller; an iterator may already have yielded
earlier rows when a later request fails. The signal is passed to each request;
aborting it does not discard rows from a page that has already been fetched.

This uses offset pagination, not a snapshot. If rows are inserted, removed or
reordered between requests, offsets can shift and the combined result may
contain duplicates or miss rows. Use a stable ordering and invalidate/refetch
after relevant mutations. This helper is for paginating query results; chunking
an existing ID list to fit filter limits is a separate operation.
