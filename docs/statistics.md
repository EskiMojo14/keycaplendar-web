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
- `statistics_timeline`: sets per month, anchored on `ic` or `gb`, overall or
  for each group of a chosen dimension. A group buy launch known only to the
  quarter or year has no month, so its sets come back with a `NULL` month and
  the page says how many it leaves out. With `p_limit`, groups past the largest
  `p_limit` come back with a `NULL` group, shown as Other. Only sets with a month
  count towards a group's size here.
- `statistics_durations`: the sets' durations, shortest first, anchored on `gb`, overall or
  for each group of a chosen dimension. `p_measure` picks `gb`, the GB's length
  in days, or `ic`, the calendar months from its IC to its launch. Each
  group is one row, with a count of the sets that can't be measured, so the page
  says how many it leaves out:
  - GB length needs a launch known to the day and an end on or after it.
    Cancelled sets are left out, since their planned end isn't how long they
    ran.
  - IC to GB needs a launch known to the month, no earlier than the IC.
  - `ship` and `delay` leave out cancelled sets too.
  - `ship`, time to ship, counts calendar months from the GB end to the ship
    date. It needs a ship date known to the month, no earlier than the GB end.
    Only sets marked shipped count, since an unshipped set can keep an old ship
    date.
  - `delay` counts calendar months from the original ETA to the ship date or,
    for a set that hasn't shipped, its current ETA. Both need to be known to
    the month. A delay can be negative, when a set shipped or is now expected
    earlier than first planned.
  - `vendors` counts the distinct vendors that list each set. It counts every
    vendor of a set whatever the vendor and region filters, since it describes
    the set, and keeps cancelled sets, which were still listed.
- `statistics_regions` and `statistics_vendors`: sets and vendors per listing
  region, and sets and regions per vendor, anchored on `gb`. Both count only
  listings the vendor and region filters match, as a vendor breakdown does. A
  region filter also keeps only the chosen regions, or leaves out the excluded
  ones, like designers in a designer breakdown.
- `statistics_shipped`: shipped and unshipped sets, anchored on `gb`, per
  GB-end month or for each group of a chosen dimension. Cancelled sets will
  never ship, so groups leave them out. Overall, they come back as one row with
  a `NULL` month and shipped flag, so the page can say when every matching set
  was cancelled. Sets without a GB end come back with a `NULL` month, so the
  page says how many it leaves out.
- `statistics_year_bounds`: the first and last years with dated sets, or the
  current year when no set is dated later. The year slider spans these, so
  older sets added later widen it without a code change. When both are the same
  year, the filter sheet names it instead of showing a slider.

`statistics_group_values` gives the groups a set counts towards. It takes the
vendor, region and designer filters too, so a breakdown lists only the vendors
or designers that match them, as Explore does. Pass them from every aggregate
that groups sets.

A breakdown has a row for each group and status, which can pass the Data API's
row limit, so [`-queries.ts`](../src/routes/statistics/-queries.ts) pages
through it with [`batchQuery`](supabase-pagination.md). Statistics queries are
part of the keyset query family in
[`query-keys.ts`](../src/shared/lib/keysets/query-keys.ts), so catalogue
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
- the app bar's filter button and the filter sheet beside the pane. Group by
  is left out on Summary, which shows no groups, so a grouping chosen elsewhere
  neither badges the button nor is lost to Reset there;
- each view's own choice in the sheet, such as which date Timelines count by.
  `viewChoice` in the layout route lists them. They live in the URL but aren't
  filters, so they don't badge the filter button and Reset keeps them.

The filter button lives in a module of its own, because the app bar renders it
from the layout's static data, which every page loads. The sheet is only part
of the layout's code-split component. See
[Initial load and hydration](initial-load.md).

An open sheet stays open between views, because the layout sets `singlePage` in
its static data. See [State management](state-management.md).

A view's route preloads its queries in its loader, which waits for them only on
the server. In the browser, waiting would hold back a filter change until its
statistics load, so the view's
[`StatisticsBoundary`](../src/routes/statistics/-components/statistics-boundary/index.tsx)
shows the loading indicator instead. It also offers a retry when loading fails. The route also links its stylesheets, including the filter sheet's, in
its `head`. Components and stylesheets used by one view live in its `-components` folder, such as
[`status/-components`](../src/routes/statistics/status/-components).

When a view has to load its own data, such as in a story or when retrying a failed load, it reads
the year bounds first, because every other query depends on them, then loads the
rest together with `useSuspenseQueries`. Separate `useSuspenseQuery` calls would
each wait for the one before. List each query only once: without filters,
Summary's filtered and catalogue timelines are the same query.

Charts pass [`chartAnimation`](../src/routes/statistics/-chart-animation.ts) as
their `svgAnimation`, so a filter or view change tweens bars, lines and boxes to
the new data rather than crossfading the pane. It uses the page's default
spatial spring, solved in
[`src/shared/lib/springs.ts`](../src/shared/lib/springs.ts), the same module
that generates the CSS spring tokens. The library doesn't tween colours, so the
heatmaps' cells fade between colours with a CSS transition instead. Both are
skipped for reduced motion.

Every view with a chart links the
[chart tooltip's stylesheet](../src/routes/statistics/-components/chart-tooltip/index.css),
which also draws the charts' keyboard focus ring.

## Years

Without a choice, statistics cover every year. `from` and `to` in the URL are
inclusive years, converted to the half-open date range the functions take. A
year at the catalogue's bounds is left out of the URL and the request, so the
full range is the default rather than a filter, and sets later dated outside
the current bounds still count.

## Summary

[Summary](../src/routes/statistics/summary) reuses the other views' functions
rather than adding its own. Its overview shows the number of sets, live group
buys, the share shipped of the sets with a GB end, and the median GB length and
delay, each with the number of sets it's taken from where that isn't every set.
A figure that no set can give, such as the median delay before any set has an
original ETA, is left out until one can. Below it are compact versions of the
status bar, group buys per month and the time-to-ship histogram, which marks
the median with a line because the averages aren't beside it. The months
run from January of the first year with sets to the last month with sets, taken
from every set in the chosen years rather than only those the filters match.
The library only tweens a line or area between updates with the same number of
points, so changing the other filters animates the chart, while changing the
years usually redraws it at once. Without filters, that range needs no request
of its own. Each card links to its view with the current filters, and sets that
view's own choice, such as Timelines' date, to match.

## Timelines

[Timelines](../src/routes/statistics/timelines) count sets by the month their
group buy launched or their interest check started, chosen by the `timeline`
search param. A heatmap shows every month of the chosen years. Each cell's
colour mixes from a faint tint to the primary colour by its count relative to
the busiest month, and months without sets are only outlined.

The breakdown below it shows each month by the chosen group, as stacked bars or
one line per group:

- Without groups chosen in the filters, it names the eight largest groups for
  the chosen years and counts the rest as Other. With up to eight chosen, it
  shows those in the order they were chosen, so choosing another doesn't
  recolour the ones already shown. With more, it names the eight largest of
  them.
- Groups take colours from an eight-colour palette checked for colour-blind
  separation in light and dark mode, which is why the chart stops at eight.
  The theme's harmonised colours all lean towards one hue, so they couldn't
  give eight distinct ones. Other is the outline colour.
- The chart ends at the last month with sets, rather than the end of the last
  year.

Its table view lists every group for one month, picked with a month picker,
and opens on the month with the most sets. That query asks for every group, so
it loads only when the table opens, and a failure shows inside the card with the
charts still in place.

A month's total, in the table and the chart's tooltip, comes from the ungrouped
timeline rather than from adding up its groups. A set counts once for each of its
designers or vendors, so their shares can add up to more than 100%, and sets
without a known manufacturer or material belong to no group. When no set has
both a month and a group, the breakdown shows an empty state.

## Duration

[Duration](../src/routes/statistics/duration) measures GB length or the time
from IC to GB, chosen by the `duration` search param. The database returns every
duration in each group, and the page works out the statistics, because the box
plot needs every value anyway.

- A histogram shows how many sets took each length, with the mean, median, mode,
  range and sample standard deviation beside it. A tied mode shows the shorter
  duration. Durations past the 99th percentile gather into a final bar, so a
  few extreme sets don't squash the rest. With fewer than 100 sets that
  percentile is the longest one, so durations far beyond the spread of the
  shortest three quarters gather there too.
- A box plot compares the ten largest groups, or up to ten chosen ones in the
  order they were chosen. Its axis ends where the histogram's final bar starts, and
  longer sets sit at its edge; the boxes still use every set. A dashed line marks
  the median of every measured set, including those outside the groups shown. It
  sits behind the boxes so it can't hide a group's own median.
  Boxes pair `secondary-container` with `primary` lines, as MD3's sliders do,
  because `primary-container` can match `primary` and hide the median.
- Its table view lists every group's averages, sortable by any of them.
- When no measured set has a known group, the breakdown shows an empty state.

The [Duration components](../src/routes/statistics/-components/duration-statistics)
live with the shared statistics components, because Shipping uses them too.

## Shipping

[Shipping](../src/routes/statistics/shipping) shows how many sets have shipped
for each GB-end month, and for each group. The months show as a grid of years by
months or as a table. Each cell's colour mixes from a neutral 0% to the primary
colour by the exact share shipped; a partly shipped month never rounds to 0% or
100%, and months without sets are only outlined. When no matching set has a GB
end, an empty state replaces the months. Below,
the Duration components measure time to ship or delay, chosen by the `shipping`
search param.

Only sets with an original ETA have a delay, and editors record it by hand, so
the delay view shows an empty state until they do. It says how many sets it
leaves out.

## Vendors

[Vendors](../src/routes/statistics/vendors) uses the Duration components with
the `vendors` measure for vendors per set, then shows sets per listing region,
as bars for the 12 regions with the most sets or a table of them all, and a
table of every vendor. Regions come from the
[managed list](data-authorization.md#listing-regions).
