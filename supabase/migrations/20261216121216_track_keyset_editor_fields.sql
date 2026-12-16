CREATE OR REPLACE FUNCTION private.set_keyset_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path TO ''
AS $function$
BEGIN
  IF pg_catalog.pg_trigger_depth() > 1 THEN
    RETURN NEW;
  END IF;

  IF ROW(NEW.id, NEW.created_at, NEW.profile, NEW.colorway, NEW.ic_date,
    NEW.gb_launch, NEW.gb_end, NEW.status_override, NEW.thumbnail, NEW.manufacturer,
    NEW.material, NEW.details, NEW.sales_graph, NEW.sales_graph_third_party, NEW.notes,
    NEW.shipped, NEW.revision, NEW.eta, NEW.eta_precision, NEW.ship_date,
    NEW.ship_date_precision, NEW.original_eta, NEW.original_eta_precision, NEW.seed_color,
    NEW.supplemental_images, NEW.gb_launch_precision, NEW.short_id, NEW.sculpt)
    IS DISTINCT FROM
    ROW(OLD.id, OLD.created_at, OLD.profile, OLD.colorway, OLD.ic_date,
    OLD.gb_launch, OLD.gb_end, OLD.status_override, OLD.thumbnail, OLD.manufacturer,
    OLD.material, OLD.details, OLD.sales_graph, OLD.sales_graph_third_party, OLD.notes,
    OLD.shipped, OLD.revision, OLD.eta, OLD.eta_precision, OLD.ship_date,
    OLD.ship_date_precision, OLD.original_eta, OLD.original_eta_precision, OLD.seed_color,
    OLD.supplemental_images, OLD.gb_launch_precision, OLD.short_id, OLD.sculpt) THEN
    NEW.updated_at := GREATEST(OLD.updated_at, pg_catalog.clock_timestamp());
  ELSE
    NEW.updated_at := OLD.updated_at;
  END IF;
  RETURN NEW;
END;
$function$;

ALTER TABLE public.keysets
  ADD COLUMN editor_version uuid NOT NULL DEFAULT pg_catalog.gen_random_uuid();

CREATE FUNCTION private.set_keyset_editor_version()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $function$
BEGIN
  NEW.editor_version := pg_catalog.gen_random_uuid();
  RETURN NEW;
END;
$function$;

CREATE TRIGGER keysets_set_editor_version
BEFORE UPDATE ON public.keysets
FOR EACH ROW EXECUTE FUNCTION private.set_keyset_editor_version();

CREATE OR REPLACE FUNCTION private.touch_keyset_editor_version()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  affected_id text;
BEGIN
  FOR affected_id IN
    SELECT id FROM public.keysets
    WHERE id = CASE WHEN TG_OP <> 'INSERT' THEN OLD.keyset_id END
       OR id = CASE WHEN TG_OP <> 'DELETE' THEN NEW.keyset_id END
    ORDER BY id
    FOR UPDATE
  LOOP
    UPDATE public.keysets SET editor_version = pg_catalog.gen_random_uuid()
    WHERE id = affected_id;
  END LOOP;
  RETURN NULL;
END;
$function$;

REVOKE ALL ON FUNCTION private.set_keyset_editor_version() FROM PUBLIC;
REVOKE ALL ON FUNCTION private.touch_keyset_editor_version() FROM PUBLIC;

CREATE TRIGGER designs_touch_editor_version
AFTER INSERT OR UPDATE OR DELETE ON public.designs
FOR EACH ROW EXECUTE FUNCTION private.touch_keyset_editor_version();
CREATE TRIGGER keyset_colors_touch_editor_version
AFTER INSERT OR UPDATE OR DELETE ON public.keyset_colors
FOR EACH ROW EXECUTE FUNCTION private.touch_keyset_editor_version();
CREATE TRIGGER listings_touch_editor_version
AFTER INSERT OR UPDATE OR DELETE ON public.listings
FOR EACH ROW EXECUTE FUNCTION private.touch_keyset_editor_version();
CREATE TRIGGER kit_prices_touch_editor_version
AFTER INSERT OR UPDATE OR DELETE ON public.kit_prices
FOR EACH ROW EXECUTE FUNCTION private.touch_keyset_editor_version();

ALTER FUNCTION public.save_keyset_form(jsonb, text) SET SCHEMA private;

CREATE OR REPLACE FUNCTION public.save_keyset_form_checked(
  p_form jsonb,
  p_id text DEFAULT NULL,
  p_expected_version uuid DEFAULT NULL
)
RETURNS text
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $function$
DECLARE
  current_version uuid;
BEGIN
  IF NOT private.has_any_role(ARRAY['admin', 'editor']::private.app_role[]) THEN
    RAISE EXCEPTION 'Editor access required' USING ERRCODE = '42501';
  END IF;

  IF p_id IS NOT NULL THEN
    IF p_expected_version IS NULL THEN
      RAISE EXCEPTION 'Expected keyset version is required' USING ERRCODE = '22023';
    END IF;

    SELECT editor_version INTO current_version
    FROM public.keysets WHERE id = p_id FOR UPDATE;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Keyset not found' USING ERRCODE = 'P0002';
    END IF;
    IF current_version IS DISTINCT FROM p_expected_version THEN
      RAISE EXCEPTION 'Keyset has changed since it was loaded' USING ERRCODE = 'P0001';
    END IF;
  END IF;

  RETURN private.save_keyset_form(p_form, p_id);
END;
$function$;

REVOKE ALL ON FUNCTION public.save_keyset_form_checked(jsonb, text, uuid)
  FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION public.save_keyset_form_checked(jsonb, text, uuid)
  TO authenticated;