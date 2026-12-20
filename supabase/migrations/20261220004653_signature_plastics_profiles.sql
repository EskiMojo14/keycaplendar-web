-- Signature Plastics makes the SA, DSA, DCS and DSS profiles. Profiles that do not
-- exist yet are created, so a later legacy import finds the manufacturer and
-- reads their notes' colour codes as Signature Plastics codes. A manufacturer
-- an editor has already set is kept.
INSERT INTO public.manufacturers (name)
VALUES ('Signature Plastics')
ON CONFLICT (name) DO NOTHING;

INSERT INTO public.profiles (name, default_manufacturer)
VALUES
  ('SA', 'Signature Plastics'),
  ('DSA', 'Signature Plastics'),
  ('DCS', 'Signature Plastics'),
  ('DSS', 'Signature Plastics')
ON CONFLICT (name) DO UPDATE
SET default_manufacturer = COALESCE(profiles.default_manufacturer, EXCLUDED.default_manufacturer);
