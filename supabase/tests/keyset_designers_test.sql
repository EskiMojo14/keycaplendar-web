BEGIN;

SELECT plan(10);

INSERT INTO public.profiles (name) VALUES ('Required Designer Profile');
INSERT INTO public.designers (username) VALUES ('required-one'), ('required-two');

SELECT throws_ok(
  $$INSERT INTO public.keysets (id, profile, colorway, ic_date, thumbnail, square_thumbnail, details)
    VALUES ('required-orphan', 'Required Designer Profile', 'Orphan', '2026-01-01', '', '', '');
    SET CONSTRAINTS ALL IMMEDIATE;$$,
  '23514', 'A keyset must have at least one designer',
  'creating a keyset without a designer is rejected at the transaction boundary'
);

SELECT lives_ok(
  $$INSERT INTO public.keysets (id, profile, colorway, ic_date, thumbnail, square_thumbnail, details)
    VALUES
      ('required-first', 'Required Designer Profile', 'First', '2026-01-01', '', '', ''),
      ('required-second', 'Required Designer Profile', 'Second', '2026-01-01', '', '', '');
    INSERT INTO public.designs (keyset_id, designer_name)
    VALUES ('required-first', 'required-one'), ('required-second', 'required-two');
    SET CONSTRAINTS ALL IMMEDIATE;$$,
  'keysets and their first designer can be created atomically'
);
SET CONSTRAINTS ALL DEFERRED;

INSERT INTO auth.users (id, email)
VALUES ('f079f870-8d15-47ab-a8c0-ed17fb907093', 'required-editor@example.com');
INSERT INTO private.user_roles (user_id, role)
VALUES ('f079f870-8d15-47ab-a8c0-ed17fb907093', 'editor');
SELECT throws_ok(
  $$SET LOCAL ROLE authenticated;
    SET LOCAL request.jwt.claim.sub = 'f079f870-8d15-47ab-a8c0-ed17fb907093';
    DELETE FROM public.designs WHERE keyset_id = 'required-first';
    RESET ROLE;
    DELETE FROM private.user_roles WHERE user_id = 'f079f870-8d15-47ab-a8c0-ed17fb907093';
    SET LOCAL ROLE authenticated;
    SET CONSTRAINTS ALL IMMEDIATE;$$,
  '23514', 'A keyset must have at least one designer',
  'losing an editor role cannot bypass a deferred designer check'
);
RESET ROLE;

SELECT throws_ok(
  $$DELETE FROM public.designs WHERE keyset_id = 'required-first';
    SET CONSTRAINTS ALL IMMEDIATE;$$,
  '23514', 'A keyset must have at least one designer',
  'the final designer cannot be removed'
);

SELECT throws_ok(
  $$DELETE FROM public.designers WHERE username = 'required-one';
    SET CONSTRAINTS ALL IMMEDIATE;$$,
  '23514', 'A keyset must have at least one designer',
  'cascading deletion of a final designer is rejected'
);

SELECT throws_ok(
  $$UPDATE public.designs SET keyset_id = 'required-second'
    WHERE keyset_id = 'required-first';
    SET CONSTRAINTS ALL IMMEDIATE;$$,
  '23514', 'A keyset must have at least one designer',
  'moving a final assignment cannot orphan its old keyset'
);

SELECT lives_ok(
  $$UPDATE public.designers SET username = 'required-renamed' WHERE username = 'required-one';
    SET CONSTRAINTS ALL IMMEDIATE;$$,
  'designer renames preserve valid assignments'
);
SET CONSTRAINTS ALL DEFERRED;

SELECT lives_ok(
  $$DELETE FROM public.designs WHERE keyset_id = 'required-first';
    INSERT INTO public.designs (keyset_id, designer_name)
    VALUES ('required-first', 'required-two');
    SET CONSTRAINTS ALL IMMEDIATE;$$,
  'replacing the last designer is allowed within one transaction'
);
SET CONSTRAINTS ALL DEFERRED;

SELECT lives_ok(
  $$UPDATE public.keysets SET id = 'required-renamed-keyset' WHERE id = 'required-first';
    SET CONSTRAINTS ALL IMMEDIATE;$$,
  'keyset renames preserve designer assignments'
);
SET CONSTRAINTS ALL DEFERRED;

SELECT lives_ok(
  $$DELETE FROM public.keysets WHERE id IN ('required-renamed-keyset', 'required-second');
    SET CONSTRAINTS ALL IMMEDIATE;$$,
  'deleting a keyset can cascade its designer assignments'
);

SELECT * FROM finish();
ROLLBACK;
