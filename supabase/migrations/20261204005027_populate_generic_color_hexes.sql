UPDATE public.colors AS color
SET hex = seeds.hex
FROM (VALUES
  ('Red', '#f44336'),
  ('Pink', '#e91e63'),
  ('Purple', '#9c27b0'),
  ('Blue', '#2196f3'),
  ('Cyan', '#00bcd4'),
  ('Teal', '#009688'),
  ('Green', '#4caf50'),
  ('Yellow', '#ffeb3b'),
  ('Orange', '#ff9800'),
  ('Brown', '#795548'),
  ('Grey', '#9e9e9e'),
  ('Black', '#000000'),
  ('White', '#ffffff'),
  ('Beige', '#d6c3a3')
) AS seeds(code, hex)
WHERE color.system_name = 'Generic'
  AND color.code = seeds.code
  AND color.hex IS NULL;
