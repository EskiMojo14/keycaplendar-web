# Statistics

Statistics are computed on demand from the catalogue in Postgres, rather than
by a scheduled job. Each view asks for the aggregate it shows, for the chosen
years and filters, so the figures are always current and any combination of
filters works.

## Data

[`statistics_keysets`](../supabase/migrations/20261223134136_statistics_status.sql)
selects the sets a statistic covers. Its catalogue filters (profiles, Cherry,
materials, manufacturers, vendors, regions, designers and shipping) take the
same arguments and follow the same rules as Explore's `keyset_results`. A set
is included when its anchor date falls in `[p_from, p_to)`:

| `p_anchor` | Anchor date                                   |
| ---------- | --------------------------------------------- |
| `ic`       | Interest check date                           |
| `gb`       | Group buy launch                              |
| `launch`   | Group buy launch, or the IC until it launches |

Sets without an anchor date are left out. Each aggregate calls it and returns a
small typed row set, so generated types stay precise:

- `statistics_status`: sets per status, anchored on `launch`, overall or for
  each group of a chosen dimension, largest first.
- `statistics_year_bounds`: the first and last years with dated sets, or the
  current year when no set is dated later. The year slider spans these, so
  older sets added later widen it without a code change. When both are the same
  year, the filter sheet names it instead of showing a slider.

A breakdown has a row for each group and status, which can pass the Data API's
row limit, so [`-queries.ts`](../src/routes/statistics/-queries.ts) pages
through it with [`batchQuery`](supabase-pagination.md). Statistics queries are
part of the keyset query family in
[`keyset-query-keys.ts`](../src/shared/lib/keyset-query-keys.ts), so catalogue
edits mark them stale.

The functions are security invoker and grant execute to `anon` and
`authenticated`, so row-level security on keysets still applies.
[`supabase/tests/statistics_test.sql`](../supabase/tests/statistics_test.sql)
covers the filter, anchor and grouping rules.

## Routes

Each view is its own route under `/statistics`. The
[layout route](../src/routes/statistics/route.tsx) owns what the views share:

- the search params, validated by
  [`statisticsSearchSchema`](../src/routes/statistics/-search.ts), so switching
  views keeps the chosen years and filters;
- the app bar's filter button and the filter sheet beside the pane. Both show
  only on views listed in `builtTabs`, in
  [`-constants.tsx`](../src/routes/statistics/-constants.tsx); add a view
  there once it uses the filters.

The filter button lives in a module of its own, because the app bar renders it
from the layout's static data, which every page loads. The sheet is only part
of the layout's code-split component. See
[Initial load and hydration](initial-load.md).

An open sheet stays open between views, because the layout sets `singlePage` in
its static data. See [State management](state-management.md).

A view's route preloads its queries in its loader, which waits for them only on
the server. In the browser, waiting would hold back a filter change until its
statistics load, so the view's Suspense boundary shows the loading indicator
instead. The route also links its stylesheets, including the filter sheet's, in
its `head`. Components and stylesheets used by one view live in its `-components` folder, such as
[`status/-components`](../src/routes/statistics/status/-components).

## Years

Without a choice, statistics cover every year. `from` and `to` in the URL are
inclusive years, converted to the half-open date range the functions take. A
year at the catalogue's bounds is left out of the URL and the request, so the
full range is the default rather than a filter, and sets later dated outside
the current bounds still count.
