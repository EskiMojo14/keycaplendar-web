-- Turns one colour into another, matching codes as the catalogue's unique index
-- does, ignoring case and spacing. If the new colour already exists, its stored
-- code is kept and takes over the old colour's keysets and palette roles, and
-- its hex if it has none. 20261224130000 drops this function.
CREATE FUNCTION private.merge_color (
  p_from_system text,
  p_from_code   text,
  p_to_system   text,
  p_to_code     text
)
  RETURNS void
  LANGUAGE plpgsql
  SET search_path TO ''
  AS $function$
DECLARE
  source public.colors;
  target public.colors;
BEGIN
  SELECT * INTO source FROM public.colors
  WHERE system_name = p_from_system
    AND lower(regexp_replace(code, '\s+', '', 'g')) = lower(regexp_replace(p_from_code, '\s+', '', 'g'));
  IF NOT FOUND THEN
    RETURN;
  END IF;

  SELECT * INTO target FROM public.colors
  WHERE system_name = p_to_system
    AND lower(regexp_replace(code, '\s+', '', 'g')) = lower(regexp_replace(p_to_code, '\s+', '', 'g'))
    AND (system_name, code) <> (source.system_name, source.code);
  IF NOT FOUND THEN
    -- Links from keysets follow, with their palette roles.
    UPDATE public.colors SET system_name = p_to_system, code = p_to_code
    WHERE system_name = source.system_name AND code = source.code;
    RETURN;
  END IF;

  IF target.hex IS NULL AND source.hex IS NOT NULL THEN
    UPDATE public.colors SET hex = source.hex
    WHERE system_name = target.system_name AND code = target.code;
    target.hex := source.hex;
  END IF;

  -- The old links go first, as a keyset can have only one colour in each role.
  -- A palette colour must have a hex, so roles are dropped if neither has one.
  WITH old_link AS (
    DELETE FROM public.keyset_colors
    WHERE system_name = source.system_name AND color_code = source.code
    RETURNING keyset_id, created_at, is_primary, is_accent
  )
  INSERT INTO public.keyset_colors AS link
    (keyset_id, system_name, color_code, created_at, is_primary, is_accent)
  SELECT
    keyset_id,
    target.system_name,
    target.code,
    created_at,
    is_primary AND target.hex IS NOT NULL,
    is_accent AND target.hex IS NOT NULL
  FROM old_link
  ON CONFLICT (keyset_id, system_name, color_code) DO UPDATE
  SET is_primary = link.is_primary OR excluded.is_primary,
      is_accent = link.is_accent OR excluded.is_accent;

  DELETE FROM public.colors
  WHERE system_name = source.system_name AND code = source.code;
END;
$function$;

REVOKE ALL ON FUNCTION private.merge_color(text, text, text, text) FROM PUBLIC;

-- GMK and Signature Plastics give ABS and PBT colours different codes, so each
-- material has its own colour system. Editors may have added some already.
UPDATE public.color_systems AS system
SET name = wanted.name
FROM (
  VALUES ('GMK ABS'), ('GMK PBT'), ('Signature Plastics ABS'), ('Signature Plastics PBT')
) AS wanted(name)
WHERE lower(system.name) = lower(wanted.name)
  AND system.name <> wanted.name;

INSERT INTO public.color_systems (name, is_generic)
VALUES
  ('GMK ABS', false),
  ('GMK PBT', false),
  ('Signature Plastics ABS', false),
  ('Signature Plastics PBT', false)
ON CONFLICT (name) DO NOTHING;

-- GMK's PBT codes all start with X. Its ABS system may already hold some.
SELECT private.merge_color(
  system_name,
  code,
  CASE
    WHEN regexp_replace(code, '\s+', '', 'g') ~* '^X[A-Z0-9]{2,3}$' THEN 'GMK PBT'
    ELSE 'GMK ABS'
  END,
  code
)
FROM public.colors
WHERE system_name = 'GMK'
  OR (
    system_name = 'GMK ABS'
    AND regexp_replace(code, '\s+', '', 'g') ~* '^X[A-Z0-9]{2,3}$'
  );

DELETE FROM public.color_systems
WHERE name = 'GMK';

-- Signature Plastics' codes do not show their material, so its PBT codes are
-- listed. None is also an ABS code.
SELECT private.merge_color(system_name, code, 'Signature Plastics PBT', code)
FROM public.colors
WHERE system_name = 'Signature Plastics ABS'
  AND upper(regexp_replace(code, '\s+', '', 'g')) IN (
    'BCT', 'BDJ', 'BDO', 'BFB', 'BFC', 'BFD', 'BFE', 'BFF', 'BFG', 'BFH', 'BFV', 'BFW',
    'GAH', 'GCA', 'GCH', 'GDE', 'GDL', 'GDM', 'GEC', 'GGX', 'GHO', 'GJQ', 'GJW', 'GKK',
    'GKL', 'GKP', 'GMC', 'GQC', 'GQJ', 'GQN', 'GQP', 'GQT', 'GRA', 'GRZ', 'GSE', 'GSF',
    'GSG', 'GSH', 'GSJ', 'GSK', 'GSN', 'GSO', 'GSQ', 'GTK', 'GTP', 'GTW', 'NEM', 'NQ',
    'OAL', 'OAX', 'OAY', 'OAZ', 'OBB', 'OT', 'OW', 'RAA', 'RAG', 'RAR', 'RBD', 'RBH',
    'RBR', 'RCA', 'RCB', 'RCC', 'RCD', 'RCE', 'RCF', 'RCG', 'RCH', 'RCK', 'RCL', 'RCM',
    'RCP', 'RDP', 'TGJ', 'TGL', 'TGM', 'TT', 'UP', 'VAL', 'VAZ', 'VBD', 'VCA', 'VCB',
    'VCC', 'VCD', 'VCE', 'VCG', 'VCH', 'VCR', 'VCT', 'VDH', 'VDJ', 'VS', 'WAN', 'WAS',
    'WAT', 'WBK', 'WBR', 'WCS', 'WCV', 'WCX', 'WDG', 'WFJ', 'WFN', 'WGB', 'WGD', 'YAF',
    'YAM', 'YAS', 'YBT', 'YBV', 'YBX', 'YBZ', 'YCJ', 'YCR', 'YR'
  );
