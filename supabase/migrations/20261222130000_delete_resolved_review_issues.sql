-- Resolving a review issue now deletes it, so every issue is open.
DELETE FROM public.catalog_review_issues WHERE resolved_at IS NOT NULL;

-- The vendor list shows a missing country, so it needs no review issue.
DELETE FROM public.catalog_review_issues WHERE reason = 'missing_country';

DROP INDEX public.catalog_review_issues_open_idx;
ALTER TABLE public.catalog_review_issues DROP COLUMN resolved_at;

CREATE INDEX catalog_review_issues_created_at_idx
  ON public.catalog_review_issues (created_at, id);
