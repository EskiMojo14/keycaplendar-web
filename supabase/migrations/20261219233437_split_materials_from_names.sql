-- Legacy profiles and colourways sometimes give a keyset's material or
-- sculpt, such as `MT3 ABS`, `SA-R3` or `PBT Glow`. Move these to the keyset,
-- matching the legacy import.
INSERT INTO public.materials (name)
VALUES ('Aluminium')
ON CONFLICT (name) DO NOTHING;

-- Legacy variants of SA. A material or sculpt already set on the keyset is kept.
INSERT INTO public.profiles (name)
SELECT 'SA'
WHERE EXISTS (SELECT 1 FROM public.profiles WHERE name IN ('SA-R3', 'SA-P'))
ON CONFLICT (name) DO NOTHING;

UPDATE public.keysets
SET profile = 'SA',
    sculpt = COALESCE(sculpt, '3-3-3-3-3-3')
WHERE profile = 'SA-R3';

UPDATE public.keysets
SET profile = 'SA',
    material = COALESCE(material, 'PBT')
WHERE profile = 'SA-P';

DELETE FROM public.profiles
WHERE name IN ('SA-R3', 'SA-P');

-- Each material's spellings as regular expressions.
CREATE TEMP TABLE material_patterns AS
SELECT
  m.name,
  spelling.spelling,
  regexp_replace(spelling.spelling, '([^[:alnum:][:space:]])', '\\\1', 'g') AS pattern
FROM public.materials AS m
CROSS JOIN LATERAL (
  SELECT m.name
  UNION ALL
  SELECT 'Aluminum' WHERE m.name = 'Aluminium'
) AS spelling(spelling);

-- Profiles ending in a material, such as `MT3 ABS`, and the profile without it.
CREATE TEMP TABLE profile_materials AS
SELECT DISTINCT ON (p.name)
  p.name AS profile,
  btrim(left(p.name, -length(m.spelling))) AS base,
  m.name AS material
FROM public.profiles AS p
JOIN material_patterns AS m ON p.name ~* ('\S\s+' || m.pattern || '$')
ORDER BY p.name, length(m.spelling) DESC;

-- A base profile that does not exist yet takes the first variant's settings,
-- apart from its default material.
INSERT INTO public.profiles (name, cherry, default_manufacturer, default_sculpt)
SELECT DISTINCT ON (pm.base) pm.base, p.cherry, p.default_manufacturer, p.default_sculpt
FROM profile_materials AS pm
JOIN public.profiles AS p ON p.name = pm.profile
ORDER BY pm.base, pm.profile
ON CONFLICT (name) DO NOTHING;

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
        THEN btrim(left(k.colorway, -length(m.spelling)))
      ELSE btrim(substr(k.colorway, length(m.spelling) + 1))
    END AS colorway
  FROM public.keysets AS k
  JOIN private.legacy_keysets AS legacy ON legacy.keyset_id = k.id
  JOIN material_patterns AS m
    ON k.colorway ~* ('\S\s+' || m.pattern || '$')
    OR k.colorway ~* ('^' || m.pattern || '\s+\S')
  ORDER BY
    k.id,
    k.colorway ~* ('\S\s+' || m.pattern || '$') DESC,
    length(m.spelling) DESC
)
UPDATE public.keysets AS k
SET colorway = matched.colorway,
    material = matched.material
FROM matched
WHERE k.id = matched.id
  AND (k.material IS NULL OR k.material = matched.material);

DROP TABLE profile_materials;
DROP TABLE material_patterns;

-- Imported note lines that are only `Uniform R3`, optionally after Signature
-- Plastics' name, give the sculpt, which the import now reads. Lines end with
-- a Markdown hard break, `\`, apart from the last.
WITH uniform AS (
  SELECT
    k.id,
    nullif(
      btrim(
        regexp_replace(
          regexp_replace(
            regexp_replace(k.notes, '^[ \t]*uniform[ \t]+r3\.?\\\n', '', 'gin'),
            '\\\n[ \t]*uniform[ \t]+r3\.?$', '', 'i'
          ),
          '^([ \t]*(?:signature plastics|sp))[ \t]+uniform[ \t]+r3\.?(\\?)$', '\1\2', 'gin'
        ),
        E' \t\n'
      ),
      ''
    ) AS notes
  FROM public.keysets AS k
  JOIN private.legacy_keysets AS legacy ON legacy.keyset_id = k.id
  WHERE regexp_like(
      k.notes, '^[ \t]*(?:(?:signature plastics|sp)[ \t]+)?uniform[ \t]+r3\.?\\?$', 'in'
    )
    AND coalesce(k.sculpt, '3-3-3-3-3-3') = '3-3-3-3-3-3'
)
UPDATE public.keysets AS k
SET sculpt = '3-3-3-3-3-3',
    notes = uniform.notes
FROM uniform
WHERE k.id = uniform.id;
