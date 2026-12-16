INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'keyset-images', 'keyset-images', true, 8388608,
  ARRAY['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'image/avif']
);

CREATE OR REPLACE FUNCTION public.save_keyset_form(p_form jsonb, p_id text DEFAULT NULL)
RETURNS text
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  saved_id text;
  fields public.keysets;
  listing record;
  saved_listing_id bigint;
  listing_ids jsonb := '{}'::jsonb;
  prices jsonb;
BEGIN
  IF NOT private.has_any_role(ARRAY['admin', 'editor']::private.app_role[]) THEN
    RAISE EXCEPTION 'Editor access required' USING ERRCODE = '42501';
  END IF;
  IF jsonb_typeof(p_form->'designers') IS DISTINCT FROM 'array'
    OR jsonb_typeof(p_form->'keyset_colors') IS DISTINCT FROM 'array'
    OR jsonb_typeof(p_form->'listings') IS DISTINCT FROM 'array'
    OR jsonb_typeof(p_form->'kit_prices') IS DISTINCT FROM 'array' THEN
    RAISE EXCEPTION 'Expected a complete keyset form' USING ERRCODE = '22023';
  END IF;

  fields := jsonb_populate_record(NULL::public.keysets, p_form);
  fields.gb_launch := date_trunc(fields.gb_launch_precision::text, fields.gb_launch)::date;
  fields.eta := date_trunc(coalesce(fields.eta_precision::text, 'day'), fields.eta)::date;
  fields.original_eta := date_trunc(coalesce(fields.original_eta_precision::text, 'day'), fields.original_eta)::date;
  fields.ship_date := date_trunc(coalesce(fields.ship_date_precision::text, 'day'), fields.ship_date)::date;

  IF p_id IS NULL THEN
    INSERT INTO public.keysets (
      profile, colorway, revision, manufacturer, material, sculpt, ic_date, details,
      thumbnail, supplemental_images, sales_graph, sales_graph_third_party, status_override,
      gb_launch, gb_launch_precision, gb_end, eta, eta_precision, original_eta,
      original_eta_precision, shipped, ship_date, ship_date_precision, notes
    ) VALUES (
      fields.profile, fields.colorway, fields.revision, fields.manufacturer, fields.material,
      fields.sculpt, fields.ic_date, fields.details, fields.thumbnail, fields.supplemental_images,
      fields.sales_graph, fields.sales_graph_third_party, fields.status_override, fields.gb_launch,
      fields.gb_launch_precision, fields.gb_end, fields.eta, fields.eta_precision,
      fields.original_eta, fields.original_eta_precision, fields.shipped, fields.ship_date,
      fields.ship_date_precision, fields.notes
    )
    RETURNING id INTO saved_id;
  ELSE
    UPDATE public.keysets SET
      profile = fields.profile, colorway = fields.colorway, revision = fields.revision,
      manufacturer = fields.manufacturer, material = fields.material, sculpt = fields.sculpt,
      ic_date = fields.ic_date, details = fields.details,
      seed_color = CASE WHEN thumbnail IN (fields.thumbnail, p_form->>'thumbnail_source')
        THEN seed_color ELSE NULL END,
      thumbnail = fields.thumbnail,
      supplemental_images = fields.supplemental_images, sales_graph = fields.sales_graph,
      sales_graph_third_party = fields.sales_graph_third_party,
      status_override = fields.status_override, gb_launch = fields.gb_launch,
      gb_launch_precision = fields.gb_launch_precision, gb_end = fields.gb_end,
      eta = fields.eta, eta_precision = fields.eta_precision, original_eta = fields.original_eta,
      original_eta_precision = fields.original_eta_precision, shipped = fields.shipped,
      ship_date = fields.ship_date, ship_date_precision = fields.ship_date_precision,
      notes = fields.notes
    WHERE id = p_id
    RETURNING id INTO saved_id;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Keyset not found' USING ERRCODE = 'P0002';
    END IF;
  END IF;

  INSERT INTO public.designs (keyset_id, designer_name)
  SELECT saved_id, name FROM jsonb_array_elements_text(p_form->'designers') AS name
  ON CONFLICT DO NOTHING;

  DELETE FROM public.designs
  WHERE keyset_id = saved_id AND NOT (p_form->'designers' ? designer_name);

  DELETE FROM public.keyset_colors AS assignment
  WHERE keyset_id = saved_id AND NOT EXISTS (
    SELECT 1 FROM jsonb_populate_recordset(NULL::public.keyset_colors, p_form->'keyset_colors') AS colour
    WHERE (colour.system_name, colour.color_code) = (assignment.system_name, assignment.color_code)
  );

  -- Clear outgoing palette roles before assigning new ones; the role indexes are immediate.
  UPDATE public.keyset_colors AS assignment
  SET is_primary = assignment.is_primary AND colour.is_primary,
      is_accent = assignment.is_accent AND colour.is_accent
  FROM jsonb_populate_recordset(NULL::public.keyset_colors, p_form->'keyset_colors') AS colour
  WHERE assignment.keyset_id = saved_id
    AND (colour.system_name, colour.color_code) = (assignment.system_name, assignment.color_code)
    AND ((assignment.is_primary AND NOT colour.is_primary) OR (assignment.is_accent AND NOT colour.is_accent));

  UPDATE public.keyset_colors AS assignment
  SET is_primary = colour.is_primary, is_accent = colour.is_accent
  FROM jsonb_populate_recordset(NULL::public.keyset_colors, p_form->'keyset_colors') AS colour
  WHERE assignment.keyset_id = saved_id
    AND (colour.system_name, colour.color_code) = (assignment.system_name, assignment.color_code)
    AND (assignment.is_primary, assignment.is_accent) IS DISTINCT FROM (colour.is_primary, colour.is_accent);

  INSERT INTO public.keyset_colors (keyset_id, system_name, color_code, is_primary, is_accent)
  SELECT saved_id, colour.system_name, colour.color_code, colour.is_primary, colour.is_accent
  FROM jsonb_populate_recordset(NULL::public.keyset_colors, p_form->'keyset_colors') AS colour
  WHERE NOT EXISTS (
    SELECT 1 FROM public.keyset_colors AS assignment
    WHERE assignment.keyset_id = saved_id
      AND (colour.system_name, colour.color_code) = (assignment.system_name, assignment.color_code)
  );

  FOR listing IN
    SELECT * FROM jsonb_to_recordset(p_form->'listings') AS item(
      ref text, listing_id bigint, vendor_name text, regions text[], url text, gb_end date,
      eta date, eta_precision public.date_precision, ship_date date, ship_date_precision public.date_precision
    )
  LOOP
    IF listing.ref IS NULL OR listing_ids ? listing.ref THEN
      RAISE EXCEPTION 'Missing or duplicate listing reference' USING ERRCODE = '22023';
    END IF;

    IF listing.listing_id IS NULL THEN
      INSERT INTO public.listings (
        keyset_id, vendor_name, regions, url, gb_end, eta, eta_precision, ship_date, ship_date_precision
      ) VALUES (
        saved_id, listing.vendor_name, listing.regions, listing.url, listing.gb_end,
        date_trunc(coalesce(listing.eta_precision::text, 'day'), listing.eta)::date, listing.eta_precision,
        date_trunc(coalesce(listing.ship_date_precision::text, 'day'), listing.ship_date)::date, listing.ship_date_precision
      )
      RETURNING listing_id INTO saved_listing_id;
    ELSE
      UPDATE public.listings SET
        vendor_name = listing.vendor_name, regions = listing.regions, url = listing.url,
        gb_end = listing.gb_end,
        eta = date_trunc(coalesce(listing.eta_precision::text, 'day'), listing.eta)::date,
        eta_precision = listing.eta_precision,
        ship_date = date_trunc(coalesce(listing.ship_date_precision::text, 'day'), listing.ship_date)::date,
        ship_date_precision = listing.ship_date_precision
      WHERE keyset_id = saved_id AND listing_id = listing.listing_id
      RETURNING listing_id INTO saved_listing_id;

      IF NOT FOUND OR listing.ref <> 'saved:' || saved_listing_id THEN
        RAISE EXCEPTION 'Listing does not belong to this keyset' USING ERRCODE = '22023';
      END IF;
    END IF;
    listing_ids := listing_ids || jsonb_build_object(listing.ref, saved_listing_id);
  END LOOP;

  IF EXISTS (
    SELECT 1 FROM jsonb_to_recordset(p_form->'kit_prices') AS price(listing_ref text)
    WHERE price.listing_ref IS NOT NULL AND NOT (listing_ids ? price.listing_ref)
  ) THEN
    RAISE EXCEPTION 'Kit price refers to an unknown listing' USING ERRCODE = '22023';
  END IF;

  SELECT coalesce(jsonb_agg(price || jsonb_build_object('listing_id', listing_ids->(price->>'listing_ref'))), '[]'::jsonb)
  INTO prices FROM jsonb_array_elements(p_form->'kit_prices') AS price;

  INSERT INTO public.kit_prices (keyset_id, listing_id, name, amount, currency)
  SELECT saved_id, price.listing_id, price.name, price.amount, price.currency
  FROM jsonb_populate_recordset(NULL::public.kit_prices, prices) AS price
  ON CONFLICT ON CONSTRAINT kit_prices_keyset_listing_name_currency_key
  DO UPDATE SET amount = EXCLUDED.amount
  WHERE kit_prices.amount IS DISTINCT FROM EXCLUDED.amount;

  DELETE FROM public.kit_prices AS saved_price
  WHERE keyset_id = saved_id AND NOT EXISTS (
    SELECT 1 FROM jsonb_populate_recordset(NULL::public.kit_prices, prices) AS price
    WHERE (price.listing_id, price.name, price.currency)
      IS NOT DISTINCT FROM (saved_price.listing_id, saved_price.name, saved_price.currency)
  );

  DELETE FROM public.listings
  WHERE keyset_id = saved_id AND NOT EXISTS (
    SELECT 1 FROM jsonb_each_text(listing_ids) AS saved_listing
    WHERE saved_listing.value::bigint = listing_id
  );

  RETURN saved_id;
END;
$$;

REVOKE ALL ON FUNCTION public.save_keyset_form(jsonb, text) FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION public.save_keyset_form(jsonb, text) TO authenticated;