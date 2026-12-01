CREATE OR REPLACE TRIGGER assign_avatar_color
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION private.assign_avatar_color();

INSERT INTO public.user_metadata (user_id, avatar_color)
SELECT id, colors[1 + floor(random() * cardinality(colors))::integer]
FROM auth.users
CROSS JOIN (SELECT enum_range(NULL::public.avatar_color) AS colors) AS palette
ON CONFLICT (user_id) DO NOTHING;
