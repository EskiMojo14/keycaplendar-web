CREATE TABLE public.materials (
  name text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT materials_name_check
    CHECK ((name <> '') AND (name = btrim(name))),
  CONSTRAINT materials_pkey PRIMARY KEY (name)
);

ALTER TABLE public.materials ENABLE ROW LEVEL SECURITY;

INSERT INTO public.materials (name)
VALUES ('ABS'), ('PBT');

ALTER TABLE public.keysets
  ADD COLUMN material text REFERENCES public.materials(name)
    ON UPDATE CASCADE;

CREATE INDEX keysets_material_idx ON public.keysets (material);

CREATE OR REPLACE VIEW public.keysets_with_status
WITH (security_invoker = true)
AS
SELECT
  id,
  created_at,
  profile,
  colorway,
  ic_date,
  gb_launch,
  gb_end,
  status_override,
  thumbnail,
  manufacturer,
  details,
  sales_graph,
  notes,
  shipped,
  revision,
  _eta,
  _eta_precision,
  _ship_date,
  _ship_date_precision,
  eta,
  ship_date,
  _original_eta,
  _original_eta_precision,
  original_eta,
  COALESCE(
    status_override,
    CASE
      WHEN gb_end < CURRENT_DATE THEN 'closed'::public.keyset_status
      WHEN (
        (
          gb_launch
          + CASE gb_launch_precision
              WHEN 'day'::public.date_precision THEN '1 day'::interval
              WHEN 'week'::public.date_precision THEN '7 days'::interval
              WHEN 'month'::public.date_precision THEN '1 month'::interval
              WHEN 'quarter'::public.date_precision THEN '3 months'::interval
              WHEN 'year'::public.date_precision THEN '1 year'::interval
            END
          - '1 day'::interval
        )::date > CURRENT_DATE
      ) THEN 'future'::public.keyset_status
      WHEN gb_launch IS NOT NULL THEN 'ongoing'::public.keyset_status
      ELSE 'ic'::public.keyset_status
    END
  ) AS status,
  seed_color,
  supplemental_images,
  gb_launch_precision,
  updated_at,
  short_id,
  material
FROM public.keysets;

CREATE POLICY "Public read access" ON public.materials
  FOR SELECT TO anon, authenticated USING (true);

CREATE POLICY "Editors and admins can insert materials" ON public.materials
  FOR INSERT TO authenticated
  WITH CHECK (
    (SELECT private.has_any_role(ARRAY['admin', 'editor']::private.app_role[]))
  );

CREATE POLICY "Editors and admins can update materials" ON public.materials
  FOR UPDATE TO authenticated
  USING (
    (SELECT private.has_any_role(ARRAY['admin', 'editor']::private.app_role[]))
  )
  WITH CHECK (
    (SELECT private.has_any_role(ARRAY['admin', 'editor']::private.app_role[]))
  );

CREATE POLICY "Editors and admins can delete materials" ON public.materials
  FOR DELETE TO authenticated
  USING (
    (SELECT private.has_any_role(ARRAY['admin', 'editor']::private.app_role[]))
  );

REVOKE ALL ON TABLE public.materials FROM PUBLIC, anon;
GRANT SELECT ON TABLE public.materials TO anon;

REVOKE ALL ON TABLE public.materials FROM authenticated;
GRANT DELETE, INSERT, SELECT, UPDATE ON TABLE public.materials TO authenticated;

REVOKE ALL ON TABLE public.materials FROM postgres;
GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
  ON TABLE public.materials TO postgres;

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
  ON TABLE public.materials TO service_role;
