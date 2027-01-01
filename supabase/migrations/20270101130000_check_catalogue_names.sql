-- Trim names stored before the checks below, merging any that then match an
-- existing name. Blank names, and matching designers linked to different
-- accounts, have no safe correction, so they fail the migration.
DO $$
DECLARE
  padded text;
  trimmed text;
BEGIN
  FOR padded, trimmed IN
    SELECT name, btrim(name) FROM public.manufacturers
    WHERE name <> btrim(name) AND btrim(name) <> ''
    ORDER BY name
  LOOP
    INSERT INTO public.manufacturers AS existing (name, created_at, country)
    SELECT trimmed, created_at, country FROM public.manufacturers WHERE name = padded
    ON CONFLICT (name) DO UPDATE
      SET country = COALESCE(existing.country, excluded.country);

    UPDATE public.keysets SET manufacturer = trimmed WHERE manufacturer = padded;
    UPDATE public.profiles SET default_manufacturer = trimmed WHERE default_manufacturer = padded;
    DELETE FROM public.manufacturers WHERE name = padded;
  END LOOP;

  FOR padded, trimmed IN
    SELECT name, btrim(name) FROM public.profiles
    WHERE name <> btrim(name) AND btrim(name) <> ''
    ORDER BY name
  LOOP
    INSERT INTO public.profiles AS existing
      (name, created_at, cherry, default_manufacturer, default_material, default_sculpt)
    SELECT trimmed, created_at, cherry, default_manufacturer, default_material, default_sculpt
    FROM public.profiles WHERE name = padded
    ON CONFLICT (name) DO UPDATE
      SET default_manufacturer = COALESCE(existing.default_manufacturer, excluded.default_manufacturer),
          default_material = COALESCE(existing.default_material, excluded.default_material),
          default_sculpt = COALESCE(existing.default_sculpt, excluded.default_sculpt);

    UPDATE public.keysets SET profile = trimmed WHERE profile = padded;
    DELETE FROM public.profiles WHERE name = padded;
  END LOOP;

  -- Deleting a padded vendor or designer also deletes the designs and review
  -- issues left behind because the trimmed name already has them.
  FOR padded, trimmed IN
    SELECT name, btrim(name) FROM public.vendors
    WHERE name <> btrim(name) AND btrim(name) <> ''
    ORDER BY name
  LOOP
    INSERT INTO public.vendors AS existing (name, created_at, country)
    SELECT trimmed, created_at, country FROM public.vendors WHERE name = padded
    ON CONFLICT (name) DO UPDATE
      SET country = COALESCE(existing.country, excluded.country);

    UPDATE public.listings SET vendor_name = trimmed WHERE vendor_name = padded;
    UPDATE public.catalog_review_issues AS issue
    SET vendor_name = trimmed
    WHERE issue.vendor_name = padded
      AND NOT EXISTS (
        SELECT 1 FROM public.catalog_review_issues AS other
        WHERE other.vendor_name = trimmed AND other.reason = issue.reason
      );
    DELETE FROM public.vendors WHERE name = padded;
  END LOOP;

  FOR padded, trimmed IN
    SELECT username, btrim(username) FROM public.designers
    WHERE username <> btrim(username) AND btrim(username) <> ''
    ORDER BY username
  LOOP
    INSERT INTO public.designers (username, created_at)
    SELECT trimmed, created_at FROM public.designers WHERE username = padded
    ON CONFLICT (username) DO NOTHING;

    UPDATE public.designs AS design
    SET designer_name = trimmed
    WHERE design.designer_name = padded
      AND NOT EXISTS (
        SELECT 1 FROM public.designs AS other
        WHERE other.designer_name = trimmed AND other.keyset_id = design.keyset_id
      );
    UPDATE public.catalog_review_issues AS issue
    SET designer_name = trimmed
    WHERE issue.designer_name = padded
      AND NOT EXISTS (
        SELECT 1 FROM public.catalog_review_issues AS other
        WHERE other.designer_name = trimmed AND other.reason = issue.reason
      );
    UPDATE private.designer_users SET designer_username = trimmed WHERE designer_username = padded;
    DELETE FROM public.designers WHERE username = padded;
  END LOOP;
END;
$$;

-- Reject blank and padded names, as materials, regions and colour systems do.
ALTER TABLE public.profiles
  ADD CONSTRAINT profiles_name_check CHECK (name <> '' AND name = btrim(name));

ALTER TABLE public.designers
  ADD CONSTRAINT designers_username_check CHECK (username <> '' AND username = btrim(username));

ALTER TABLE public.vendors
  ADD CONSTRAINT vendors_name_check CHECK (name <> '' AND name = btrim(name));

ALTER TABLE public.manufacturers
  ADD CONSTRAINT manufacturers_name_check CHECK (name <> '' AND name = btrim(name));
