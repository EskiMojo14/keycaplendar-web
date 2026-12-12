SET local check_function_bodies = off;

CREATE OR REPLACE FUNCTION private.validate_keyset_palette_color()
  RETURNS TRIGGER
  LANGUAGE plpgsql
  SET search_path TO ''
  AS $function$
BEGIN
  IF (NEW.is_primary OR NEW.is_accent)
    AND (
      TG_OP = 'INSERT'
      OR (NEW.is_primary AND NOT OLD.is_primary)
      OR (NEW.is_accent AND NOT OLD.is_accent)
      OR (
        (NEW.system_name, NEW.color_code) IS DISTINCT FROM (OLD.system_name, OLD.color_code)
        AND EXISTS (
          SELECT 1 FROM public.colors
          WHERE system_name = OLD.system_name AND code = OLD.color_code
        )
      )
    )
    AND NOT EXISTS (
      SELECT 1 FROM public.colors
      WHERE system_name = NEW.system_name AND code = NEW.color_code AND hex IS NOT NULL
    )
  THEN
    RAISE EXCEPTION 'Palette colours must have a hex value' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$function$;

