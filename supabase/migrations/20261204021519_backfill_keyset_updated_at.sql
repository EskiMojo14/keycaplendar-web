CREATE OR REPLACE FUNCTION private.set_keyset_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF pg_catalog.pg_trigger_depth() > 1 THEN
    RETURN NEW;
  END IF;

  -- Generated dates are derived from these stored inputs.
  IF ROW(NEW.id, NEW.created_at, NEW.profile, NEW.colorway, NEW.ic_date,
    NEW.gb_launch, NEW.gb_end, NEW.status_override, NEW.thumbnail, NEW.manufacturer,
    NEW.details, NEW.sales_graph, NEW.notes, NEW.shipped, NEW.revision,
    NEW._eta, NEW._eta_precision, NEW._ship_date, NEW._ship_date_precision,
    NEW._original_eta, NEW._original_eta_precision, NEW.seed_color,
    NEW.supplemental_images, NEW.gb_launch_precision)
    IS DISTINCT FROM
    ROW(OLD.id, OLD.created_at, OLD.profile, OLD.colorway, OLD.ic_date,
    OLD.gb_launch, OLD.gb_end, OLD.status_override, OLD.thumbnail, OLD.manufacturer,
    OLD.details, OLD.sales_graph, OLD.notes, OLD.shipped, OLD.revision,
    OLD._eta, OLD._eta_precision, OLD._ship_date, OLD._ship_date_precision,
    OLD._original_eta, OLD._original_eta_precision, OLD.seed_color,
    OLD.supplemental_images, OLD.gb_launch_precision) THEN
    NEW.updated_at := GREATEST(OLD.updated_at, pg_catalog.clock_timestamp());
  ELSE
    NEW.updated_at := OLD.updated_at;
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION private.touch_related_keyset()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  affected_id text;
BEGIN
  IF TG_OP = 'UPDATE' AND NEW IS NOT DISTINCT FROM OLD THEN
    RETURN NULL;
  END IF;

  -- Deferred foreign-key actions may run after their parent trigger has returned.
  IF TG_OP <> 'INSERT' THEN
    IF NOT EXISTS (SELECT 1 FROM public.keysets WHERE id = OLD.keyset_id) THEN
      RETURN NULL;
    ELSIF TG_TABLE_NAME = 'designs' THEN
      IF NOT EXISTS (SELECT 1 FROM public.designers WHERE username = OLD.designer_name) THEN
        RETURN NULL;
      END IF;
    ELSIF TG_TABLE_NAME = 'listings' THEN
      IF NOT EXISTS (SELECT 1 FROM public.vendors WHERE name = OLD.vendor_name) THEN
        RETURN NULL;
      END IF;
    ELSIF TG_TABLE_NAME = 'keyset_colors' THEN
      IF NOT EXISTS (
        SELECT 1 FROM public.colors
        WHERE system_name = OLD.system_name AND code = OLD.color_code
      ) THEN
        RETURN NULL;
      END IF;
    END IF;
  END IF;

  FOR affected_id IN
    SELECT id FROM public.keysets
    WHERE id = CASE WHEN TG_OP <> 'INSERT' THEN OLD.keyset_id END
       OR id = CASE WHEN TG_OP <> 'DELETE' THEN NEW.keyset_id END
    ORDER BY id
    FOR UPDATE
  LOOP
    UPDATE public.keysets
    SET updated_at = GREATEST(updated_at, pg_catalog.clock_timestamp())
    WHERE id = affected_id;
  END LOOP;
  RETURN NULL;
END;
$$;

-- A BEFORE UPDATE trigger makes PostgreSQL recompute stored generated dates.
GRANT EXECUTE ON FUNCTION private.apply_precision(public.date_precision, date)
  TO authenticated;

ALTER TABLE public.keysets DISABLE TRIGGER keysets_set_updated_at;

UPDATE public.keysets SET updated_at = created_at WHERE updated_at IS NULL;

ALTER TABLE public.keysets ENABLE TRIGGER keysets_set_updated_at;
ALTER TABLE public.keysets
  ALTER COLUMN updated_at SET DEFAULT now(),
  ALTER COLUMN updated_at SET NOT NULL;