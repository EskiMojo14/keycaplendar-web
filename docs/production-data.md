# Production data locally

`scripts/pull-prod-data.ts` replaces the local Supabase database with a copy of
the production data:

```sh
vp run supabase:pull-prod-data
```

It asks for the production session pooler URL without echoing it, unless
`DATABASE_URL` is set.

It resets local Supabase to the last migration production has applied, without
seeds, then loads a data-only dump of production in one transaction. The dump
leaves out Supabase's vector bucket tables, which the local `postgres` role
cannot write and the project does not use. After that it applies the newer
local migrations and adds the [local test admin](e2e-testing.md#setup-and-run),
so the E2E suite still runs.
It stops before changing anything if production has applied a migration that
the checkout lacks, and asks for confirmation unless given `--yes`.

Everything in the local database is lost, including the sample catalogue. Run
`supabase db reset` to return to the seeded sample.

The dump includes `auth`, so the local copy holds real email addresses. Sign in
with your own account: local Supabase delivers its email to Mailpit, and your
production roles come with it. The dump stays in a temporary directory that
the script removes. Do not copy production data anywhere else.

Keyset images are stored as production URLs, so they show without copying
storage. Other files, such as avatars, are addressed relative to the Supabase
URL. `--storage` copies every stored file too, which also asks for
production's `SUPABASE_URL` and `SUPABASE_SECRET_KEY` unless they are set.
