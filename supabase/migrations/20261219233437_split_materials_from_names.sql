-- Legacy profiles and colourways sometimes name a material, such as `MT3 ABS`
-- or `PBT Glow`. Move the material to the keyset, matching the legacy import.
INSERT INTO public.materials (name)
VALUES ('Aluminum')
ON CONFLICT (name) DO NOTHING;

CREATE TEMP TABLE material_patterns AS
SELECT
  name,
  regexp_replace(name, '([^[:alnum:][:space:]])', '\\\1', 'g') AS pattern
FROM public.materials;

-- Profiles ending in a material, such as `MT3 ABS`, and the profile without it.
CREATE TEMP TABLE profile_materials AS
SELECT DISTINCT ON (p.name)
  p.name AS profile,
  btrim(left(p.name, -length(m.name))) AS base,
  m.name AS material
FROM public.profiles AS p
JOIN material_patterns AS m ON p.name ~* ('\S\s+' || m.pattern || '$')
ORDER BY p.name, length(m.name) DESC;

-- A base profile that does not exist yet takes the first variant's settings,
-- apart from its default material.
INSERT INTO public.profiles (name, cherry, default_manufacturer, default_sculpt)
SELECT DISTINCT ON (pm.base) pm.base, p.cherry, p.default_manufacturer, p.default_sculpt
FROM profile_materials AS pm
JOIN public.profiles AS p ON p.name = pm.profile
ORDER BY pm.base, pm.profile
ON CONFLICT (name) DO NOTHING;

-- A material already set on the keyset is kept.
UPDATE public.keysets AS k
SET profile = pm.base,
    material = COALESCE(k.material, pm.material)
FROM profile_materials AS pm
WHERE k.profile = pm.profile;

DELETE FROM public.profiles
WHERE name IN (SELECT profile FROM profile_materials);

-- Imported colourways starting or ending with a material, such as `PBT Glow`
-- or `Hangul PBT`. A colourway naming a different material from the keyset's
-- is left as it is.
WITH matched AS (
  SELECT DISTINCT ON (k.id)
    k.id,
    m.name AS material,
    CASE
      WHEN k.colorway ~* ('\S\s+' || m.pattern || '$')
        THEN btrim(left(k.colorway, -length(m.name)))
      ELSE btrim(substr(k.colorway, length(m.name) + 1))
    END AS colorway
  FROM public.keysets AS k
  JOIN private.legacy_keysets AS legacy ON legacy.keyset_id = k.id
  JOIN material_patterns AS m
    ON k.colorway ~* ('\S\s+' || m.pattern || '$')
    OR k.colorway ~* ('^' || m.pattern || '\s+\S')
  ORDER BY
    k.id,
    k.colorway ~* ('\S\s+' || m.pattern || '$') DESC,
    length(m.name) DESC
)
UPDATE public.keysets AS k
SET colorway = matched.colorway,
    material = matched.material
FROM matched
WHERE k.id = matched.id
  AND (k.material IS NULL OR k.material = matched.material);

DROP TABLE profile_materials;
DROP TABLE material_patterns;
