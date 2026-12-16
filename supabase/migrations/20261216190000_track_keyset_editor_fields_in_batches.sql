DROP TRIGGER designs_touch_editor_version ON public.designs;
DROP TRIGGER keyset_colors_touch_editor_version ON public.keyset_colors;
DROP TRIGGER listings_touch_editor_version ON public.listings;
DROP TRIGGER kit_prices_touch_editor_version ON public.kit_prices;

CREATE OR REPLACE FUNCTION private.touch_keyset_editor_version_statement()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  affected_id text;
BEGIN
  IF TG_OP = 'INSERT' THEN
    FOR affected_id IN EXECUTE format(
      'SELECT id FROM public.keysets k WHERE k.id IN (SELECT keyset_id FROM %I) ORDER BY id FOR UPDATE',
      TG_ARGV[0]
    )
    LOOP
      UPDATE public.keysets SET editor_version = pg_catalog.gen_random_uuid()
      WHERE id = affected_id;
    END LOOP;
  elsif TG_OP = 'UPDATE' THEN
    FOR affected_id IN EXECUTE format(
      'SELECT id FROM public.keysets k
       WHERE k.id IN (
         SELECT keyset_id FROM %I
         UNION
         SELECT keyset_id FROM %I
       )
       ORDER BY id FOR UPDATE',
      TG_ARGV[0],
      TG_ARGV[1]
    )
    LOOP
      UPDATE public.keysets SET editor_version = pg_catalog.gen_random_uuid()
      WHERE id = affected_id;
    END LOOP;
  ELSE
    FOR affected_id IN EXECUTE format(
      'SELECT id FROM public.keysets k WHERE k.id IN (SELECT keyset_id FROM %I) ORDER BY id FOR UPDATE',
      TG_ARGV[0]
    )
    LOOP
      UPDATE public.keysets SET editor_version = pg_catalog.gen_random_uuid()
      WHERE id = affected_id;
    END LOOP;
  END IF;
  RETURN NULL;
END;
$function$;

REVOKE ALL ON FUNCTION private.touch_keyset_editor_version_statement() FROM PUBLIC;

CREATE TRIGGER designs_touch_editor_version_insert
AFTER INSERT ON public.designs
REFERENCING NEW TABLE AS inserted_designs
FOR EACH STATEMENT EXECUTE FUNCTION private.touch_keyset_editor_version_statement('inserted_designs');
CREATE TRIGGER designs_touch_editor_version_update
AFTER UPDATE ON public.designs
REFERENCING OLD TABLE AS old_designs NEW TABLE AS new_designs
FOR EACH STATEMENT EXECUTE FUNCTION private.touch_keyset_editor_version_statement('old_designs', 'new_designs');
CREATE TRIGGER designs_touch_editor_version_delete
AFTER DELETE ON public.designs
REFERENCING OLD TABLE AS deleted_designs
FOR EACH STATEMENT EXECUTE FUNCTION private.touch_keyset_editor_version_statement('deleted_designs');

CREATE TRIGGER keyset_colors_touch_editor_version_insert
AFTER INSERT ON public.keyset_colors
REFERENCING NEW TABLE AS inserted_keyset_colors
FOR EACH STATEMENT EXECUTE FUNCTION private.touch_keyset_editor_version_statement('inserted_keyset_colors');
CREATE TRIGGER keyset_colors_touch_editor_version_update
AFTER UPDATE ON public.keyset_colors
REFERENCING OLD TABLE AS old_keyset_colors NEW TABLE AS new_keyset_colors
FOR EACH STATEMENT EXECUTE FUNCTION private.touch_keyset_editor_version_statement('old_keyset_colors', 'new_keyset_colors');
CREATE TRIGGER keyset_colors_touch_editor_version_delete
AFTER DELETE ON public.keyset_colors
REFERENCING OLD TABLE AS deleted_keyset_colors
FOR EACH STATEMENT EXECUTE FUNCTION private.touch_keyset_editor_version_statement('deleted_keyset_colors');

CREATE TRIGGER listings_touch_editor_version_insert
AFTER INSERT ON public.listings
REFERENCING NEW TABLE AS inserted_listings
FOR EACH STATEMENT EXECUTE FUNCTION private.touch_keyset_editor_version_statement('inserted_listings');
CREATE TRIGGER listings_touch_editor_version_update
AFTER UPDATE ON public.listings
REFERENCING OLD TABLE AS old_listings NEW TABLE AS new_listings
FOR EACH STATEMENT EXECUTE FUNCTION private.touch_keyset_editor_version_statement('old_listings', 'new_listings');
CREATE TRIGGER listings_touch_editor_version_delete
AFTER DELETE ON public.listings
REFERENCING OLD TABLE AS deleted_listings
FOR EACH STATEMENT EXECUTE FUNCTION private.touch_keyset_editor_version_statement('deleted_listings');

CREATE TRIGGER kit_prices_touch_editor_version_insert
AFTER INSERT ON public.kit_prices
REFERENCING NEW TABLE AS inserted_kit_prices
FOR EACH STATEMENT EXECUTE FUNCTION private.touch_keyset_editor_version_statement('inserted_kit_prices');
CREATE TRIGGER kit_prices_touch_editor_version_update
AFTER UPDATE ON public.kit_prices
REFERENCING OLD TABLE AS old_kit_prices NEW TABLE AS new_kit_prices
FOR EACH STATEMENT EXECUTE FUNCTION private.touch_keyset_editor_version_statement('old_kit_prices', 'new_kit_prices');
CREATE TRIGGER kit_prices_touch_editor_version_delete
AFTER DELETE ON public.kit_prices
REFERENCING OLD TABLE AS deleted_kit_prices
FOR EACH STATEMENT EXECUTE FUNCTION private.touch_keyset_editor_version_statement('deleted_kit_prices');
