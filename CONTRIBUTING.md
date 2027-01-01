# Contributing

## Setup

This repository uses pnpm and Vite+.

```bash
pnpm install
pnpm dev
```

The development server runs on port 3001.

## Local Supabase

The Supabase CLI is pinned as a project dev dependency. Start Docker, then run
the local Supabase stack:

```bash
vpr supabase:current start
vpr supabase:current status
```

The first start downloads the local service images. The tracked `.env` contains
shared, non-secret defaults. Put the local API URL and publishable key shown by
`supabase status` in the ignored `.env.local`; Vite loads it as a local override
of `.env`. These values are for local development and are separate from the
environment variables configured for hosted deployments. Open the local
Supabase Studio at <http://127.0.0.1:54323>.

The CLI's managed stacks, enabled in `supabase/config.jsonc`, tie a stack to
the Git branch it was started on, so on another branch `supabase start` would
create a second, empty stack on the same ports. `vpr supabase:current` runs any
CLI command against the development stack on any branch, so one stack serves
every branch; the other project scripts, such as `supabase:gen-types` and the
production data pull, find it the same way.

`vpr` prints the command it runs before the output. To save or pipe the output,
run `vpx ./scripts/supabase.ts` with the same arguments instead.

Stop the local services when you're done:

```bash
vpr supabase:current stop
```

Schema changes should be tracked as migrations. Create migration files with
`vpx supabase migration new <name>`, then verify the local database with
`vpr supabase:current db reset`. Reset recreates the local database from its
migrations and seed files. The repository migrations create the catalog schema
and its row-level authorization rules. Run database policy tests with
`vpr supabase:current test db`; both reset and tests require the local Supabase
containers. After a schema change, run `vpr supabase:gen-types` to update
`types/supabase.gen.ts`. If applying these migrations to a hosted project that already has
the catalog schema, establish its migration baseline separately before
applying them; linking or pulling a hosted project can record migration
metadata remotely. See [data authorization](docs/data-authorization.md) for
the roles, SDK RPCs, and first-admin bootstrap.
See [catalogue seed](docs/catalogue-seed.md) for the repeatable sample import;
the separate local test-admin seed must never be applied to a hosted database.

To grant admin access to your own local Auth account, sign in through the local
app and run:

```bash
vpr supabase:promote-local-admin --email <local-auth-email>
```

The command connects only to the loopback database reported by the local
Supabase CLI and is safe to repeat. It fails if the account does not exist in
local Auth. A database reset removes local Auth accounts, so sign in locally
and run the command again after resetting.

The Supabase secret key is only needed for server-side privileged operations.
Keep it in the server runtime environment, never put it in tracked `.env` or
expose it with a `VITE_` prefix, and never commit it.

## Legacy Firebase access

The Firebase Admin SDK is a development dependency for local migration tooling.
Import `legacyFirebase` from `scripts/legacy-firebase.ts` when accessing the
legacy project; it is not part of the application runtime. The SDK uses
[Application Default Credentials](https://cloud.google.com/docs/authentication/set-up-adc-local-dev-environment).
For local development, sign in with `gcloud auth application-default login` or
use service account impersonation as described in the Google Cloud guide.

Use an identity with only the permissions needed for the migration, preferably
read-only access to the legacy data. Admin SDK access bypasses Firestore
security rules and is governed by IAM. Keep credentials and exported user data
out of the repository and never expose them to the browser. The legacy API key
and secret do not authenticate the Admin SDK.

## Validation

Run the tests relevant to your change and the project checks before handing off
changes. CI runs the full test suite, so you don't need to run it locally:

```bash
vp test <file>
vp check
```

For compile-time contracts, run `vp test --project=typecheck`. See
[type testing](docs/type-testing.md) for the test conventions.

Start local Supabase, free port 3002, and install Chromium once
before running Playwright end-to-end tests:

```bash
pnpm exec playwright install chromium
pnpm test:e2e <file>
```

See [end-to-end testing](docs/e2e-testing.md) for the Playwright setup.

Run Storybook and build the application when validating the relevant surface:

```bash
pnpm storybook
pnpm build
```

## Theme generation

After changing the default seeds in `scripts/generate-palette.ts`, regenerate the CSS
palette:

```bash
vp run generate-palette
```

Read [AGENTS.md](AGENTS.md) for repository-specific agent instructions.
