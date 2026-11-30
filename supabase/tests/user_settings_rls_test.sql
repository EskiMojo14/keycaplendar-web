BEGIN;

SELECT plan(20);

INSERT INTO auth.users (id, email)
VALUES
  ('11111111-1111-1111-1111-111111111111', 'settings-owner@example.com'),
  ('22222222-2222-2222-2222-222222222222', 'settings-other@example.com');

SET LOCAL ROLE anon;
SELECT throws_ok(
  $$SELECT * FROM public.user_settings$$,
  '42501', NULL, 'anonymous users cannot read settings'
);
SELECT throws_ok(
  $$INSERT INTO public.user_settings DEFAULT VALUES$$,
  '42501', NULL, 'anonymous users cannot create settings'
);
SELECT throws_ok(
  $$UPDATE public.user_settings SET theme = 'dark'$$,
  '42501', NULL, 'anonymous users cannot update settings'
);
SELECT throws_ok(
  $$DELETE FROM public.user_settings$$,
  '42501', NULL, 'anonymous users cannot delete settings'
);

SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
SELECT results_eq(
  $$INSERT INTO public.user_settings DEFAULT VALUES RETURNING user_id$$,
  ARRAY['11111111-1111-1111-1111-111111111111'::uuid],
  'a user can create their own settings'
);
SELECT results_eq(
  $$SELECT theme::text, contrast::text, density::text, seed_color FROM public.user_settings$$,
  $$VALUES (NULL::text, NULL::text, NULL::text, NULL::text)$$,
  'new preferences are unset, allowing guest preferences to be imported'
);
SELECT results_eq(
  $$UPDATE public.user_settings
    SET theme = 'system', contrast = 'high', density = 'small', seed_color = '#cc8844'
    RETURNING theme::text, contrast::text, density::text, seed_color$$,
  $$VALUES ('system'::text, 'high'::text, 'small'::text, '#cc8844'::text)$$,
  'a user can update and read their preferences'
);
SELECT results_eq(
  $$INSERT INTO public.user_settings (theme)
    VALUES ('dark')
    ON CONFLICT (user_id) DO UPDATE SET theme = EXCLUDED.theme
    RETURNING theme::text$$,
  ARRAY['dark'::text],
  'a user can upsert their own settings'
);
SELECT throws_ok(
  $$UPDATE public.user_settings SET theme = 'invalid'$$,
  '22P02', NULL, 'invalid themes are rejected'
);
SELECT throws_ok(
  $$UPDATE public.user_settings SET contrast = 'dark'$$,
  '22P02', NULL, 'invalid contrast values are rejected'
);
SELECT throws_ok(
  $$UPDATE public.user_settings SET density = 'invalid'$$,
  '22P02', NULL, 'invalid densities are rejected'
);
SELECT throws_ok(
  $$UPDATE public.user_settings SET seed_color = 'default'$$,
  '23514', NULL, 'seed colors must be canonical hex values'
);
SELECT throws_ok(
  $$UPDATE public.user_settings SET user_id = '22222222-2222-2222-2222-222222222222'$$,
  '42501', NULL, 'a user cannot transfer their settings to another user'
);

SET LOCAL request.jwt.claim.sub = '22222222-2222-2222-2222-222222222222';
SELECT is_empty(
  $$SELECT * FROM public.user_settings$$,
  'another user cannot read the owner settings'
);
SELECT is_empty(
  $$UPDATE public.user_settings SET theme = 'light' RETURNING user_id$$,
  'another user cannot update the owner settings'
);
SELECT is_empty(
  $$DELETE FROM public.user_settings RETURNING user_id$$,
  'another user cannot delete the owner settings'
);
SELECT throws_ok(
  $$INSERT INTO public.user_settings (user_id)
    VALUES ('11111111-1111-1111-1111-111111111111')$$,
  '42501', NULL, 'a user cannot create settings for another user'
);
SELECT results_eq(
  $$INSERT INTO public.user_settings (theme)
    VALUES ('dark') RETURNING theme::text$$,
  ARRAY['dark'::text],
  'another user can create their own settings'
);
SELECT results_eq(
  $$DELETE FROM public.user_settings RETURNING theme::text$$,
  ARRAY['dark'::text],
  'a user can delete their own settings'
);

RESET ROLE;
DELETE FROM auth.users WHERE id = '11111111-1111-1111-1111-111111111111';
SELECT is_empty(
  $$SELECT * FROM public.user_settings
    WHERE user_id = '11111111-1111-1111-1111-111111111111'$$,
  'deleting an account deletes its settings'
);

SELECT * FROM finish();
ROLLBACK;
