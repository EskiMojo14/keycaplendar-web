-- Legacy notes once gave these codes under the wrong manufacturer or misspelt.
-- The notes have been corrected, but the import never removes colours, so the
-- wrong codes stayed. Link their keysets to the right codes and remove them.
CREATE TEMP TABLE corrected_codes AS
SELECT *
FROM (
  VALUES
    ('GMK PBT', 'XR01', 'GMK PBT', 'XRO1'),
    ('Signature Plastics ABS', '2M', 'GMK ABS', '2M'),
    ('Signature Plastics ABS', 'N5', 'GMK ABS', 'N5'),
    ('Signature Plastics ABS', 'V2', 'GMK ABS', 'V2'),
    ('Signature Plastics ABS', 'V4', 'GMK ABS', 'V4'),
    ('GMK ABS', 'GPA', 'Signature Plastics ABS', 'GPA'),
    ('GMK ABS', 'NN', 'Signature Plastics ABS', 'NN'),
    ('GMK ABS', 'RAS', 'Signature Plastics ABS', 'RAS'),
    ('GMK ABS', 'RCS', 'Signature Plastics ABS', 'RCS'),
    ('GMK ABS', 'WFK', 'Signature Plastics ABS', 'WFK')
) AS correction(wrong_system, wrong_code, right_system, right_code);

INSERT INTO public.colors (system_name, code)
SELECT correction.right_system, correction.right_code
FROM corrected_codes AS correction
JOIN public.colors AS wrong
  ON wrong.system_name = correction.wrong_system
  AND wrong.code = correction.wrong_code
ON CONFLICT DO NOTHING;

INSERT INTO public.keyset_colors (keyset_id, system_name, color_code)
SELECT link.keyset_id, correction.right_system, correction.right_code
FROM corrected_codes AS correction
JOIN public.keyset_colors AS link
  ON link.system_name = correction.wrong_system
  AND link.color_code = correction.wrong_code
ON CONFLICT DO NOTHING;

DELETE FROM public.colors AS color
USING corrected_codes AS correction
WHERE color.system_name = correction.wrong_system
  AND color.code = correction.wrong_code;

DROP TABLE corrected_codes;
