# Data authorization

The catalog is publicly readable. Mutations are granted through Supabase Auth
roles and enforced by PostgreSQL grants and row-level security, so access rules
apply to SDK queries as well as other Data API clients.

## Designer membership

Every keyset must have at least one `public.designs` relationship. Deferred
constraint triggers check this at the transaction boundary, so creating a keyset
and its initial designers, or replacing all its designers, must be atomic.
Create designer records separately before assigning them; the existing foreign
key rejects assignments to unknown designers.
The `create_keyset` RPC inserts the caller's linked designer in the same
transaction. The catalogue forms use `save_keyset_form_checked` to save the keyset
and its selected designers, colours, listings, and kit prices atomically. Direct
editor, admin, and service-role writes must also preserve this invariant.
When using separate Data API requests for a replacement, add the new assignment
before removing the old one.

Removing or moving the last assignment, including through a designer deletion
cascade, fails with `23514`. Deleting the keyset itself remains valid. Checks
lock and write affected keyset rows in ID order, preserving their timestamps,
so concurrent removals cannot both pass even under repeatable-read isolation.
The private, non-callable trigger function runs as its owner so role changes
before commit cannot hide rows from the check. Table grants and RLS still govern
the original mutation. The service role cannot truncate `designs`.

The migration refuses to install over keysets without a designer. Assign their
real designers first; do not create placeholder assignments or drop those sets.
The legacy import schema also requires a non-empty designer array.
Test fixtures use `seedKeysets` to insert keysets and assignments to existing
designers in one transaction.

## Sign-in

Users can sign in or create an account with GitHub. My Sets requires
sign-in; after OAuth the callback exchanges the PKCE code for a cookie-backed
session and returns to the requested path, query and fragment, or the home page
when sign-in was opened directly. The destination is kept in a short-lived,
same-site cookie scoped to the callback, so the Supabase redirect URL remains
fixed. The callback reconstructs the destination on the app's origin and
avoids redirecting back to sign-in or the callback, regardless of path casing
or repeated slashes; route guards still apply. A failed callback keeps the
destination for a retry, including paths that begin with multiple slashes.
On an initial server redirect the fragment is recovered from the browser's
sign-in URL, since it is not included in HTTP requests.
The app bar's account button opens a menu that links to sign-in for signed-out
visitors. Signed-in users can edit their profile there and, in a separate
group, sign out or [delete their account](#account-deletion). My
Sets is shown in navigation only while signed in. Signing out ends the current
session. The signed-in account button shows the account's
[profile](#profiles) picture, or the first character of its name while the
image loads or if there is none. The root route reads the current account through the request/router's
TanStack Query client, caching it in memory for one minute. The signed-in pathless
layout reuses that root context before loading child routes. This is navigation
UX, not a substitute for checking authorization in server functions and RLS.
The `current_roles` RPC returns an array of `public.account_role` values; the
account server function validates and converts it to a `Set` for membership and
intersection checks in route and UI code. The role schema uses the generated
enum constants.

The Manage destination and its `/manage` layout require an editor or admin
role. Its `/manage/keysets/create` and `/manage/keysets/edit/$id` pages are
non-indexable and open the saved catalogue entry after submission. The Add and
Edit FABs use the same role check, but direct route access is guarded too.
The save endpoint checks the caller's role before processing images; the
transaction uses the caller's own database permissions and row-level security.
Draft listing references are resolved inside the transaction so kit prices link
to the correct listing. Edits preserve the IDs of retained listings. The form
distinguishes unknown shipping status from shipped and not shipped, and
validates group-buy date order against the start date's precision.

The edit form keeps the version loaded with its initial values. The checked
save locks the keyset and rejects a different version before changing any rows.
Keyset and associated-record writes, including cascades, change that version.
This is separate from `updated_at`, which intentionally excludes cascades.
Conflicting saves retain the form's input and ask the editor to copy their edits
before reloading. The unchecked save implementation is private rather than an
exposed RPC.

The thumbnail, its square crop, supplemental images, and sales images are stored in
the public `keyset-images` bucket, in its `thumbnails/`, `square-thumbnails/`,
`supplemental-images/` and `sales-graphs/` folders. A stored image is reused from its own kind's folder,
or from the bucket root, where images stored before the folders existed are,
when the keyset already uses it as that kind. Any other stored image is copied
into the right folder. The save endpoint accepts PNG, JPEG, WebP, GIF, and AVIF
up to 8 MB per image added by URL. Uploaded files have lower limits, because
Netlify limits a request to 6 MB, or about 4.5 MB of files once encoded: 2 MB
for a thumbnail or sales image, 4 MB for a supplemental image, and 4 MB for all
new files in one save. The form and the server share these limits, from
`src/routes/_signed-in/manage/keysets/-image-limits.ts`. New images are decoded with a pixel limit before upload.
A save stops working on new images after 30 seconds, removes those it stored,
and asks the editor to add fewer at once, because Netlify stops a function
after 60 seconds.
New thumbnails are cropped to 480 × 270 and stored as WebP, keeping any
animation. A new thumbnail also gets a [square crop](image-palettes.md#square-thumbnails)
of the same image, stored in `square_thumbnail`. Every keyset has one.
Other images are stored as they are. Stored images never change at
their URL, so they are cached for a year. The endpoint
downloads external HTTP(S) images without credentials,
checks the resolved address on every redirect, and stores the bucket URLs.
Already hosted images are reused. An unchanged thumbnail retains its existing
seed; a new thumbnail, or one without a stored seed, is analysed. Only the
server writes to the bucket.
Storage is outside the database transaction: the endpoint attempts to remove
new uploads if image processing fails or the database rejects the write. It
doesn't delete files when the write's outcome is unknown or when an existing
image is replaced.

Each create draft has a request ID scoped to its signed-in editor. Before
processing images, the save endpoint looks up that ID and a fingerprint of the
submitted fields and image sources. A matching completed request returns its
keyset without downloading or uploading images again; changed input reports a
conflict. First attempts are still deduplicated atomically inside the create
transaction. Keyset ID renames cascade to these request records.

Data management groups profiles, designers,
vendors, regions, materials, manufacturers and colours under `/manage/data`; its default tab is
Profiles. Creation and renaming trim surrounding whitespace from catalogue names
and reject blank names, and database checks reject blank or padded ones. Keyset forms also trim their catalogue selections.
Each tab filters its loaded names as the search query changes. The query is
kept in `?query=`, ignores case, accents and surrounding whitespace,
and is cleared when switching tabs. Browser Back restores the previous URL and
its query. Lists render 48 matching records initially and reveal more on scroll,
with a Load more results button as a fallback. Searching always considers the
complete cached list and resets the visible batch. Editors and admins can create
and edit profiles at `/manage/data/profiles` and delete profiles that no keysets use.
Renaming a profile cascades to its keysets. The list displays each profile's
keyset count; the database foreign key also rejects deletion when a profile is
in use. Successful profile changes invalidate the management list and Explore's
profile filter options; updates also invalidate cached keyset results and
details. Creation and editing failures remain visible inside the dialog,
preserving the entered values for a retry. During a save, the dialog remains
open and its Cancel action is disabled until the request settles.
The profile form selects manufacturer and material defaults from their
catalogues and accepts the sculpt as free text. Blank defaults are stored as null.
Editors and admins can also create and rename designers at `/manage/data/designers`.
The list shows each designer's keyset count. Deleting a designer removes their
keyset assignments and directly associated catalogue review issues, but the
database rejects deletion if it would leave any keyset without a designer.
Account-linked designers cannot be deleted until an
admin unlinks them on the Users page; the database enforces this restriction.
The role-checked designer management RPC exposes a deletion-eligibility flag
to editors and admins without revealing the linked account's identity. The
button uses that snapshot; database constraints still handle concurrent changes.
Renaming cascades to keyset assignments and account links, and refreshes
catalogue and admin caches. Save errors remain in the dialog.
Editors and admins can manage vendors at `/manage/data/vendors`. A vendor's optional
country is stored as an uppercase two-letter country code. The form and
database validate its format, not membership in the ISO list. Renaming a vendor
updates its listings and review issues. Deleting a vendor also deletes its
listings, their review issues and attributed kit prices, and directly associated
vendor review issues; keysets and unattributed prices remain. The confirmation
describes the consequences of a successful deletion. Changes refresh vendor
filter options and cached catalogue results.
The keyset editor can also create a vendor from its listings section; the
refreshed vendor is then available when adding a listing.
Its colours section can create catalogue colours and colour systems, and add or
remove existing colours from the keyset. Primary and accent can independently
be set to an assigned colour with a hex value, or cleared; they can be the same
colour. Existing assignments without a hex value remain until changed or removed.
Manufacturer, material, and sculpt can be overridden per keyset; blank fields
leave the profile defaults in effect. Sculpt formatting is chosen by the editor.
The keyset editor can also create a manufacturer or material beside its field;
the refreshed entry is then available to select.
Manufacturers can also record an optional headquarters country with the same
two-letter code format; it does not identify where an individual keyset was made.
Manufacturer and material lists count direct keyset assignments and profile
defaults separately. A referenced entry cannot be deleted while either count
is non-zero, and renaming it cascades to both kinds of assignment.

Editors and admins work through catalogue review issues at `/manage/review`.
It groups issues by the keyset, vendor, or designer they are about, putting a
listing's issues with its keyset. The list has a subheading for each type and
orders each type by most issues, then by name; type filter chips keep their
choice in the `types` search parameter. The open item is part of the path,
`/manage/review/$type/$id`, where the ID is a keyset ID or a vendor or designer
name, and opening another item keeps the filter. Each item links to the page
where it is fixed.

The keyset editor lists that keyset's open issues, including its listings', in
a **Review issues** side sheet, so they can be dismissed while editing. An app
bar button badged with the issue count toggles the sheet, whose open state is
the editor's `issues` search parameter; the queue's **Edit keyset** link sets
it, so the sheet opens on arrival. From 1240px wide the sheet sits beside the
form, which spans the page so the sheet takes its width from the form's
margins, and the floating edit toolbar moves aside for it. Narrower windows
show it as a modal, where a dismissal's **Undo** snackbar waits until the sheet
closes. The issues load without delaying the editor: a failure shows inline in
the open sheet, or in a retryable snackbar while it is closed.

Editing a record never resolves its issues. An editor dismisses each issue once
they have checked it, or all of an item's issues at once with **Dismiss all**,
which deletes them; the snackbar's **Undo** raises them again with their
original subject, reason, details, and creation time. Deleting a
keyset, vendor, designer, or listing still deletes its issues, and the legacy
import still removes `legacy_` issues whose cause it no longer finds.

From the expanded width the list and the open item show side by side, each
scrolling on its own below the filter chips, and changing the open item
crossfades only the detail pane through the `review-detail` view transition
type. Changing the filter crossfades only the list through the `review-filter`
type. Narrower windows show one
pane at a time, moving between them like other Manage pages, and the app bar's
back returns from the open item to the list.

The `/manage/users` page additionally
requires the admin role. Signed-out visitors are sent to sign-in with their
requested destination; signed-in users without the required role are sent to
Explore. Navigation visibility and route guards do not authorise server
operations: those must still enforce permissions independently.

The signed-in guard returns `{ account }` from `beforeLoad` after its check.
TanStack merges this into route context, giving descendant loaders and
components a non-null account without repeated guards.

Auth subscriptions remove the cached account when signing out, switching users,
receiving updated user metadata, or refreshing a token. Removal cancels in-flight
reads so the previous identity cannot repopulate the cache. Route context is then
refreshed outside the Supabase auth callback, and signed-out sessions leave
protected routes. Initial-session and repeated same-user sign-in events reuse
the cache. Successful deletion clears it; a last-admin refusal does not.

The root route reads the account and preferences with
`queryWithBackgroundRefresh` from `src/shared/lib/query.ts`, so navigation never
waits for them once they are cached. A stale copy is used straight away and
refreshed in the background; if the refresh differs by value from the copy in
route context or loader data, `setupRootRefresh` in `src/routes/-root-refresh.ts`
invalidates the router so guards, navigation and the theme catch up. A refresh
that finishes during a navigation is compared once that navigation resolves,
because the navigation has already read the stale copy. Out-of-band
role changes therefore apply shortly after the first navigation that finds the
account stale; server-side authorization still takes effect on the next database
request.

After an application mutation changes the current account's profile or roles,
invalidate `getCurrentAccount().queryKey` and then invalidate the router so its
guards and navigation receive fresh context. Explicitly invalidated data is
awaited rather than served from the cache. Router invalidation alone honours
Query's stale time and does not force an account refetch.

The router creates a Supabase client alongside its query client and store.
Route components use that client for browser auth operations and subscriptions.
Server functions use `withSupabase` to create a client for their own request;
server route handlers likewise create a request-scoped client. Do not share a
server client between requests or use the admin client in browser code.

Server functions that need the current user can use `withCurrentUser`, which
includes `withSupabase`, verifies the claims, and supplies nullable
`context.currentUser`. `requireCurrentUser` builds on it and rejects signed-out
requests with HTTP 401, supplying non-null claims to successful requests. Both
mark responses private and non-cacheable; database RLS remains authoritative.

Each account receives a randomly selected extended avatar color at creation,
including beige. Adding a color to the enum affects new accounts only.
Existing accounts are assigned one by the migration. The color is stored in
`public.user_metadata`, separate from Supabase Auth's user-editable metadata,
and is used for the avatar's initial while its image loads or is unavailable.
Authenticated users can read their own row; admins can read all rows. Client
roles cannot write or delete metadata, and deleting an account removes its row.

Enable the GitHub and email providers and public signup in Supabase Auth. Configure the
GitHub OAuth application with the Supabase Auth callback URL shown in the
provider settings; this is distinct from the application's `/auth/callback`.
Add the application callback URL `/auth/callback` to Supabase's redirect
allowlist for each application origin.
Production should use HTTPS and an explicit allowlist. The local configuration
includes these URLs for `localhost:3000`, `localhost:3001`, `localhost:3002`,
`localhost:5173`, `127.0.0.1:3001`, and `127.0.0.1:3002`. Use the same origin
throughout sign-in and add URLs for any other development port. Restart local
Supabase after changing the allowlist.
Local provider credentials and secrets must be configured separately; never
commit them. See Supabase's [GitHub](https://supabase.com/docs/guides/auth/social-login/auth-github) and
[redirect URL](https://supabase.com/docs/guides/auth/redirect-urls) guides.

### Email sign-in

People can also sign in, or create an account, with only their email address.
The sign-in page sends one email containing both a link and a one-time code;
the `sign-in-panel` route component owns that flow, and the route supplies its
Supabase calls. A code completes sign-in in the browser and then loads the
return destination. A link opens `/auth/callback?token_hash=…&type=email`,
which redirects to `/sign-in?tokenHash=…` without using the token. The page
asks the person to continue, then verifies the token hash in the browser. Mail
scanners and link previews open emailed links before people do, and verifying
on that request would use up both the link and the code, which share one
token. Unlike a PKCE code exchange, verifying a token hash does not need the
requesting browser's code verifier, so links also work on another device. Only
the browser that asked for the email remembers its return destination;
elsewhere, the link returns to the home page.

Supabase links an email sign-in to an existing account with the same verified
address, including one created through GitHub.

The email template is [`supabase/templates/sign-in.html`](../supabase/templates/sign-in.html).
It builds the link from `{{ .RedirectTo }}`, the `/auth/callback` URL the page
requests, so every allowlisted origin receives a link to itself. Local
Supabase uses it for both the magic-link and confirmation emails, since new
and unconfirmed addresses receive the confirmation email; Mailpit shows the
messages at `http://127.0.0.1:54324`. Restart local Supabase after changing the
template.

For a hosted project:

- Configure custom SMTP. Supabase's default sender only delivers to project
  team members and sends at most two emails an hour, and new Free-plan
  projects cannot customise templates without it.
- Paste the template into both the **Magic link** and **Confirm signup**
  email templates.
- Raise the email rate limit to suit expected sign-ins, and consider CAPTCHA
  protection, since the sign-in form sends email to any address.

See Supabase's [passwordless email](https://supabase.com/docs/guides/auth/auth-email-passwordless)
and [custom SMTP](https://supabase.com/docs/guides/auth/auth-smtp) guides.

## Account deletion

Signed-in users can delete their own account from the account menu after
confirming in a dialog. The `deleteCurrentAccountFn` server function in
[`auth/index.ts`](../src/shared/lib/auth/index.ts) verifies the caller's claims, signs the
user out globally so their refresh tokens are revoked and this browser's
cookies are cleared, then deletes the Auth user with the admin client.
Existing access tokens remain valid until they expire, but they identify a
user that no longer exists.

Foreign keys remove the user's settings, profile, saved set memberships, roles, and
designer link with the Auth user. The server function then removes their
uploaded avatars from storage; a storage failure is logged, since the account
is already gone. Public catalog data, including a linked
designer record, stays in place.

The last admin cannot be removed. A trigger on `private.user_roles` rejects
deleting or demoting the only remaining admin row, including the cascade from
deleting their Auth user, so the rule also holds for dashboard and admin API
deletions. Concurrent removals are serialized so two admins cannot remove each
other at the same time. Before deleting, the server function calls the
caller-scoped `public.is_last_admin` RPC and returns a `last-admin` result that
the dialog explains, instead of signing the user out first. To delete the last
admin, first [assign another admin](#initial-admin).

Admins can also delete users from the expanded user item after confirmation.
The server verifies the caller's current admin role before using the Auth
admin API; the same last-admin trigger applies. Deleting their own account
first signs the caller out globally and clears the local session. Deleting
another account removes its sessions through the Auth deletion cascade;
existing access tokens remain valid until expiry.

## Roles

Application roles are stored in `private.user_roles`, not in user-editable
metadata or JWT claims. Role changes therefore take effect on the next database
request without waiting for a token refresh.

- **Admin:** can perform all editor actions, grant or revoke editor access, and
  nominate or remove Auth users as designers.
- **Editor:** can create, update, and delete records in every public catalog
  table. Editors cannot read or modify Auth accounts or the private links
  between Auth users and designer records, but can see whether deletion is
  eligible. Removing a linked designer record
  requires an admin to unlink its Auth account first.
- **Designer:** is derived from a private link between one Auth user and one
  designer record. Designers can update keysets that list them as a
  designer, but only editors and admins can delete them. They create keysets through an RPC that also creates their
  designer-keyset relationship in the same transaction.
- **Other signed-in users:** can read public catalog data but cannot mutate it.

The `public.current_roles` RPC returns the caller's current roles as a
`public.account_role` array. The public enum includes designer because this
role is derived; the separate `private.app_role` enum contains only assigned
roles. `public.is_last_admin` reports whether the caller is the only admin. The `private.designer_users` mapping is not exposed through the Data API,
so public reads of designer records do not reveal Auth user IDs.
`public.current_designer_username` returns zero or one row containing only the
caller's linked designer username. It accepts no user ID and cannot look up
another account's mapping.

Admins can search and filter Auth accounts, sort them, and load additional
pages in the Users screen. `admin_users` and `admin_designer_options` check the
caller's current admin role before returning account details or designer links;
anonymous callers cannot execute them. The list uses a stable sort-value and
user-ID cursor, with missing sort values last and ties ordered by user ID.
The Users screen removes surrounding whitespace before searching; direct RPC
calls trim ordinary spaces only. Search ignores case, and selected role filters
match any of those roles. For unchanged accounts, loading all pages returns
every matching visible user once, in order, with up to 50 users per page.
Collapsed rows defer their detail controls, including the designer picker, until
first opened. Those controls stay mounted afterwards so collapsing a row does
not reset its local state.

The cursor does not freeze a snapshot. If accounts change while pages are being
loaded, users can move across the cursor and be missed or repeated; reloading
the list starts again with current data.

Editor access changes use `grant_editor` and `revoke_editor`. Designer links
are changed through `admin_set_user_designer`, which checks admin access and
replaces the link in one transaction. A designer already linked to another user
cannot be taken over, and a failed replacement leaves the original link intact.

## Keyset identifiers

`keysets.id` remains the internal text primary key used by relationships. New
rows default to a 20-character random alphanumeric ID, matching the format of
Firestore automatic document IDs. An explicit ID can still be supplied for
legacy imports. A primary-key collision is rejected and the caller must retry.

The `create_keyset` RPC generates an ID when `p_id` is omitted or null, and
returns the generated ID with the new set. Existing named RPC arguments remain
compatible. For direct SQL calls using positional arguments, `p_id` has moved
from the first argument to the last; switch to named arguments such as
`p_profile => ...` and `p_id => ...` to preserve explicit IDs.

`short_id` is a separate, non-null, unique public identifier, also exposed by
`keysets_with_status` and the `create_keyset` RPC. New rows receive a
16-character random hexadecimal value by default; changing a set's name does
not change it. Inserts can supply an existing legacy alias instead. Empty or
space-only values and duplicates are rejected, including a generated collision,
which the caller must retry. Changing a short ID explicitly can break existing
links. Existing rows receive generated identifiers when the migration runs.
The [legacy migration](legacy-migration.md) imports legacy aliases as short
IDs, keeping the existing short ID and raising a review issue on a collision.

## Kit prices

`kit_prices` records a name, exact non-negative decimal amount and uppercase
three-letter currency code for a keyset. Currency validation checks the code's
format, not membership in an ISO currency list. The name can describe an
accessory as well as a kit. A price can optionally reference a listing belonging
to the same keyset; a missing listing means its source is not identified.
Each keyset, listing (including no listing), name and currency combination is
unique. A listing can have prices in multiple currencies.

Prices are publicly readable; editors and admins can add, edit and delete them.
Deleting a keyset deletes its prices. Deleting a listing, including through
vendor deletion, deletes its attributed prices but preserves unattributed
prices. Price tiers, uncertain currencies and tax details remain in notes
rather than being represented as structured prices. The
[legacy import](legacy-migration.md#facts-read-from-notes) reads only
unambiguous price lists from legacy notes. PostgreSQL stores the amount exactly, but JavaScript
`number` values may not preserve arbitrary decimal precision.

## Keyset update times

`keysets.updated_at`, also exposed through `keysets_with_status`, records the
latest change to a set or its designer assignments, listings, kit prices, and
colour assignments. Moving a relationship updates both sets. No-op edits do not count.
Changes to shared catalogue records, including cascaded renames or removals,
and personal saved-set activity do not update affected sets. A date-derived
status changing as time passes does not count as an edit either.

Sets imported from the legacy site take their last edit time there; see
[Legacy migration](legacy-migration.md#mapping). New sets start with the current
time. These timestamps
are not an edit history and should not be interpreted as one. Database triggers
maintain them transactionally; the direct-edit trigger compares stored inputs
rather than generated date columns, so its comparison must include any new
editable keyset columns.

## Keyset status

Keyset statuses use the `public.keyset_status` enum. The status view uses
`status_override` when it is set; otherwise, it derives status from group-buy
dates. `canceled` is an explicit override and is not inferred from dates.
An end date in the past takes precedence over the launch date. For an
imprecise launch, the set stays `future` until the last day of the indicated
period, when it becomes `ongoing`. When such a set has no end date, the last
day of its launch period stands in as the end date, so it is `closed` from the
following day. Sets with a day-precision launch and no end date stay `ongoing`.

`gb_launch_precision` uses the existing `date_precision` enum (`day`, `week`,
`month`, `quarter`, or `year`) and defaults to `day`, including for existing
rows and callers. An imprecise `gb_launch` must be the first day of its period;
weeks start on Monday. The precision has no meaning when `gb_launch` is null.
The `create_keyset` RPC accepts the optional `p_gb_launch_precision` parameter.
For example, `p_gb_launch => '2026-07-01'` with
`p_gb_launch_precision => 'quarter'` represents the third quarter of 2026.

Vendor `country` is optional and may be null when unknown. When provided, it
must use the two-uppercase-ASCII-letter ISO 3166-1 alpha-2 format, such as `GB`.
The database checks the format, not whether the code is assigned. Listing
regions describe where a listing is available and do not establish the vendor's
country. Existing non-null country names must be converted to codes, or cleared
to null if unknown, before applying this constraint.

## Catalogue review issues

`public.catalog_review_issues` is a private review queue accessible through the
Data API only to editors and admins. Each issue refers to exactly one existing
keyset, vendor, designer, or listing, and has a non-empty reason code and
optional details. A subject can have multiple reasons, but only one issue per
reason. Subject renames follow foreign keys; deleting a subject also deletes its
issues.

Every issue is open. Editors and admins resolve an issue by deleting it, after
which the same reason can be raised again; editing the catalogue does not
resolve it automatically. Review waits until the last legacy import, which
raises again any issue whose cause is still in the legacy data and deletes
those whose cause it no longer finds.

The [legacy migration](legacy-migration.md) raises issues alongside the
records it imports and reports rejected source records separately. It does not
infer a vendor's country from listing regions or link designer identities to
accounts. Editors work through the issues on the review page at
`/manage/review`, described above.

## Keyset colours

`color_systems` holds editable colour systems, including the seeded `Generic`
system marked by `is_generic`. `colors` holds a code within a system, and
`keyset_colors` links sets to these shared records. For example, a set can
have both `GMK ABS` / `U9` for precise matching and `Generic` / `Red` for broad
filtering. Generic tags are assigned independently; a precise colour does not
automatically imply a generic tag. The keyset detail page groups non-generic
colours by system and shows codes without a hex value in an outlined chip with
a paint-fill icon instead of a swatch; generic colours remain available for
other catalogue features. An empty set of links means no colours have been
recorded, not necessarily that the set has no colours. A colour can have an
optional opaque sRGB `hex` value in lowercase `#rrggbb` format; null means no
hex value has been recorded. `allow_copy`, off by default, adds a button to the
colour's chip on keyset details that copies its hex. Editors set it with a
checkbox in the colour dialog; it has no effect while the colour has no hex.
The legacy import turns it on when it fills a hex from the
[manufacturer colours](legacy-migration.md#colour-hex-values), and never turns
it off: a colour an editor has already allowed copying stays copyable even when
the import fills its hex with an approximate value.

The migration seeds the generic colours Red, Pink, Purple, Blue, Cyan, Teal,
Green, Yellow, Orange, Brown, Grey, Black, White, and Beige. Their initial hex
values use the Material 500 presets, except for Black
(`#000000`), White (`#ffffff`) and Beige (`#d6c3a3`). They are representative
display colours, not exact physical colour matches. The migration fills missing
hex values without replacing values already set by an editor.

Migrations also add the GMK ABS, GMK PBT, Signature Plastics ABS, Signature
Plastics PBT, Pantone, RAL Classic and RAL Design systems. GMK and Signature
Plastics give each material its own codes, so ABS and PBT are separate systems.
Codes are added by editors and the
[legacy import](legacy-migration.md#colour-hex-values), with approximate hex
values from the colour hex lookup.
Editors and admins manage shared systems and codes; linked designers can assign
existing colours only to their own sets. Everyone can read the systems, codes,
and links.
System names are unique ignoring case, and codes ignoring case and spacing
within their system; neither can have surrounding spaces. Renaming a system or code preserves its links;
deleting one removes its dependent colours or links. Each set may designate
one assigned colour as primary and one as accent; the same colour can serve
both roles. A selection must have a hex value when chosen. Editors, admins,
and linked designers can call `set_keyset_palette` to replace or clear both
roles atomically; it rejects unassigned colours and serialises changes for the
same set. Direct assignments remain subject to the same role uniqueness and
hex requirements. Removing a selected colour or clearing its hex leaves the
[palette fallback](image-palettes.md#store-the-seed-on-the-keyset) in use.
The Colours management tab displays systems separately and groups colours by
system. Search matches system names and colour codes; each list loads more
results as it is scrolled. Editors can manage colour codes with optional hex
values. The generic system cannot be renamed or deleted there. Deletion
confirmations warn that dependent associations will be removed; keysets
themselves are not deleted.

### Colour codes

`normalizeColourCode` in
[`src/shared/lib/colour-codes/index.ts`](../src/shared/lib/colour-codes/index.ts) gives each
seeded system's codes one standard form, so variants such as `100c` and
`PMS 100 C` are stored as one colour. The colour dialog tidies the code when the
code field is left or the system changes, rejects codes that do not fit the
system with an example, and saves the standard form. A system change
standardises the code as the editor typed it, so switching back to another
system restores it. The colour hex lookup and
the legacy import use the same rules.

| System                 | Standard form                                                                 | Accepted variants                     |
| ---------------------- | ----------------------------------------------------------------------------- | ------------------------------------- |
| GMK ABS                | One to four uppercase letters or digits, such as `WS1`                        | `GMK ws1`                             |
| GMK PBT                | One to four uppercase letters or digits, such as `XW1`                        | `GMK xw1`                             |
| Signature Plastics ABS | One to four uppercase letters or digits, such as `BFK`                        | `SP bfk`, `Signature Plastics BFK`    |
| Signature Plastics PBT | One to four uppercase letters or digits, such as `WAN`                        | `SP wan`, `Signature Plastics WAN`    |
| Pantone                | Name and uppercase suffix, such as `100 C`, `Cool Gray 11 C` or `19-4052 TCX` | `PMS 100c`, `PQ413c`, `cool gray 11c` |
| RAL Classic            | Four digits, such as `8019`                                                   | `RAL 8019`                            |
| RAL Design             | Hue, lightness and chroma, such as `010 80 20`                                | `RAL 0108020`, `010.80.20`            |

Pantone codes need one of the suffixes `C`, `U`, `CP`, `UP`, `XGC`, `TCX`,
`TPX`, `TPG` or `TN`, after a name of one of these forms: a three- to
five-digit number such as `100` or `10393`, a textile number such as `19-4052`,
a Pantone Plus number such as `P 100-1`, or words with an optional number such
as `Cool Gray 11`. `Grey` is stored as `Gray`, as Pantone spells it. Rules are matched by system name, so a renamed system loses
its rules. Codes in other systems only have their whitespace trimmed and
collapsed. The database does not apply these rules: it only rejects a code that
differs from another in the same system by case or spacing.

## Keyset materials

`public.materials` is the shared material catalogue, keyed by its name and
seeded with `ABS` and `PBT`. `keysets.material` is optional and references a
catalogue name; a null value means no material has been recorded. The field is
available through both `keysets` and `keysets_with_status`. Renaming a material
updates linked keysets, and a material cannot be deleted while keysets refer to
it. Everyone can read the catalogue; editors and admins manage its entries,
while linked designers can set the material on their own keysets.

## Listing regions

`public.regions` is the shared list of regions a listing can be available in,
keyed by name, and `public.listing_regions` links listings to them, so a
listing can only name a known region. The migrations add the regions the legacy
catalogue uses. The database rejects a name with surrounding or repeated spaces,
or one that differs from another region only by case; the region form collapses
spacing before saving. Everyone can read both tables; editors and admins manage
them at `/manage/data/regions`. The keyset editor can also create a region from
its listings section; the refreshed region is then available in the listing
dialog, which offers only known regions. A draft can name a region that another
editor has since renamed or deleted. Saving it is rejected with a message saying
so, and the listing dialog names the region to remove.

Renaming a region updates its listings and counts as an edit of their keysets. A
region cannot be deleted while listings use it. Region filters in URLs hold
names, so renaming a region breaks links that filter by its old name; the filter
shows the old name until it is cleared. Until cutover, a renamed region must
still [match the legacy spelling](legacy-migration.md#what-a-run-changes).

## Keyset images

The required `thumbnail` remains the main image URL. `supplemental_images` is
an ordered, non-null array of additional image URLs, empty by default and
without null entries. Both fields are publicly readable through `keysets` and
`keysets_with_status`. Editors and admins can update either field on any
keyset; linked designers can update their own keysets. Creating a keyset
through `create_keyset` starts with an empty supplemental list, which can be
updated afterwards. These fields store URLs; they do not upload image files.

`public.sales_images` holds a keyset's sales images in `position` order, each
with its URL and a `third_party` setting, which is false when dvorcol made the
image. The table is publicly readable, with the same write access as the keyset
it belongs to. `save_keyset_form` replaces the whole list, keeping the rows whose
IDs it's given, and rejects IDs that belong to another keyset. Changing a sales
image updates its keyset's `updated_at`.

## User settings

`public.user_settings` holds at most one row per Auth user. Authenticated users
can read, create, update, and delete only their own row; deleting the Auth user
also deletes the settings. Signed-out visitors cannot access the table.

PostgreSQL enums constrain the preset settings and expose their values in generated
TypeScript types. Theme accepts `system`, `light`, or `dark`; contrast accepts `system`,
`standard`, `medium`, or `high`; colour style accepts `tonal`, `neutral`, `vibrant`, or
`expressive`; density accepts `small`, `medium`, or `large`.
The optional `seed_color` column accepts opaque lowercase `#rrggbb` values.
`preserve_primary_chroma` records that the seed keeps its own chroma, and only
applies while `seed_color` is set.
A missing row or a null field means that preference has not been set, distinct
from an explicit `system` or `medium` choice.

The preference types and Valibot schemas in
[`preferences.ts`](../src/shared/lib/preferences.ts) use the generated Supabase
enums as their source of truth. The schemas validate individual non-null values,
including values decoded from cookies; they do not supply defaults. The
preference factory pairs each schema with its database column and fallback;
the server functions remain module-level declarations for TanStack Start.

For each preference, `getThemePreference`, `getContrastPreference`,
`getDensityPreference`, and `getSeedColorPreference` return the signed-in user's database value when set,
then a valid browser cookie, then the default (`system`, `system`, `medium`, and `null`,
respectively). Signed-out visitors use only cookies and defaults. Invalid cookies
are discarded. Reads do not copy cookie values into the database or update
cookies from the database.

The corresponding setter server functions validate their input and persist the
individual preference in a year-long, HttpOnly, SameSite=Lax cookie. When
signed in, they first upsert only that database field; an error is surfaced and
the cookie is not changed. Cookies are secure on HTTPS, and preference responses
are private and not cacheable. These functions do not apply preferences in the UI.

```ts
const theme = await getThemePreference();
await setThemePreference({ data: "dark" });
```

## Profiles

Each account has a display name and profile picture. By default they come from
the sign-in provider's user metadata (`full_name`, `name` or `user_name`, and
`avatar_url`); an account without a provider name is named by its email
address. Users can choose their own from **Edit profile** in the account menu.
Those choices live in `public.user_metadata`, not in Auth user metadata, which
users can edit freely and which OAuth sign-in overwrites:

- `display_name` overrides the provider name when set. It has at most 50
  characters, no control characters, and no leading or trailing whitespace;
  saving a blank name clears it.
- `avatar_source` is `provider` (the default), `custom` or `none`. A removed
  picture shows the initial even when the provider has one.
- `avatar_path` is set exactly when the source is `custom`, and can only name
  `<user_id>/<uuid>.webp` in the user's own folder of the public `avatars`
  bucket.

Authenticated users can update only those columns of their own row; the
assigned avatar colour stays read-only. The `updateProfileFn` server function
in [`profile.ts`](../src/shared/lib/auth/profile.ts) validates the name, crops an
uploaded image of up to 4 MB to a 256px WebP (dropping embedded metadata such as
location), and uploads it with the admin client under a new path, so public
URLs can be cached indefinitely. There are no client storage policies. After
saving, it removes only the avatar that the save replaced, so overlapping saves
or resets cannot delete an avatar another request has just set; an overlap may
instead leave an unused upload, which is removed with the account. An image
that cannot be decoded returns an `invalid-image` result, and choosing `custom`
without a file when no upload is stored, such as after an admin reset, returns
`missing-image`; the dialog explains both.

Admins can reset a profile from the expanded user item in Manage. The
`admin_reset_user_profile` RPC checks the caller's admin role, restores the
provider name and picture, and records `profile_reset_at`; the
`resetUserProfileFn` server function then removes the avatar the reset cleared.
The admin users RPC's `has_custom_profile` enables the action only when there
is something to reset. Users may clear their own `profile_reset_at`. The next
time the app loads for them, a [banner](banners.md) explains the reset and
offers **Edit profile**. It stays on every visit until they dismiss it or
choose to edit, which clears the timestamp. Saving a profile clears it too,
which removes the banner.

`getAccount` in [`account.ts`](../src/shared/lib/auth/account.ts) resolves the
shown name and picture: the user's choice, then the provider's, then the email.
The admin users RPC applies the same precedence. Other people see a profile only
on a [shared collection](#custom-collections), after its owner has been shown a
preview. `publicProfile` gives that view of an account, and leaves out the email
address. Any future public view must also go through a narrow RPC, never expose
the email address, and preview the profile to the user first.

## Saved sets

`public.user_keysets` records a user's membership in the independent
`favorites` and `hidden` categories, constrained by the
`public.user_keyset_category` enum. The server function validator uses its
generated TypeScript values. A set can belong to both.
Authenticated users can read, add, and remove only their own
memberships; signed-out visitors have no access. Deleting a user or keyset
removes the corresponding memberships, and renaming a keyset preserves them.

The request-scoped server functions in
[`saved.ts`](../src/shared/lib/keysets/saved.ts) verify the caller and
return private, non-cacheable responses.

```ts
await addUserKeyset({ data: { keysetId: "example", category: "favorites" } });
await removeUserKeyset({ data: { keysetId: "example", category: "favorites" } });
```

Adding an existing membership and removing an absent one are idempotent.
Callers should serialize changes to the same membership; concurrent requests
from different clients have no guaranteed ordering. The keyset detail page
reads both memberships for the current account and synchronises changes
with search, Explore and My Sets. My Sets reads each category's memberships through the shared
[catalogue results](catalogue-results.md) RPC, using `auth.uid()` and RLS.
It initially loads 48 group occurrences and loads more near the end, rather than
fetching the whole saved collection before rendering.
The default sort is name A–Z; name, designer, vendor, group-buy launch and IC date are available
in both directions, with missing dates last. Sort choices remain in the URL
and follow the user between tabs. Pagination is not a snapshot: concurrent
catalogue or membership changes can affect results across requests.
A pending toggle displays its optimistic state; a failed write restores the
last loaded state and shows an error.

### Legacy saved sets

`private.legacy_user_keysets` holds saved sets imported from the legacy site
for email addresses that have no account yet. Addresses are stored trimmed
and lower-case. The table is outside the Data API and has no grants for
`anon`, `authenticated` or `service_role`; the
[legacy migration](legacy-migration.md) writes to it over a direct database
connection.

Saved sets are matched on email address alone, without requiring a confirmed
address, because they are not sensitive. They move to the account that owns
the address, and only someone who can receive mail there can sign in to it.

- Rows have their own `private.legacy_user_keyset_category`, which includes
  `bought`. Favourites and hidden sets go to `public.user_keysets`, and bought
  sets to a private [collection](#custom-collections) named “Bought”, with the
  `shopping_cart` icon. An account's oldest collection with that name is reused,
  even if it is shared. If it was renamed or deleted, another is created.
- Inserting a row for an address that already belongs to an account adds it
  to that account's saved sets and keeps it as claimed, so the
  import is a single insert into the holding table. Importing a saved set the
  account already has does nothing.
- When an Auth user is created with an address, or their address changes,
  triggers on `auth.users` add every unclaimed row held for it to their saved
  sets and mark the rows claimed. Addresses are compared case-insensitively.
- A row is delivered at most once. Inserting a row that is already held,
  claimed or not, delivers nothing, so the import uses `ON CONFLICT DO NOTHING`
  and a repeated import cannot restore a saved set its owner removed.
- The import locks the table, so an account created meanwhile waits for it and
  then claims its rows. It also adds unclaimed rows again when their address has
  an account, which delivers them.
- Rows are kept indefinitely. Renaming a keyset keeps its rows, and deleting
  one removes them.

## Deleting keysets

Editors and admins can delete a keyset from its details page, after a
confirmation. Deleting is for entries that shouldn't exist; a cancelled set
keeps its entry, with the cancelled status.

The `delete_keyset` RPC sets `keysets.deleted_at`, and `restore_keyset`, which
the snackbar's **Undo** calls, clears it. Any editor can restore a keyset for a
day, but the app only offers this in the snackbar, so dismissing it or reloading
the page gives up the chance to undo there. The RPCs are the only way for
signed-in users to delete a keyset: no policy allows deleting the row, and the
update policy rejects changes to `deleted_at`.

Both RPCs raise `P0002` when there is no keyset to change, which trying again
can't fix. If the keyset was already deleted, the app leaves the page and still
offers **Undo**. If it can't be restored, the app checks whether it is already
back before saying that it can no longer be restored.

Row-level security hides a deleted keyset from everyone, including editors. The
read policies of tables that refer to keysets or listings hide its rows too, so
counts, saved sets, and collections leave it out without filtering it
themselves. Nothing attached to it changes, so restoring brings everything back,
including other people's saved sets.

The `remove-deleted-keysets` job, run hourly by `pg_cron`, removes keysets that
were deleted over a day ago. Foreign keys remove everything attached to them.
Its runs are recorded in `cron.job_run_details`.

- A profile, manufacturer, material, or region that a deleted keyset uses can't
  be deleted until the job removes the keyset, even though its count is zero. The
  same applies to a deleted keyset's only designer.
- Deleting a vendor meanwhile removes its listings, so they don't return when the
  keyset is restored.
- The secret key and `SECURITY DEFINER` functions bypass the policies, so they
  must leave out deleted keysets themselves, as `shared_collection` does.
- Deleting a keyset leaves its images in storage.

The read policy of a new table that refers to `keysets` or `listings` must use
`private.deleted_keyset_ids()` or `private.deleted_listing_ids()`.
`keyset_deletion_test.sql` fails for public tables that reference `keysets`
until it covers them.

## Custom collections

`public.collections` stores named collections independently of the built-in
saved-set categories. `public.collection_keysets` records their keysets; a
collection can be empty, and a keyset can appear in multiple collections.
Deleting an account removes its collections and their items immediately, including
[deleted collections](#deleting-collections). Removing a keyset for good removes its
items, while renaming it preserves them.

Authenticated users can manage only their own collections and items. A
collection's nullable, unique `share_token` is unset by default, and neither
anonymous nor other authenticated users can read a collection directly, even
when it has a token.
The `create_collection` RPC creates a collection, with its first keyset if one is
given, in one transaction, so a failure leaves nothing behind. It inserts the
collection and its item in separate statements, because the item policy cannot
see a collection created in the same statement.

Each collection has a unique `short_id`, generated in the same way as a keyset's,
which identifies it in its owner's URLs (`/my-sets/collections/<short ID>`). It
gives nobody else access.

A collection's `icon` is one of the symbols in the `public.collection_icon` enum,
`collections_bookmark` by default. The symbol font only includes names known at
build time, which
[`known-symbols.ts`](../vite/known-symbols.ts) reads from the names given to
each icon in the collection form's copy. To offer another, add it to the enum
and that copy.

Owners manage collections at `/my-sets/collections`, and choose which contain a
keyset from its detail page. There, **Save to collection** looks
selected when any of them contains the keyset, and opens a list of the
collections, saving each choice as it is made; **New collection** closes the list
and opens the form in its place, and the new collection contains the keyset. A
collection is private unless its owner chooses otherwise. Apart from creation,
deletion, and restoring, the browser reads and writes the tables directly under RLS, through [`collections.ts`](../src/shared/lib/keysets/collections.ts).

A collection is shared at `/collections/<share token>`. Sharing stores a new
random token of 16 URL-safe characters (96 bits) and **Stop sharing** clears it, so an old link never
works again, even if the collection is shared later. Sharing a collection that is
already shared, such as from an outdated tab, keeps its current link. Anyone with the token can
read the collection through two RPCs, without signing in:

- `shared_collection(p_token)` returns only the collection's name, icon, keyset IDs,
  and its creator's current name, picture, and avatar colour. It runs as its owner, because visitors cannot read the tables, and
  returns nothing for an unknown token.
- `keyset_results(p_share_token)` uses it to return the collection's
  [results](catalogue-results.md#access-control).

Only owners who have chosen a display name can share: a trigger refuses a share
token otherwise, and the app offers **Edit profile** in a snackbar. The sign-in
provider's name and the email address are never shown. The creator's name and
picture are read each time, so later edits apply to collections already shared. If
the name is removed, including by an admin reset, the link still works but names
"a KeycapLendar user" without a picture. An uploaded picture's URL contains their
account ID. Before sharing, both the **New collection** form and the
confirmation for **Create share link** warn the owner and preview what visitors
will see. Neither RPC exposes the owner's other collections or saved sets. Shared pages are not indexed or
[cached by the CDN](server-responses.md#document-caching).

### Deleting collections

Owners can delete a collection after a confirmation, and undo it from a snackbar.
This works like [deleting a keyset](#deleting-keysets): the `delete_collection` RPC
sets `collections.deleted_at`, and `restore_collection` clears it within a day. Only
the owner can call either for a collection, and no policy lets them remove the row
or change `deleted_at` directly. Both raise `P0002` when there is no collection to
change.

Row-level security hides a deleted collection from its owner. The policies of
`collection_keysets` look collections up as the caller, so its items are hidden and
can't be changed either. Its share link stops working, and the same link works again
once it is restored.

The hourly `remove-deleted-collections` job removes collections deleted over a day
ago, with their items. The secret key and `SECURITY DEFINER` functions bypass the
policies, so they must leave out deleted collections themselves, as
`shared_collection` and the import of [bought sets](#legacy-saved-sets) do.

## Initial admin

The first admin must be assigned through a trusted SQL connection after their
Auth account exists. Use the user's Auth UUID from the Supabase dashboard:

```sql
INSERT INTO private.user_roles (user_id, role)
VALUES ('<auth-user-uuid>', 'admin');
```

Once bootstrapped, admins can grant and revoke admin access from the users
page through `public.admin_set_user_admin`. The RPC checks the caller's
current role and serialises changes against last-admin removal; the last admin
row cannot be deleted or changed to another role. The RPC locks the caller,
target and existing role assigner Auth users in ID order, then the target
admin role, before taking the last-admin advisory lock. If the role or its
assigner changes while it acquires locks, it releases the attempt's locks and
retries. This matches account deletion's lock order for role ownership and the
`assigned_by` reference. It rechecks the caller's role after waiting.
Revoking admin access does not remove separately assigned editor access or
designer links. The users page keeps the admin toggle visible but disabled for
the current user.
Admins grant and revoke editor access through `public.grant_editor` and
`public.revoke_editor`. The editor toggle is visible but disabled for admins;
it shows their separately assigned editor role, not the editor permissions
inherent in their admin role. Only admins can nominate or remove designers through
`public.link_designer_user` and `public.unlink_designer_user`.

## Supabase SDK

Use `createSupabaseServerFn` for server functions that need a request-scoped
Supabase client. `createSupabaseAdminServerFn` supplies the server-only admin
client when privileged access is necessary. Their underlying `withSupabase`
and `withSupabaseAdmin` middleware remain available for server routes.

The authorization and mutation RPCs live in the already exposed `public`
schema so the local Data API can start before migrations have created
application objects. These RPCs are `SECURITY DEFINER` functions with a fixed
empty `search_path`, explicit authentication or role checks, and execution
revoked from `PUBLIC`, `anon`,
and `service_role`; only `authenticated` receives execution grants. Do not
broaden those grants.

Read roles and grant editor access with the typed Supabase client:

```ts
const { data: roles, error: rolesError } = await supabase.rpc("current_roles");

if (rolesError) throw rolesError;

const { data: designerRows, error: designerError } = await supabase.rpc(
  "current_designer_username",
);

if (designerError) throw designerError;

const designerUsername = designerRows[0]?.designer_username;

const { error: grantError } = await supabase.rpc("grant_editor", {
  target_user_id: userId,
});

if (grantError) throw grantError;
```

Admins link or unlink designer records to Auth users with the corresponding
RPCs:

```ts
const { error } = await supabase.rpc("link_designer_user", {
  p_designer_username: "example-designer",
  p_auth_user_id: userId,
});

if (error) throw error;

const { error: unlinkError } = await supabase.rpc("unlink_designer_user", {
  p_designer_username: "example-designer",
});

if (unlinkError) throw unlinkError;
```

A designer creates a keyset and its initial designer relationship atomically:

```ts
const { data, error } = await supabase.rpc("create_keyset", {
  p_id: "example-keyset",
  p_profile: "Example Profile",
  p_colorway: "Example colorway",
  p_ic_date: "2026-01-01",
  p_thumbnail: "https://example.com/thumbnail.png",
  p_square_thumbnail: "https://example.com/square-thumbnail.png",
  p_details: "Keyset details",
});

if (error) throw error;
```

Pass `p_seed_color` to save a [palette seed](image-palettes.md#store-the-seed-on-the-keyset)
alongside the thumbnail in the same operation. Omit it if there is no seed.

The returned username can help the UI decide which keysets should show
designer controls by comparing it to the keyset's public `designs` relations.
This is only a display hint: RLS remains authoritative for every mutation.

For regular reads and editor-managed table mutations, continue using the public
schema through the Supabase SDK. Never put a Supabase secret key in browser
code; server-side secret-key access bypasses these client RLS policies.

## Keyset search

The public `search_keysets` RPC returns a chainable Supabase query. It matches
case-insensitive literal substrings in IDs,
profile, colourway, manufacturer, designer names and colour codes. A combined
name can match portions of the profile followed by portions of the colourway.
Search deliberately leaves out vendors and listing regions, and doesn't combine
other fields, such as a profile with a designer. Explore's
[filters](catalogue-results.md) cover those.
Blank searches, and those over 100 characters, return no rows.

Results rank exact names first, then name prefixes, name substrings, and other
literal matches. Next come profiles, colourways and full names within one
Levenshtein edit of the query. For queries of at least four characters, trigram
similarity also finds misspelled colourways, single-word profiles and
profile-plus-colourway names; these matches follow one-edit matches and are
ordered by similarity. Queries containing punctuation other than hyphens or a
UUID are matched literally only. Levenshtein matching is limited to names of
at most 255 characters; longer names still support literal and trigram
matching. Ties are ordered by full name and ID. Ranking happens before a
caller's limit. The RPC runs as the caller, respecting catalogue grants and RLS.
The search page can instead order matches by name, designer, vendor, group-buy
launch date, or IC date. Its catalogue query applies sorting and grouping
before pagination; see [Sorting controls](sorting.md#independent-grouping).

```ts
const { data, error } = await supabase.rpc("search_keysets", { p_query: query }).limit(10);
if (error) throw error;
```

## Verification

The pgTAP tests in [`supabase/tests/`](../supabase/tests/) cover public reads,
role discovery and changes, the caller-scoped designer identity RPC, designer
ownership, the keyset creation RPC, role escalation boundaries, settings
ownership, profile updates, and account deletion, including last-admin protection and cascades. Run them with the local Supabase stack:

```bash
vpr supabase:current test db
```
