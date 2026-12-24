-- Legacy notes once gave these codes under the wrong manufacturer or misspelt.
-- The notes have been corrected, but the import never removes colours, so the
-- wrong codes stayed. Merge them into the right codes.
SELECT private.merge_color(wrong_system, wrong_code, right_system, right_code)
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
