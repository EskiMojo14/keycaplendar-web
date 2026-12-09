CREATE TABLE public.catalog_review_issues (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  keyset_id text REFERENCES public.keysets(id) ON UPDATE CASCADE ON DELETE CASCADE,
  vendor_name text REFERENCES public.vendors(name) ON UPDATE CASCADE ON DELETE CASCADE,
  designer_name text REFERENCES public.designers(username) ON UPDATE CASCADE ON DELETE CASCADE,
  listing_id bigint REFERENCES public.listings(listing_id) ON UPDATE CASCADE ON DELETE CASCADE,
  reason text NOT NULL CHECK (reason <> '' AND reason = btrim(reason)),
  details text,
  created_at timestamptz NOT NULL DEFAULT now(),
  resolved_at timestamptz,
  CONSTRAINT catalog_review_issues_subject_check
    CHECK (num_nonnulls(keyset_id, vendor_name, designer_name, listing_id) = 1),
  CONSTRAINT catalog_review_issues_keyset_reason_key UNIQUE (keyset_id, reason),
  CONSTRAINT catalog_review_issues_vendor_reason_key UNIQUE (vendor_name, reason),
  CONSTRAINT catalog_review_issues_designer_reason_key UNIQUE (designer_name, reason),
  CONSTRAINT catalog_review_issues_listing_reason_key UNIQUE (listing_id, reason)
);

CREATE INDEX catalog_review_issues_open_idx
  ON public.catalog_review_issues (created_at, id) WHERE resolved_at IS NULL;

ALTER TABLE public.catalog_review_issues ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Editors and admins can read catalog review issues"
  ON public.catalog_review_issues FOR SELECT TO authenticated
  USING ((SELECT private.has_any_role(ARRAY['admin', 'editor']::private.app_role[])));
CREATE POLICY "Editors and admins can create catalog review issues"
  ON public.catalog_review_issues FOR INSERT TO authenticated
  WITH CHECK ((SELECT private.has_any_role(ARRAY['admin', 'editor']::private.app_role[])));
CREATE POLICY "Editors and admins can update catalog review issues"
  ON public.catalog_review_issues FOR UPDATE TO authenticated
  USING ((SELECT private.has_any_role(ARRAY['admin', 'editor']::private.app_role[])))
  WITH CHECK ((SELECT private.has_any_role(ARRAY['admin', 'editor']::private.app_role[])));
CREATE POLICY "Editors and admins can delete catalog review issues"
  ON public.catalog_review_issues FOR DELETE TO authenticated
  USING ((SELECT private.has_any_role(ARRAY['admin', 'editor']::private.app_role[])));

REVOKE ALL ON TABLE public.catalog_review_issues FROM PUBLIC, anon, authenticated;
REVOKE ALL ON SEQUENCE public.catalog_review_issues_id_seq FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.catalog_review_issues TO authenticated;
GRANT ALL ON TABLE public.catalog_review_issues TO service_role;
