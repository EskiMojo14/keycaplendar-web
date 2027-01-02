# Legacy migration

[`scripts/legacy-migration`](../scripts/legacy-migration/) imports keysets and
saved sets from the legacy Firebase project. Until cutover, the legacy site
remains authoritative and is still edited, so the import is designed to be run
repeatedly: each run makes the imported data match the legacy data again.

## Running the import

The script reads Firestore and Firebase Auth with Google Application Default
Credentials. With personal credentials, Firebase Auth also needs a quota
project, which can be set for a single run:

```sh
GOOGLE_CLOUD_QUOTA_PROJECT=keycaplendar vpx ./scripts/legacy-migration/index.ts --report report.json
```

Without `--apply`, the script reports what would change and writes nothing.
Review the summary and the JSON report, then rerun with `--apply`. It targets
local Supabase by default. For a hosted project, pass `--remote`; it reads
`SUPABASE_URL`, `SUPABASE_SECRET_KEY` and `DATABASE_URL` from the environment,
or asks for them at a terminal, hiding the key and connection string. Apply
the current migrations first.

A run refuses to delete more keysets than `--max-deletions` (25 by default),
which protects against importing an incomplete read of the legacy data.

### Colour hex values

No GMK, Signature Plastics, Pantone or RAL codes are seeded; the import adds
the codes notes use, without hex values. To fill their hex values, build a
local lookup and pass it to the import. It combines third-party GMK ABS,
Signature Plastics ABS, Pantone, RAL Classic and RAL Design charts with
[`manufacturer-colours.json`](../scripts/colour-hex/manufacturer-colours.json):

```sh
vpx ./scripts/colour-hex/build-lookup.ts
vpx ./scripts/legacy-migration/index.ts --colour-hex colour-hex.json.local
```

`manufacturer-colours.json` is a committed, hand-compiled list of GMK and
Signature Plastics colours, including every PBT colour. Its value is used when a
chart has the same code. Signature Plastics values come from the colour charts on
its [ABS](https://spkeyboards.com/collections/abs-colors) and
[PBT](https://spkeyboards.com/collections/pbt-colors) pages where they list the
code. The GMK PBT values were sampled from zFrontier's palette, so they are less
precise. The import also uses the list to recognise Signature Plastics' PBT codes.

The built lookup also holds approximations downloaded from charts that do not
grant reuse, so it is gitignored and must not be committed or published. Only
the hex values of codes in the catalogue reach the database.

For runs without the file, such as the production workflow, `--upload` also
stores the lookup in the target's private `colour-hex` bucket, which has no
storage policies, so only the service role can read it. Pass `--remote` to
upload to a hosted project, which reads or asks for `SUPABASE_URL`,
`SUPABASE_SECRET_KEY` and `DATABASE_URL`:

```sh
vpx ./scripts/colour-hex/build-lookup.ts --upload --remote
```

The stored lookup is matched by exact colour system name and is not updated by
deployments. Build and upload it again after deploying a change to the colour
systems' names or to `manufacturer-colours.json`, and before the next import.
Until then, codes in a system it does not name get no hex, and the import raises
review issues for ones the catalogue lacks.

The import's `--stored-colour-hex` reads that copy, and the workflow passes it;
without a stored lookup, the import carries on and leaves new codes without a
hex. A missing bucket, which means the migrations have not been applied, stops
it. The import, and `vpx ./scripts/colour-hex/fill.ts` on its own, fill only
colours without a hex, so values set by editors are kept. `fill.ts` reports
without `--apply`, reads the stored lookup with `--stored`, and takes
`--remote` for a hosted project.

The colour dialog on the Colours data page also reads the stored lookup. When
an editor enters a code in a system the lookup covers and the hex field is
empty, leaving the code field, or choosing the system once a code is entered,
fills the hex and says it is an approximation. Submitting the dialog waits for
that lookup, starting it if the code field has not been left. It replaces only
a hex it filled itself, never one the editor entered or the colour already had,
and clears a hex it filled once the system or code changes. Codes are put in
their [standard form](data-authorization.md#colour-codes) and then match
ignoring case and spacing, so `PMS 100c` finds Pantone `100 C`. The
`lookUpColourHexFn` server function returns one code's hex to editors and
admins, so the lookup itself never reaches the browser; each server instance
keeps the downloaded lookup for ten minutes, and re-reads a missing one on every
request.

### Running against production

The **Import legacy data** workflow runs the import against production from
GitHub Actions. Start it from the Actions tab; it is a dry run unless **Write
the changes** is ticked. Before an import that writes, it dumps the database
schema and data, because the Supabase plan has no backups, encrypts the dump
with `BACKUP_PASSPHRASE`, and uploads it as a workflow artifact kept for 30
days. The repository is public, so the dump is never uploaded unencrypted.
Every run uploads the JSON report, which leaves out email addresses.

Generate the passphrase with a password manager, or with
`openssl rand -base64 32` and then save it in one. Set it with
`gh secret set BACKUP_PASSPHRASE --env production`, which prompts for the value
so it stays out of shell history.

It uses these settings on the `production` environment, alongside the
repository's `SUPABASE_SECRET_KEY` secret and the existing
`SUPABASE_PROJECT_REF` variable:

| Name                             | Kind     | Value                                                                                                               |
| -------------------------------- | -------- | ------------------------------------------------------------------------------------------------------------------- |
| `DATABASE_URL`                   | Secret   | The project's session pooler connection string, on port 5432. Direct connections need IPv6, which runners lack.     |
| `BACKUP_PASSPHRASE`              | Secret   | A long random passphrase for the backups, also kept in a password manager; without it a backup cannot be decrypted. |
| `GCP_WORKLOAD_IDENTITY_PROVIDER` | Variable | The full resource name of the Workload Identity provider below.                                                     |
| `GCP_SERVICE_ACCOUNT`            | Variable | The email of the service account below.                                                                             |

The workflow reads Firebase through Workload Identity Federation, so no Google
key is stored in GitHub. Set it up once in the `keycaplendar` Google Cloud
project, allowing only this repository's `production` environment:

```sh
gcloud services enable iamcredentials.googleapis.com sts.googleapis.com --project=keycaplendar
gcloud iam service-accounts create legacy-migration --project=keycaplendar
for role in roles/datastore.viewer roles/firebaseauth.viewer; do
  gcloud projects add-iam-policy-binding keycaplendar --role="$role" \
    --member=serviceAccount:legacy-migration@keycaplendar.iam.gserviceaccount.com
done
gcloud iam workload-identity-pools create github --location=global --project=keycaplendar
gcloud iam workload-identity-pools providers create-oidc keycaplendar-web \
  --location=global --workload-identity-pool=github --project=keycaplendar \
  --issuer-uri=https://token.actions.githubusercontent.com \
  --attribute-mapping=google.subject=assertion.sub \
  --attribute-condition="assertion.sub == 'repo:EskiMojo14@18308300/keycaplendar-web@1474957315:environment:production'"
gcloud iam service-accounts add-iam-policy-binding \
  legacy-migration@keycaplendar.iam.gserviceaccount.com --project=keycaplendar \
  --role=roles/iam.workloadIdentityUser \
  --member="principal://iam.googleapis.com/projects/422111576432/locations/global/workloadIdentityPools/github/subject/repo:EskiMojo14@18308300/keycaplendar-web@1474957315:environment:production"
```

The repository uses GitHub's immutable OIDC subjects, which include the owner
and repository IDs (`18308300` and `1474957315`), so the subject survives a
rename. Check the prefix with
`gh api repos/EskiMojo14/keycaplendar-web/actions/oidc/customization/sub`.
`422111576432` is the `keycaplendar` project's number, which identifies the
project and is not secret. The provider's resource name, the value of
`GCP_WORKLOAD_IDENTITY_PROVIDER`, is
`projects/422111576432/locations/global/workloadIdentityPools/github/providers/keycaplendar-web`,
and `GCP_SERVICE_ACCOUNT` is
`legacy-migration@keycaplendar.iam.gserviceaccount.com`.

To restore a backup, download and decrypt it with the run's ID, which is in
the run's URL. gpg asks for the passphrase:

```sh
vpx ./scripts/decrypt-backup.ts --run 1234567890
```

`--file` decrypts an artifact downloaded already, and `--output` chooses the
directory, which must not exist yet. The result is `backup/schema.sql` and
`backup/data.sql`. Restore them into a new
project as Supabase's
[backup restore guide](https://supabase.com/docs/guides/platform/migrating-within-supabase/backup-restore)
describes, or restore the data of individual tables from `data.sql`.

## What a run changes

Keysets keep their legacy IDs, and their legacy aliases become short IDs.
`private.legacy_keysets` records which keysets were imported, and an imported
keyset's ID cannot be changed. Each run:

- Adds missing profiles, designers and vendors. Names are matched to existing
  records ignoring case, spacing and punctuation; otherwise the most common
  legacy spelling is used. Also adds colour codes that notes use but the
  catalogue lacks, without hex values, which the colour hex lookup fills.
- Matches listing regions to the [known regions](data-authorization.md#listing-regions)
  in the same way, along with the misspellings the regions migration corrects,
  such as `Turkey` for `Türkiye`. It never adds one, since a new name may be a misspelling. A
  region that matches none is left out of its listing, reported, and raises a
  review issue. Add it at `/manage/data/regions` or correct the legacy listing,
  and the next run imports it. Renaming a region to something the legacy
  spelling does not match therefore removes it from imported listings on the
  next run, so correct the legacy listings too.
- Creates or updates each keyset whose legacy data differs from the database,
  writing the keyset, its designers and its listings in one transaction.
  Listings are matched by vendor, and a vendor's listings by URL and regions,
  then in order, so listing IDs, prices and listing review issues survive. A
  stored listing of a regional vendor matches as one of its base vendor, so it
  moves to the base vendor in place. Only legacy-owned columns are written, including the sculpt
  and the ship dates and ETAs of keysets and listings, which come from the
  notes. Colours and kit prices read from notes are added but never removed;
  a price whose amount changes is updated. A material named by the profile or
  colourway is set; otherwise the material is left as it is, as are the
  manufacturer and supplemental images. Changes made on this
  site to legacy-owned columns are overwritten.
- Writes the legacy sales graph to one row of `sales_images`, recorded in
  `private.legacy_keysets.sales_image_id`. Later runs update or remove only that
  row, and leave sales images added by editors alone. Without a recorded row, the
  import uses one that has the legacy URL or its stored copy, or a keyset's only
  sales image the first time it is imported, as seeded keysets have no record.
  Otherwise it adds a row, so an imported image that an editor deletes returns on
  the next run that has it in the legacy data.
- Copies each new or changed thumbnail, square thumbnail and sales graph to the
  `keyset-images` bucket's `thumbnails/`, `square-thumbnails/` and
  `sales-graphs/` folders, extracting thumbnails' seed colours as the keyset
  form does. The legacy site kept only 480 × 270 thumbnails under `thumbs/` and
  320 × 320 ones under `image-list/`, deleting the originals, so these are the
  only copies; most sales graphs are on third-party image hosts. Each copy is named
  with a name-based (version 5) UUID of its legacy URL; the form names uploads
  with random version 4 UUIDs. An image that is already its legacy URL's copy
  in the right folder needs no new copy, unless it predates the import encoding
  images for the web: a thumbnail of either shape that is not WebP, or a sales graph without the
  separate name that encoded ones have. The import copies those again, keeping
  thumbnails' seed colours, and keeps the old copy if that fails. It reuses or
  encodes a sales graph's stored copy when a keyset has one, and only downloads
  the legacy URL otherwise, since image hosts can replace a deleted image with a
  placeholder.
  A copy that no keyset uses as a
  thumbnail, square thumbnail, sales graph or supplemental image any more is removed, including
  copies made at the bucket root before the folders existed. Failed copies
  are retried once; a keyset whose copy still fails keeps the legacy URL, or
  uses its 16:9 thumbnail in place of a square one, until a later run copies it.
- Deletes profiles that keysets move away from and none use after the run,
  such as `MT3 ABS` once its keysets move to `MT3`. A profile left empty only
  because its keysets were deleted keeps its settings, and a profile no keyset
  used before the run is kept.
- Deletes regional vendors, such as `zFrontier (CN)`, once their listings move
  to the base vendor and no listing uses them.
- Deletes imported keysets that no longer exist in the legacy data. A keyset
  whose legacy record still exists but is rejected, including one that fails
  validation, is kept. A keyset deleted in the app stays hidden, but returns
  on the first run after it is
  [removed for good](data-authorization.md#deleting-keysets) while its legacy
  record exists, so delete it on the legacy site too.
- Raises and deletes [review issues](#rejected-records-and-review-issues) and
  replaces the [held legacy saved sets](data-authorization.md#legacy-saved-sets).

Saved sets whose keyset is not imported are dropped. Saved sets for an address
that already has an account are added to it once, so a later run does not add
back a saved set its owner removed; a run never removes saved sets from an
account. Bought sets go to the account's oldest “Bought” collection, even if it
is shared, or to a new private one.

## Mapping

- The Firestore document's creation and update times become `created_at` and
  `updated_at`, so they give when a set was added to and last edited on the
  legacy site rather than when it was imported. The update time also counts
  bulk edits. Each run replaces the update times of sets edited on this site.
  The legacy changelog is not imported.
- A colourway ending in `CANCELED` or `CANCELLED`, with or without a dash,
  becomes the `canceled` status override. Otherwise the override is cleared.
- A colourway ending in an R-number, such as `Burgundy r2`, becomes revision
  `r2`. A leading R-number, such as `R4 Accent Kits`, usually names a row and
  is kept.
- `SA-R3` becomes SA with the sculpt `3-3-3-3-3-3`, and `SA-P` becomes SA
  in PBT.
- A profile ending in a catalogue material, such as `MT3 ABS` or
  `WS Aluminium`, becomes the profile without it, and the material becomes the
  keyset's, overriding the profile's default. `Aluminum` is read as
  Aluminium. So does a material at the start
  or end of a colourway, such as `PBT Glow` or `Hangul PBT`. Materials match
  whole words, ignoring case, so `ePBT` is not split. A colourway naming a
  different material from its profile is kept as it is.
- Group-buy launches are read as days, months (`2026-07`, or a day with the
  legacy month flag) or quarters (`Q3 2026`).
- Vendor regions are split on commas, and repeated spaces are collapsed. A vendor end date becomes the listing's
  end date; listings without one have none.
- The legacy site allowed one listing per vendor, so a vendor's other regions
  were listed under names such as `zFrontier (CN)`. A name ending in a
  two-letter code in brackets becomes a listing of the base vendor, such as
  `zFrontier`, when that vendor is also used or already exists, so a keyset can
  have several listings from one vendor. Two listings of one vendor with the
  same regions and URL become one, keeping the base vendor's listing. Regions
  that are not known still count, so listings naming different ones stay separate.
- Notes are imported without the facts read from them, following
  `scripts/legacy-migration/notes/`, and converted to Markdown, which the
  site renders notes as. Line breaks are kept, lines starting with `•` become
  a list, and Markdown syntax in the text is escaped. A note left empty becomes
  `null`.

### Facts read from notes

Each line of a note is read separately; lines that are not understood stay in
the note. A note names a listing by any legacy vendor name it came from, so
`zFrontier (CN)` names the listing that came from it.

- `Shipped <date>` sets the keyset's ship date and `ETA <date>` its ETA. Dates
  are read as days (`12 April 2021`, `April 12, 2021`, `2021-04-12`), months
  (`April 2021`), quarters (`Q4 2025`) or years, at that precision. Vague dates
  such as `mid 2021` are not read. Text after a full stop or semicolon stays in
  the note.
- `Shipped <date> - <vendor>` and `<vendor> shipped <date>` set the date on the
  listing for that vendor, and `ETA <date> - <vendor>` its ETA. Several vendors
  can be joined with `&`, `and` or commas. The date stays in the note unless
  every vendor matches exactly one of the keyset's listings.
- A ship date supersedes an ETA for the same keyset or listing, and the ETA
  stays in the note. Several different dates of one kind for one target all
  stay in the note.
- A price list, a heading such as `NovelKeys' GB pricing (USD):` followed by
  one `Kit $129` line per kit, becomes kit prices. The currency comes only
  from the heading's three-letter code, and each line's symbol must suit it.
  A vendor named in the heading attaches the prices to that vendor's listing.
  The list stays in the note, with a review issue, unless the heading gives a
  currency, any vendor matches exactly one listing, and every line is a single
  price; tiers, minimum orders, ranges, cancelled kits and second currencies
  all leave it for review. Any other price, such as a one-line
  `GB price $180 USD`, also stays in the note for review. One issue per keyset
  lists every price left in its note.
- `Sculpt: <rows>` sets the keyset's sculpt, as does a line that is only
  `Uniform R3`, optionally after Signature Plastics' name, such as
  `Signature Plastics uniform R3`, which sets `3-3-3-3-3-3`; the name stays in
  the note. A sculpt from the
  note replaces one from the profile. Different sculpts in one note all
  stay in the note.
- `<system> colors: <codes>` assigns colours in that system: `GMK`, `SP`,
  `SA` or `Signature Plastics`, `Pantone`, and `RAL`, whose four-digit codes are RAL
  Classic and `000 90 00` codes RAL Design. GMK codes of three or four
  characters starting with `X`, such as `XW1`, are GMK PBT and the rest GMK ABS.
  Signature Plastics codes are PBT when `manufacturer-colours.json` lists them
  as PBT, and otherwise ABS. Codes are
  stored in their system's [standard form](data-authorization.md#colour-codes),
  so `PQ-533c` becomes Pantone `533 C`.
- A plain `Colors:` list names the system before its codes, such as
  `Colors: GMK L9, RAL 8019` or `Colors: GMK's CR & WS1; Pantones 389C & 2592C`.
  A system carries on to the codes after it until another system is named.
  Codes before any system belong to the system of the profile's default
  manufacturer, GMK or Signature Plastics. A Signature Plastics PBT keyset's
  list is read only when each of those codes is a known PBT code, and one in
  a material other than ABS or PBT is not read. SA, DSA, DCS and DSS default to
  Signature Plastics.
- Other colour lines mix codes with descriptions, such as
  `Alphas U9(N7), Mods N9(N7)` or `RAL 9016 Traffic White`. These are lines
  mentioning `color` or `colors`, such as `Stock colors:`, lines giving Pantone
  or RAL codes without a label, and lines under a heading such as `RAL Colors:`,
  up to the first without a code or other colour. A colour line can also follow a date, as in
  `Shipped June 2025; Colors YCU, GVB`. The import assigns the codes and leaves
  the line in the note, since its descriptions say where each colour is used.
  - Only capitalised GMK and Signature Plastics codes, and RAL codes, that the
    catalogue or the colour hex lookup lists are assigned, as other words could
    look like codes. Run the import with the lookup, or it reads few of them.
    Pantone codes are assigned whether or not they are listed.
  - Anything else that looks like a colour, such as `custom`, `metallic`,
    `#8e71a2` or a Pantone number without its suffix, raises a review issue
    that names it.
  - When items under a heading are labelled with set names, such as
    `Handarbeit+ R2 = WS1 on P3`, only those naming the keyset's colourway are
    read.
  - A line that only relates the set to colours, with wording such as
    `matching`, `similar to`, `close to`, `original`, `between` or `or`, or that
    says it does not use one, with `not`, `without` or `instead`, assigns none
    of them and raises a review issue.
- A line that starts with `Colors`, or a system and `colors`, but gives no code
  that can be read also raises a review issue. One issue per keyset lists every
  colour line needing review.

## Rejected records and review issues

Records that cannot be imported, such as a keyset without a readable IC date,
a designer or an alias, are listed in the report and not written. Keysets that fail to
write are listed as failed. Neither has a review issue, since an issue needs
an imported subject.

Each run makes the import's review issues, those whose reason starts with
`legacy_`, match the legacy data. It gives an existing issue with the same
subject and reason the new details, and raises again an issue that was
resolved, since resolving deletes it. Review issues therefore wait until the
last run, then editors work through them on the
[review page](data-authorization.md). It deletes the import's issues that a keyset, designer, or vendor no
longer has, such as an unavailable image once it is copied, since their cause
is fixed. A keyset that is rejected or fails to write keeps its issues, since
the run could not check them. Issues with other reasons are left alone. Issues
with the same subject and reason are combined into one that gives every
detail. It raises these review issues:

| Reason                                | Subject            | Raised when                                                    |
| ------------------------------------- | ------------------ | -------------------------------------------------------------- |
| `legacy_name_variants`                | Designer or vendor | Legacy records spell the name in more than one way.            |
| `legacy_revision_in_colorway`         | Keyset             | The colourway may mention a revision elsewhere in the name.    |
| `legacy_material_conflict`            | Keyset             | The profile and colourway name different materials.            |
| `legacy_cancellation_unclear`         | Keyset             | The colourway mentions a cancellation that is not a suffix.    |
| `legacy_invalid_date`                 | Keyset             | A launch or end date could not be read and was left empty.     |
| `legacy_dates_out_of_order`           | Keyset             | The group buy ends before it launches; the end was left empty. |
| `legacy_short_id_conflict`            | Keyset             | Another keyset already uses the legacy alias.                  |
| `legacy_thumbnail_unavailable`        | Keyset             | The thumbnail could not be copied to storage.                  |
| `legacy_square_thumbnail_unavailable` | Keyset             | The square thumbnail could not be copied to storage.           |
| `legacy_sales_graph_unavailable`      | Keyset             | The sales graph could not be copied to storage.                |
| `legacy_note_vendor_unmatched`        | Keyset             | A dated note line names a vendor without exactly one listing.  |
| `legacy_note_conflicting_dates`       | Keyset             | The note gives several ship dates or ETAs for one target.      |
| `legacy_note_new_colours`             | Keyset             | The import added note colour codes that no colour chart lists. |
| `legacy_note_colours_unread`          | Keyset             | A colour line was not read, or only partly.                    |
| `legacy_note_prices_unread`           | Keyset             | A price list in the note was left for review.                  |
| `legacy_listing_regions_shared`       | Keyset             | Listings of one vendor share a region, or both have none.      |
| `legacy_unknown_region`               | Keyset             | A listing names a region that is not known, which is left out. |

Profiles cannot have review issues, so profile spelling variants appear only in
the report.
