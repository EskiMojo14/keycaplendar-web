# Database migrations

Migrations in `supabase/migrations` reach production through the
`Apply database migrations` workflow (`.github/workflows/migrate.yml`). It runs
when a push to `main` changes a migration, and can also be started by hand.
It lists pending migrations with a dry run, then applies them with
`supabase db push`. Runs are queued rather than cancelled, so a migration is
never interrupted part-way.

The workflow uses the `production` GitHub environment, which must provide:

- `SUPABASE_PROJECT_REF` (variable): the production project's ref, as in its
  `<ref>.supabase.co` URL.
- `SUPABASE_ACCESS_TOKEN` (secret): a Supabase access token with access to that
  project. The CLI creates a temporary login role with it, so no database
  password is needed.

## Ordering with deploys

Netlify deploys `main` independently of this workflow. Migrations usually finish
before the build does, but nothing guarantees it. Keep each migration compatible
with the code already in production: add columns, functions and policies before
the code that uses them, and remove them only once no deployed code needs them.

## Applying migrations by hand

To check or apply production migrations from a logged-in Supabase CLI, pass the
project ref explicitly rather than relying on a local link:

```bash
pnpm exec supabase migration list --remote=<project-ref>
pnpm exec supabase db push --remote=<project-ref> --dry-run
pnpm exec supabase db push --remote=<project-ref>
```
