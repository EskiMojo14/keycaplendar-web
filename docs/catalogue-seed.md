# Catalogue seed

`supabase/catalogue-seed.sql` imports the sample catalogue. It contains 109
sampled keysets and their designers, vendor listings, prices, and colour
assignments, with the GMK ABS, Signature Plastics ABS, and sample Pantone codes
they use; it is not the complete legacy catalogue. Apart from palette colours,
which need one, the GMK ABS and Signature Plastics ABS codes have no hex values,
which come from the [colour hex lookup](legacy-migration.md#colour-hex-values).
Supabase runs it when the development stack starts and on local resets; the
[E2E stack](e2e-testing.md#setup-and-run) starts without it.

The sample is drawn from `keysets.json.local`, enough to exercise Archive's
infinite scrolling across three 48-set pages. Reapplying it adds missing
keysets without replacing existing catalogue edits.
All source vendor listings for these sets are included: 431 listings across
108 vendors, retaining URLs, individual regions and vendor-specific end dates.
Listings without an end-date override use the set's group-buy end date.
Sets with no source listings remain unlisted. Reapplying the seed does not
alter listings on existing keysets.
Thumbnail seed colours use the shared 128px browser extractor. Three sampled
images have no qualifying colour and retain `null`, inheriting the default theme.

The catalogue seed is a single transaction. It inserts missing reference data
and keysets, and adds details and relationships only to keysets inserted in
that run. It does not update existing profiles, keysets, or their relationships,
or restore removed relationships on existing keysets. A deleted keyset may be
created again with its seeded relationships. Existing reference records are
reused without replacing their values. Rerunning the seed does not duplicate
the sample's listings or prices.

Before using it on a hosted database, back up the database, apply the current
schema migrations, and test the import on a disposable copy. Review the
sample and its external links before publishing:

```sh
psql "$DATABASE_URL" -X -v ON_ERROR_STOP=1 -f supabase/catalogue-seed.sql
```

Provide `DATABASE_URL` securely and verify the target independently before
running the command. Do not use a reset command against a hosted database.
Unexpected unique or foreign-key conflicts, incompatible reference values, or
an out-of-date schema can cause the import to fail. The transaction rolls back
its row changes on failure; PostgreSQL sequences may still advance. The seed
is not a synchronisation or legacy migration tool.

To check the import contract, run the following only against a freshly migrated
**disposable** database without catalogue data. The test deliberately edits and
deletes catalogue data and commits the seed multiple times:

```sh
psql "$DISPOSABLE_DATABASE_URL" -X -v ON_ERROR_STOP=1 -f supabase/seed-tests/catalogue-seed.sql
```
