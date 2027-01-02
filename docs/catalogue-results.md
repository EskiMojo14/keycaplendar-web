# Catalogue results

Explore, Search and My Sets share `keyset_results`, a database RPC returning
ordered group occurrences from the invoker-security `keyset_result_entries`
view. Filtering, grouping and sorting happen before the Data API applies the
requested page range.

Explore's designer, profile, material, manufacturer, listing region and vendor
filters are applied inside the RPC before group totals and pagination. All six have Include
and Exclude modes, stored in the URL and retained across Explore tabs. Each
starts with nothing chosen, which applies no filter in either mode, so values
added later are included. An empty list in a URL also counts as no filter; the
RPC itself would match no sets for one, so callers leave it out. Choosing every
value is still a filter, since it leaves out sets without a value, such as
unlisted sets. Values within a selection are alternatives; active filters
combine. When both listing filters are active, one listing must match both.
Excluding a designer removes sets credited to that designer, except when
grouping by designer, where only that designer's occurrences are removed.
Listing exclusions keep sets with another listing that does not match the
excluded vendor or region; vendor grouping includes only matching vendor
occurrences. Unlisted sets remain visible when both listing filters are
unrestricted. Group totals reflect the remaining occurrences.
Duplicate and blank URL selections are removed; selected values no longer in
the catalogue remain visible and removable until the user clears them.
Profile, designer, vendor, region and colour options include only entries linked
to at least one set. Material and manufacturer options list every catalogue
entry, since sets also take their profile's default. These filters match a set's
own value or, failing that, its profile's default; sets with neither match no
selection, so excluding a material or manufacturer keeps them. These choices cover the whole
catalogue, regardless of the current tab or other filters. Paginated queries
avoid Data API row limits.
When grouping by designer, the designer filter retains only the selected
designer occurrences.
The profile filter's Any Cherry action uses the live `profiles.cherry` tag
inside the results RPC, rather than saving a snapshot of profile names. In
Include mode it stores `cherry=true` in the URL and keeps only sets with a
Cherry profile; in Exclude mode it stores `cherry=false` and leaves them out.
Changing mode switches between the two. The choice
survives tab changes and reloads; editing the profile selection replaces it
with an explicit selection in the same mode. Selecting it again clears it.
When a shared URL supplies both `cherry` and explicit profiles, the control
shows those profiles and the results must satisfy both filters. `ProfileFilter`
owns these rules for Explore and Statistics.
Profiles can supply default manufacturer, material and sculpt values. A keyset's
non-null value overrides its profile's default independently for each field;
null inherits the default, or remains unknown if the default is also null.
The `keysets_with_status` view resolves these values for detail, search and
catalogue results. Profile changes affect inheriting sets without changing their
individual `updated_at` timestamps. The sculpt is non-empty free text (for
example `1-2-3-4-5`); the editor chooses its formatting. Defaults and overrides
do not change profile filtering or grouping.
A keyset's heading on cards, list items and its detail page names its material
between the profile and colourway, such as `MT3 PBT Susuwatari`, when the
keyset sets a material that differs from its profile's default. The view's
`non_default_material` column gives that material, or null when the keyset
inherits the default or matches it. Labels, image descriptions, the URL's display
name and the page title all name the keyset as its heading does, which tells
apart sets that differ only by material. The display name is descriptive only,
so changing a material corrects the URL without breaking older links. Card and detail headings contain the same text, so they
transition as one piece.
Cards and list items mark a live group buy (status `ongoing`, including status
overrides) with the `release_alert` symbol and **Live**. During the final seven
days the days left replace **Live**, counting the end date, so a group buy
ending today has one day left; the symbol is then labelled **Live** for
assistive technology. The detail page shows the same indicator in
place of the **Live** status chip. The count uses the UTC date, as the view does
when it derives status. Server rendering and hydration use the date the root
loader rendered with, so cached HTML hydrates without a mismatch; the browser's
date then takes over and updates at UTC midnight (`useUtcToday`). Once the end
date has passed, the indicator hides even if cached data still reports the
group buy as live. Narrow list rows show only the symbol so the title keeps its
room, while the label remains available to assistive technology.
Keyset details show **Cherry** in the profile specification when the profile's
`cherry` flag is set; otherwise they show its name. The set title retains the
profile name in both cases.
When supplemental images are available, the detail page shows them in their
stored order in a separate carousel after vendors. Each image links to its
original; the main thumbnail remains in the header.
Shipping chips select either shipped sets or unshipped sets (including unknown
shipping status); neither selected leaves shipping unrestricted. The selection
is URL-backed and combines with the other filters before counts and pagination.
The colour filter groups linked colours by system, alphabetically. Within each
system, colours follow the rainbow order described for colour management in
[Tabs](tabs.md); `sortByRainbow` in `src/shared/lib/palette/rainbow.ts` implements it. Each option shows its hex swatch, or a paint-fill icon when it
has no hex.
Each selection identifies both its system and code; identical codes in different
systems are distinct. Some matches at least one selection, Every matches all
selections, and Exclude leaves out sets with any of them, keeping sets with no
recorded colours. No selected colours leaves results unrestricted in every mode.
Selection and mode are URL-backed and applied before group counts and pagination.
The shared `FilterControls` combines a multiple-selection autocomplete with
a Clear icon button beside it, which moves focus to the field. Its controlled `value` is the chosen values, or `undefined` when
nothing is chosen; it never reports an empty array. While nothing is chosen the
field shows `emptyText`: "Any" by default, or "None" in Exclude mode. The
colour filter uses it too. Explore renders these controls inline in its filter
drawer.
On wide screens the drawer remains alongside the catalogue while its controls
scroll independently; on smaller screens it is a scrollable modal sheet.

## Ordering and pagination

The shared query factory in
[`-result-queries.ts`](<../src/routes/(keysets)/-result-queries.ts>) requests one
lookahead occurrence to detect the next page. Explore, My Sets and
Search display up to 24 occurrences per page. More cards make switching tabs and
opening the filters slower, so measure both before raising it.

Groups follow the selected sort direction, with undated groups last. The
selected sorting orders sets within each group, with an ascending ID tie-breaker.
Search reuses `search_keysets` and its result ordinality to preserve relevance
ranking, including within a group. `search_keysets` matches each form of a name a
keyset shows, with or without its revision and its heading's material, so
`MT3 PBT Susuwatari`, `MT3 Susuwatari` and `SA Pulse r3.10` all match
exactly. A material alone matches only keysets whose heading names it.

Launch-month grouping keeps month, quarter and year buckets distinct. An
imprecise launch follows the more precise launches within its period, in
either direction: ascending order compares a period's last day and descending
order its first day, with finer precision first on a tie. Ascending groups run
March, Q1, April and so on, ending with December, Q4 and the year; descending
groups run December, Q4 2026 and so on, ending with January, Q1 and the year.
Sorting by launch orders sets the same way, so a month-precision set follows
the day-precision sets of its month. A set
with several designers has one occurrence per designer, but every card or row
retains all designer credits. Pagination counts occurrences rather than unique
sets. A group can continue on the next page; later pages do not reopen earlier
groups in an unchanged catalogue.

Vendor grouping follows the same occurrence model. Each set appears once per
distinct vendor, regardless of the number of listings from that vendor. Sets
without listings appear under **No vendor**, after named vendors in either
direction. Sorting by Vendor uses the alphabetically first vendor,
case-insensitively, followed by set name and ID; unlisted sets remain last.
Sorting by Vendor defaults to vendor grouping, which can be overridden.
Catalogue results include a `vendors` array for local grouping; callers using
complete local arrays must supply this metadata when grouping by vendor.

My Sets tabs, collections and shared collections render `KeysetResults` and load
through `loadKeysetResults`, both under `src/routes/(keysets)/`. They share its
search parameters, sorting controls and loading, empty and error states.

The account, filters, sorting, grouping and page size identify the query cache.
The renderers consume `orderedEntries` directly instead of regrouping loaded
sets or eagerly expanding all their designer memberships. Their existing
client-grouping path remains available to callers with complete local data.
Explore, Search and My Sets load the shared result stylesheet from the
keyset-results component directory in their route heads.
From 905px, each page's results sit in a [pane](panes.md) that scrolls on its
own. Keyset cards use the filled variant, so a card cut off by the pane's edge
reads as content to scroll to rather than a floating surface.
Explore and My Sets wait for their first results page and palette stylesheets
only during server rendering. In the browser, intent preloads start the results
query without waiting for it, because a navigation adopts an in-flight preload
of the same route. Navigations read only cached results, so a tab that is still
loading shows its results boundary's loading indicator instead of keeping the
previous tab visible. When an intent preload fails, a navigation resets the
failed query so the results boundary fetches it again instead of showing the
preload's error. Non-empty Search waits for its first page during server
rendering and intent preloads, and reads only cached results for in-place
changes. In-place sort changes keep the current results visible while they
load; see [Navigation](navigation.md).

Group headings include the total number of matching sets, such as **KAT (27)**,
even when only part of that group has loaded. The RPC computes `group_count`
after search, tab and membership filtering, before pagination. Each occurrence
carries its full group total; designer and vendor groups count a set once in each
group it belongs to. Hidden sets are excluded from public totals for the current
account, while saved-category totals include only that account's category members.
The view's nullable `group_count` column supplies the RPC's composite result
shape and relationship metadata; only the RPC populates filtered totals.
The local grouping path counts complete supplied arrays. Keep raw group names
as occurrence identities rather than including the displayed count.

Every result in card and list views offers a share action (or an edit link,
for editors and admins) and a link to the keyset's external page, with
set-specific labels. These need no per-account data, so results load no saved-set
memberships; favourites and other saved sets are changed on the detail page.

The shared pagination control loads more near the end and provides a manual
button. A failed page keeps existing results and offers a retry through a
snackbar. Appending results preserves their DOM nodes. Wide lists fill left-to-right, avoiding
column rebalancing as a group grows.

Paging currently uses offsets. Catalogue or membership changes between requests
can shift offsets; this is not a snapshot of the catalogue. Mutations invalidate
affected queries so loaded pages are refreshed.

Catalogue-management mutations share the query-family predicate in
`src/shared/lib/keysets/query-keys.ts`. Its roots also identify the Explore,
Search, My Sets, collection and detail queries, so changes to those keys remain aligned
with invalidation.

## Recent keysets

Before a search, the Search page shows two carousels: the ten sets added most
recently, and the ten others updated most recently. Sets in the first are left out
of the second. Each has a **Show all** link to the Archive tab with the same sort.

`recentKeysetsOptions` loads both with `keyset_results`, so the account's hidden sets
are excluded, and selects only the columns the cards use. The page waits for them,
and their palettes, during server rendering; in the browser, it shows a loading
indicator instead of delaying navigation. If they can't be loaded, the page shows the
usual search prompt and a snackbar with a retry action.

They are cached under `keysetSearchAccountKey`, beside search results but in a different
shape, so anything that updates that whole family has to handle both.

Cards use the fixed colour roles of each set's palette, which are the same in the
light and dark themes. Each carousel masks its square thumbnails with one shape:
`Cookie9Sided` for added sets and `Gem` for updated ones. Thumbnails are 160px wide,
so that a 320px square stays sharp on high-density screens. If a square fails to load,
the card shows the 16:9 thumbnail, cropped, then a broken image symbol if that fails too.

The thumbnail and name take part in the shared-element transition with the detail
page. The date doesn't, as the detail page shows the set's group buy or interest check there instead.

## Access control

Both the view and RPC run with the caller's permissions. My Sets reads
memberships for `auth.uid()` only and requires authentication; no account ID
parameter can impersonate another user. Public catalogue and search results
exclude the signed-in user's hidden sets, while My Sets can still show those
sets in their saved categories.

`p_collection` limits results to one of the caller's own collections, by its
short ID, and requires authentication. `p_share_token` limits them to the collection shared with that
token, and works signed out; the two cannot be combined. Both show every set in
the collection, including any the viewer has hidden. See
[Custom collections](data-authorization.md#custom-collections).

Anonymous reads do not access `user_keysets`, which remains unavailable to the
anonymous role. Signed-in membership reads retain the table's existing grants
and RLS policies. The occurrence view is read-only for application roles.

## Adding a grouping

Extend the occurrence view and RPC's accepted grouping values, then add the
client grouping option and heading formatter. Many-to-many groupings belong in
the occurrence stream, not in post-pagination expansion. Deduplicate memberships
before emitting occurrences, as vendor grouping does for multiple listings.

Keep the real-database regressions for group boundaries, collaborative sets,
date precision, relevance, hidden-set exclusion and large saved collections.

## Moving between keysets from their details

On a keyset's details, the left and right arrow keys open the previous and next
keysets in the results it was opened from, in the order shown. So do swiping on
a touch screen and the large link buttons below the details, which name each
keyset and use its palette. A keyset without a palette inherits the page's.
Escape goes back, as the app bar's back button does.

Cards and list items pass two values in history state when given a `resultsKey`:

- `keysetResults` is the results' query key. `useResultNavigation` rebuilds the
  query from it with `keysetResultsOptionsFromKey`, so pass the `queryKey` of
  the options that loaded the results.
- `keysetDetailOrigin` identifies the appearance that was opened, because
  grouped results can show a keyset several times. The return transition uses
  it too, so it is updated with each move.

Each move replaces the history entry, so Back returns to the results in one
step. The page slides towards the next or previous keyset, using the
`keyset-next` and `keyset-previous` view transition types. The buttons change
with the rest of the page, rather than when the navigation starts. Reaching the
last loaded result loads the next page. Details opened directly, or reloaded,
have no loaded results, so there are no buttons and the arrow keys and swipes do
nothing.
Hiding the open keyset removes it from the results, but its place is kept until
the user moves away. Going back and then forward to a keyset that has left the
results shows no buttons, and doesn't load more results to look for it.

While the details are open, the loaded results refresh when they're invalidated,
such as after changing saved sets or editing a keyset. Later pages wait for that
refresh, because each is requested by offset and would otherwise skip results
that have moved to an earlier page. Results loaded for another account are
ignored, so signing out leaves nothing to move through.

The route keys the details by keyset ID, so each heading is a new element that
takes focus, and screen readers announce it. The router carries the position of
nested scrollers between pages with the same structure, so `scrollToTopSelectors`
in `src/router.tsx` includes the images carousel, to start each keyset at its
first image.

The keys are ignored while a modal is open, in text fields, and in the images
carousel and wide notes, which scroll with them. Swipes are ignored there too, in
overlays and text fields, near the screen's edges, where browsers use them to go
back and forward, and while the page is zoomed in. The browser also drops swipes
made during a view transition.
