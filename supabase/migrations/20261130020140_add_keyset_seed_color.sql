ALTER TABLE public.keysets
  ADD COLUMN seed_color text
    CONSTRAINT keysets_seed_color_check
    CHECK (seed_color COLLATE "C" ~ '^#[0-9a-f]{6}$');

COMMENT ON COLUMN public.keysets.seed_color IS
  'Optional opaque sRGB seed in lowercase #rrggbb format, used to derive the keyset palette.';

-- Append the seed after status to preserve the view's existing column order.
CREATE OR REPLACE VIEW public.keysets_with_status
WITH (security_invoker = true)
AS
SELECT
  keysets.id,
  keysets.created_at,
  keysets.profile,
  keysets.colorway,
  keysets.ic_date,
  keysets.gb_launch,
  keysets.gb_end,
  keysets.status_override,
  keysets.thumbnail,
  keysets.manufacturer,
  keysets.details,
  keysets.sales_graph,
  keysets.notes,
  keysets.shipped,
  keysets.revision,
  keysets._eta,
  keysets._eta_precision,
  keysets._ship_date,
  keysets._ship_date_precision,
  keysets.eta,
  keysets.ship_date,
  keysets._original_eta,
  keysets._original_eta_precision,
  keysets.original_eta,
  COALESCE(
    keysets.status_override,
    CASE
      WHEN keysets.gb_end < CURRENT_DATE THEN 'closed'::public.keyset_status
      WHEN keysets.gb_launch > CURRENT_DATE THEN 'future'::public.keyset_status
      WHEN keysets.gb_launch IS NOT NULL THEN 'ongoing'::public.keyset_status
      ELSE 'ic'::public.keyset_status
    END
  ) AS status,
  keysets.seed_color
FROM public.keysets;

-- Replace the old signature so calls that omit the seed remain unambiguous.
DROP FUNCTION public.create_keyset;

CREATE FUNCTION public.create_keyset(
  p_id text,
  p_profile text,
  p_colorway text,
  p_ic_date date,
  p_thumbnail text,
  p_details text,
  p_gb_launch date DEFAULT NULL,
  p_gb_end date DEFAULT NULL,
  p_status_override public.keyset_status DEFAULT NULL,
  p_manufacturer text DEFAULT NULL,
  p_sales_graph text DEFAULT NULL,
  p_notes text DEFAULT NULL,
  p_shipped boolean DEFAULT NULL,
  p_revision smallint DEFAULT NULL,
  p_eta date DEFAULT NULL,
  p_eta_precision public.date_precision DEFAULT NULL,
  p_ship_date date DEFAULT NULL,
  p_ship_date_precision public.date_precision DEFAULT NULL,
  p_original_eta date DEFAULT NULL,
  p_original_eta_precision public.date_precision DEFAULT NULL,
  p_seed_color text DEFAULT NULL
)
RETURNS SETOF public.keysets_with_status
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  designer_username text;
BEGIN
  IF (SELECT auth.uid()) IS NULL THEN
    RAISE EXCEPTION 'Authentication is required to create a keyset'
      USING ERRCODE = '42501';
  END IF;

  SELECT designers.username
  INTO designer_username
  FROM public.designers
  JOIN private.designer_users
    ON designer_users.designer_username = designers.username
  WHERE designer_users.auth_user_id = (SELECT auth.uid());

  IF designer_username IS NULL THEN
    RAISE EXCEPTION 'A linked designer profile is required to create a keyset'
      USING ERRCODE = '42501';
  END IF;

  INSERT INTO public.keysets (
    id,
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
    _original_eta,
    _original_eta_precision,
    seed_color
  )
  VALUES (
    p_id,
    p_profile,
    p_colorway,
    p_ic_date,
    p_gb_launch,
    p_gb_end,
    p_status_override,
    p_thumbnail,
    p_manufacturer,
    p_details,
    p_sales_graph,
    p_notes,
    p_shipped,
    p_revision,
    p_eta,
    p_eta_precision,
    p_ship_date,
    p_ship_date_precision,
    p_original_eta,
    p_original_eta_precision,
    p_seed_color
  );

  INSERT INTO public.designs (designer_name, keyset_id)
  VALUES (designer_username, p_id);

  RETURN QUERY
  SELECT keysets_with_status.*
  FROM public.keysets_with_status
  WHERE keysets_with_status.id = p_id;
END;
$$;

REVOKE ALL ON FUNCTION public.create_keyset
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.create_keyset TO authenticated;
