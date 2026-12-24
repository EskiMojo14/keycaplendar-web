-- A legacy note once misspelt GMK's V4 as VR. The note has been corrected, but
-- the import never removes colours, so the misspelling stayed.
INSERT INTO public.colors (system_name, code)
SELECT system_name, 'V4'
FROM public.colors
WHERE system_name = 'GMK ABS'
  AND code = 'VR'
ON CONFLICT DO NOTHING;

INSERT INTO public.keyset_colors (keyset_id, system_name, color_code)
SELECT keyset_id, system_name, 'V4'
FROM public.keyset_colors
WHERE system_name = 'GMK ABS'
  AND color_code = 'VR'
ON CONFLICT DO NOTHING;

DELETE FROM public.colors
WHERE system_name = 'GMK ABS'
  AND code = 'VR';
