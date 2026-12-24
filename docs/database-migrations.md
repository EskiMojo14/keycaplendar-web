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

Merging to `main` starts this workflow and Netlify's production deploy
separately, and they normally finish close together. Treat a migration and the
code that needs it as one change: put them in the same pull request, and prefer
the simplest design over compatibility code for the short gap between them.

If the migration or the deploy fails, fix it promptly, since production is
running mismatched code and schema until both have succeeded.

## Applying migrations by hand

To check or apply production migrations from a logged-in Supabase CLI, pass the
project ref explicitly rather than relying on a local link:

```bash
pnpm exec supabase migration list --remote=<project-ref>
pnpm exec supabase db push --remote=<project-ref> --dry-run
pnpm exec supabase db push --remote=<project-ref>
```
