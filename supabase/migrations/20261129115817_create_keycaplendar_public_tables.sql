CREATE TYPE public.date_precision AS ENUM (
  'day',
  'week',
  'month',
  'quarter',
  'year'
);

CREATE TYPE public.keyset_status AS ENUM (
  'ic',
  'future',
  'ongoing',
  'closed'
);

CREATE SCHEMA IF NOT EXISTS private;

CREATE FUNCTION private.apply_precision(
  field public.date_precision,
  source date
)
RETURNS date
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT date_trunc(field::text, source)::date;
$$;

REVOKE ALL ON FUNCTION private.apply_precision(public.date_precision, date)
  FROM PUBLIC;
GRANT USAGE ON SCHEMA private TO service_role;
GRANT EXECUTE ON FUNCTION private.apply_precision(public.date_precision, date)
  TO service_role;

CREATE TABLE public.designers (
  username text PRIMARY KEY,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.manufacturers (
  name text PRIMARY KEY,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.profiles (
  name text PRIMARY KEY,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.vendors (
  name text PRIMARY KEY,
  created_at timestamptz NOT NULL DEFAULT now(),
  country text NOT NULL
);

CREATE TABLE public.keysets (
  id text PRIMARY KEY,
  created_at timestamptz NOT NULL DEFAULT now(),
  profile text NOT NULL REFERENCES public.profiles(name) ON UPDATE CASCADE,
  colorway text NOT NULL,
  ic_date date NOT NULL,
  gb_launch date,
  gb_end date,
  status_override public.keyset_status,
  thumbnail text NOT NULL,
  manufacturer text REFERENCES public.manufacturers(name) ON UPDATE CASCADE,
  details text NOT NULL,
  sales_graph text,
  notes text,
  shipped boolean,
  revision smallint,
  _eta date,
  _eta_precision public.date_precision,
  _ship_date date,
  _ship_date_precision public.date_precision,
  eta date GENERATED ALWAYS AS (
    private.apply_precision(_eta_precision, _eta)
  ) STORED,
  ship_date date GENERATED ALWAYS AS (
    private.apply_precision(_ship_date_precision, _ship_date)
  ) STORED,
  _original_eta date,
  _original_eta_precision public.date_precision,
  original_eta date GENERATED ALWAYS AS (
    private.apply_precision(_original_eta_precision, _original_eta)
  ) STORED,
  CONSTRAINT keysets_group_buy_dates_check
    CHECK (gb_launch IS NULL OR gb_end IS NULL OR gb_launch <= gb_end),
  CONSTRAINT keysets_eta_precision_check
    CHECK ((_eta IS NULL) = (_eta_precision IS NULL)),
  CONSTRAINT keysets_ship_date_precision_check
    CHECK ((_ship_date IS NULL) = (_ship_date_precision IS NULL)),
  CONSTRAINT keysets_original_eta_precision_check
    CHECK ((_original_eta IS NULL) = (_original_eta_precision IS NULL))
);

COMMENT ON COLUMN public.keysets.status_override IS
  'Overrides the calculated status when set; NULL uses the date-derived status.';

-- A view keeps date-derived status current without requiring a row update.
CREATE VIEW public.keysets_with_status
WITH (security_invoker = true)
AS
SELECT
  keysets.*,
  COALESCE(
    keysets.status_override,
    CASE
      WHEN keysets.gb_end < CURRENT_DATE THEN 'closed'::public.keyset_status
      WHEN keysets.gb_launch > CURRENT_DATE THEN 'future'::public.keyset_status
      WHEN keysets.gb_launch IS NOT NULL THEN 'ongoing'::public.keyset_status
      ELSE 'ic'::public.keyset_status
    END
  ) AS status
FROM public.keysets;

CREATE TABLE public.designs (
  designer_name text NOT NULL REFERENCES public.designers(username)
    ON UPDATE CASCADE ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  keyset_id text NOT NULL REFERENCES public.keysets(id)
    ON UPDATE CASCADE ON DELETE CASCADE,
  PRIMARY KEY (designer_name, keyset_id)
);

CREATE TABLE public.listings (
  listing_id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  keyset_id text NOT NULL REFERENCES public.keysets(id)
    ON UPDATE CASCADE ON DELETE CASCADE,
  vendor_name text NOT NULL REFERENCES public.vendors(name)
    ON UPDATE CASCADE ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  url text,
  regions text[],
  gb_end date
);

CREATE INDEX keysets_profile_idx ON public.keysets (profile);
CREATE INDEX keysets_manufacturer_idx ON public.keysets (manufacturer);
CREATE INDEX designs_keyset_id_idx ON public.designs (keyset_id);
CREATE INDEX listings_keyset_vendor_idx ON public.listings (keyset_id, vendor_name);
CREATE INDEX listings_vendor_name_idx ON public.listings (vendor_name);

ALTER TABLE public.designers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.designs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.keysets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.listings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.manufacturers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vendors ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public read access" ON public.designers
  FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Public read access" ON public.designs
  FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Public read access" ON public.keysets
  FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Public read access" ON public.listings
  FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Public read access" ON public.manufacturers
  FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Public read access" ON public.profiles
  FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Public read access" ON public.vendors
  FOR SELECT TO anon, authenticated USING (true);

GRANT USAGE ON TYPE public.date_precision, public.keyset_status
  TO anon, authenticated, service_role;
GRANT SELECT ON TABLE
  public.designers,
  public.designs,
  public.keysets,
  public.listings,
  public.manufacturers,
  public.profiles,
  public.vendors
  TO anon, authenticated;
GRANT SELECT ON TABLE public.keysets_with_status
  TO anon, authenticated, service_role;
GRANT ALL PRIVILEGES ON TABLE
  public.designers,
  public.designs,
  public.keysets,
  public.listings,
  public.manufacturers,
  public.profiles,
  public.vendors
  TO service_role;
