-- Colour systems that every environment needs, including those named in
-- legacy keyset notes. Existing systems are kept. Codes are added as keysets use
-- them, and their hex values come from the colour hex lookup, which is not
-- committed. RAL Classic codes are four digits, such as `8019`; RAL Design codes
-- give hue, lightness and chroma, such as `010 80 20`.
INSERT INTO public.color_systems (name, is_generic)
VALUES
  ('GMK', false),
  ('Signature Plastics ABS', false),
  ('Pantone', false),
  ('RAL Classic', false),
  ('RAL Design', false)
ON CONFLICT (name) DO NOTHING;
