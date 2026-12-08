BEGIN;

-- Local-only anchor for tests that create and remove disposable admins.
DO $seed$
DECLARE
  placeholder_id constant uuid := 'b6288c4c-f49d-4c54-8666-290b8451a3e2';
  placeholder_email constant text := 'e2e-admin@example.invalid';
BEGIN
  INSERT INTO auth.users (id, email)
  VALUES (placeholder_id, placeholder_email)
  ON CONFLICT (id) DO NOTHING;

  IF NOT EXISTS (
    SELECT 1 FROM auth.users
    WHERE id = placeholder_id
      AND email = placeholder_email
      AND email_confirmed_at IS NULL
      AND encrypted_password IS NULL
      AND NOT EXISTS (SELECT 1 FROM auth.identities WHERE user_id = placeholder_id)
      AND NOT EXISTS (SELECT 1 FROM auth.sessions WHERE user_id = placeholder_id)
  ) THEN
    RAISE EXCEPTION 'The local test admin placeholder conflicts with an existing user';
  END IF;

  UPDATE auth.users
  SET banned_until = '9999-12-31 23:59:59+00'
  WHERE id = placeholder_id;

  INSERT INTO private.user_roles (user_id, role)
  VALUES (placeholder_id, 'admin')
  ON CONFLICT (user_id, role) DO NOTHING;
END
$seed$;

-- A small catalogue sample for local development, based on keysets.json.local.
INSERT INTO public.profiles (name)
VALUES
  ('KAT'),
  ('GMK'),
  ('SA'),
  ('MT3 ABS'),
  ('ePBT'),
  ('PBTfans'),
  ('SWG'),
  ('Cherry'),
  ('WS'),
  ('DCS')
ON CONFLICT (name) DO NOTHING;

INSERT INTO public.designers (username)
VALUES
  ('eskimojo'),
  ('Emir'),
  ('driftingbunnies'),
  ('onefiftynine'),
  ('MiTo'),
  ('Matt3o'),
  ('biip'),
  ('KBDfans'),
  ('Jr.Mars'),
  ('Latenpow'),
  ('Rensuya'),
  ('Patty'),
  ('BOWL'),
  ('NoNumbers')
ON CONFLICT (username) DO NOTHING;

INSERT INTO public.vendors (name)
VALUES
  ('NovelKeys'),
  ('Cannon Keys'),
  ('Project Keyboard'),
  ('Drop'),
  ('KBDfans'),
  ('Swagkeys'),
  ('Wuque Studio'),
  ('BowlKeyboards'),
  ('GEONWORKS'),
  ('pantheonkeys')
ON CONFLICT (name) DO NOTHING;

INSERT INTO public.keysets (
  id,
  profile,
  colorway,
  ic_date,
  gb_launch,
  gb_end,
  status_override,
  thumbnail,
  details,
  sales_graph,
  notes,
  shipped,
  short_id,
  gb_launch_precision,
  seed_color
)
VALUES
  (
    '4RISZuuZy4k9O6467FHm',
    'KAT',
    'Lich',
    '2019-10-31',
    '2020-01-07',
    '2020-01-31',
    NULL,
    'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/thumbs%2FkatLichT20211015185322.png?alt=media&token=05e76042-7948-42cb-8b75-fa6d307dfc12',
    'https://geekhack.org/index.php?topic=104129.0',
    'https://i.postimg.cc/19prhb0q/KATlich-Status200131fin-Next-H.png',
    'Designed by the creator of this site! :) Shipped April 2021',
    true,
    'z1hjp97X8L',
    'day',
    '#493c59'
  ),
  (
    '0207tialbFK21qYCkra3',
    'GMK',
    'WoB/BoW Icon Extension',
    '2019-06-16',
    '2019-07-22',
    '2019-08-31',
    NULL,
    'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/thumbs%2FgmkWoBBoWIconExtension.png?alt=media&token=5551c813-07cf-41b1-a7a6-fa995a7f7d14',
    'https://geekhack.org/index.php?topic=101664.0',
    NULL,
    'Shipped February 2020; GMK colours WS1 & CR',
    true,
    'NkQGMcK_id',
    'day',
    '#5c4d29'
  ),
  (
    '04DHyIn28RdoheV2RwR0',
    'GMK',
    'Sloth',
    '2019-10-20',
    '2020-09-04',
    '2020-10-02',
    NULL,
    'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/thumbs%2FgmkSloth.png?alt=media&token=01aacee1-75c5-4f71-9a4b-61c7f30bd770',
    'https://geekhack.org/index.php?topic=108427.0',
    'https://i.postimg.cc/KZq4pdGx/GMKsloth-Bars201002fin-YNext.png',
    'Desk[H]ero shipped January 2022',
    true,
    '28OFlPp5Td',
    'day',
    '#2a241d'
  ),
  (
    'GjlCFpAtBX4BuO3VueoL',
    'GMK',
    'Bingsu',
    '2019-08-12',
    '2019-10-15',
    '2019-11-16',
    NULL,
    'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/thumbs%2FgmkBingsu.png?alt=media&token=07832f86-26ac-4052-b4e6-3dc5defca67c',
    'https://geekhack.org/index.php?topic=102936.0',
    'https://i.postimg.cc/6BKdKG51/GMKbingsu-Status191116fin-Yext-H.png',
    NULL,
    true,
    'q_akY56NnK',
    'day',
    '#4b2738'
  ),
  (
    '04XVzmk6rQn58ihcVXF1',
    'SA',
    'Laser',
    '2019-05-02',
    '2019-05-02',
    '2019-05-31',
    NULL,
    'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/thumbs%2FsaLaser.png?alt=media&token=592498d2-505b-4388-9531-490ca0388e78',
    'https://drop.com/buy/drop-mito-sa-laser-custom-keycap-set',
    'https://i.postimg.cc/tpQ3jqgX/SAlaser-Orders190531final-H.png',
    'Signature Plastics; shipped May 2020',
    true,
    'Ko5ndf0VQO',
    'day',
    '#290478'
  ),
  (
    'VWjhVhoCysX3gxC9Itql',
    'MT3 ABS',
    'Susuwatari',
    '2018-10-03',
    '2018-10-03',
    '2018-11-01',
    NULL,
    'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/thumbs%2Fmt3AbsSusuwatariT20210811022408.png?alt=media&token=35b293bc-cffe-4ef0-a466-e32ef312ded7',
    'https://matt3o.com/susuwatari-production-prototypes-tldr-they-are-awesome/',
    'https://i.postimg.cc/HYVFL0D4/MT3susuwatari-Orders181101vs-Stock2.png',
    NULL,
    true,
    'ayVam6wYYd',
    'day',
    '#585e61'
  ),
  (
    '2b3vGjQX3YH12errxxd2',
    'ePBT',
    'Cool Kids',
    '2020-04-08',
    '2020-06-01',
    '2020-06-20',
    NULL,
    'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/thumbs%2FepbtCoolKids.png?alt=media&token=7290ec9e-cb1e-4258-8978-a7207b956802',
    'https://geekhack.org/index.php?topic=106670.0',
    'https://i.postimg.cc/GbS2yYW0/e-PBTcool-Kids-Status200620fin-Yes-Ext-H.png',
    'Shipped December 2020',
    true,
    'y-s4Huer_7',
    'day',
    '#d3e2e1'
  ),
  (
    '0NnUd5J5t3NNWBvAi9bX',
    'PBTfans',
    '1984 R2',
    '2025-04-24',
    '2025-08-30',
    '2025-09-30',
    NULL,
    'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/thumbs%2Fpbtfans1984T20250708203547.png?alt=media&token=b5ea701c-ae72-4e43-b828-a6ac2b788c2b',
    'https://kbdfans.com/collections/coming-soon/products/pbtfans-1984',
    NULL,
    NULL,
    true,
    'sUOjmYMijt',
    'day',
    '#6daa4c'
  ),
  (
    '3a6K2UshbawytOcj3fwd',
    'SWG',
    'Retro Red Light',
    '2023-05-30',
    '2027-01-01',
    NULL,
    NULL,
    'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/thumbs%2FkeykoboRetroRedLightT20230531172004.png?alt=media&token=197ea1e7-2fa3-411c-8a88-b31a96e0459b',
    'https://geekhack.org/index.php?topic=120439.0',
    NULL,
    NULL,
    false,
    '507vD6dII_',
    'quarter',
    '#64251f'
  ),
  (
    '69o8VLk5bbnlrrfwcdta',
    'Cherry',
    'BoW PBT',
    '2023-02-26',
    NULL,
    NULL,
    'canceled',
    'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/thumbs%2FcherryBowPbtT20230228214344.png?alt=media&token=9557a928-9061-4da4-b0f8-b4392e6cda6d',
    'https://drop.com/buy/latenpow-pbt-doubleshot-keycap-set/details?mode=guest_open',
    NULL,
    'First group buy canceled',
    false,
    'AYOSJHRFpa',
    'day',
    '#afb1b5'
  ),
  (
    'GsZcIrsGIh6hHNtPQszm',
    'WS',
    'Mizu',
    '2024-07-10',
    '2024-07-18',
    '2024-08-13',
    NULL,
    'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/thumbs%2FwsMizuT20240716212545.png?alt=media&token=25668832-196f-47f2-96b1-e59fcf4c5084',
    'https://geekhack.org/index.php?topic=123291.0',
    NULL,
    'Shipped January 2025',
    true,
    '5JT0-qKbHv',
    'day',
    '#2e516b'
  ),
  (
    '2knyuDLFPgNx6RL1HSEe',
    'DCS',
    'Solar Green',
    '2025-09-12',
    '2026-03-09',
    '2026-03-23',
    NULL,
    'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/thumbs%2FdcsSolarGreenT20260225210311.png?alt=media&token=3f7ec960-3e96-41c7-8127-a2228dcc5b37',
    'https://geekhack.org/index.php?topic=126456.',
    'https://i.postimg.cc/zqfFvmms/DCSsolar-Green-Orders-Hist260323fin-Next.png',
    'Shipped September 2026',
    true,
    'DcTNV911St',
    'day',
    '#110e1b'
  ),
  (
    '0DUMr7B0I7PmPddsM3w8',
    'DCS',
    'HHKBlanks',
    '2025-07-23',
    '2025-07-25',
    '2025-08-10',
    NULL,
    'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/thumbs%2FdcsHhkblanksT20250725234419.png?alt=media&token=58d31300-4e58-4999-8656-bf7de97ee5dd',
    'https://bowlkeyboards.com/collections/group-buy-preorder/products/gb-dcs-bowlblanks-downpayment',
    'https://i.postimg.cc/8k1JmGTt/DCShhk-Blanks-Progress250810fin-YNext.png',
    'ETA Q4 2025
Colors WA, GTL, RA, VCJ, BFK, YDB',
    false,
    '-LlXjbVMbd',
    'day',
    '#637289'
  )
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.designs (designer_name, keyset_id)
VALUES
  ('eskimojo', '4RISZuuZy4k9O6467FHm'),
  ('Emir', '0207tialbFK21qYCkra3'),
  ('driftingbunnies', '04DHyIn28RdoheV2RwR0'),
  ('onefiftynine', 'GjlCFpAtBX4BuO3VueoL'),
  ('MiTo', '04XVzmk6rQn58ihcVXF1'),
  ('Matt3o', 'VWjhVhoCysX3gxC9Itql'),
  ('biip', '2b3vGjQX3YH12errxxd2'),
  ('KBDfans', '0NnUd5J5t3NNWBvAi9bX'),
  ('Jr.Mars', '3a6K2UshbawytOcj3fwd'),
  ('Latenpow', '69o8VLk5bbnlrrfwcdta'),
  ('Rensuya', 'GsZcIrsGIh6hHNtPQszm'),
  ('Patty', '2knyuDLFPgNx6RL1HSEe'),
  ('BOWL', '0DUMr7B0I7PmPddsM3w8'),
  ('NoNumbers', '0DUMr7B0I7PmPddsM3w8')
ON CONFLICT (designer_name, keyset_id) DO NOTHING;

INSERT INTO public.listings (keyset_id, vendor_name, url, regions, gb_end)
SELECT seed.keyset_id, seed.vendor_name, seed.url, seed.regions, seed.gb_end
FROM (
  VALUES
    ('4RISZuuZy4k9O6467FHm', 'NovelKeys', 'https://novelkeys.xyz/products/kat-lich-gb', ARRAY['America']::text[], '2020-01-31'::date),
    ('0207tialbFK21qYCkra3', 'Cannon Keys', 'https://cannonkeys.com/collections/group-buy/products/gmk-wob-bow-icon-extension-kit', ARRAY['America']::text[], '2019-08-31'::date),
    ('04DHyIn28RdoheV2RwR0', 'NovelKeys', 'https://novelkeys.xyz/collections/frontpage/products/gmk-sloth-gb', ARRAY['America']::text[], '2020-10-02'::date),
    ('GjlCFpAtBX4BuO3VueoL', 'Project Keyboard', 'https://store.projectkeyboard.com/collections/gmk-bingsu', ARRAY['America']::text[], '2019-11-16'::date),
    ('04XVzmk6rQn58ihcVXF1', 'Drop', 'https://drop.com/buy/drop-mito-sa-laser-custom-keycap-set', ARRAY['Global']::text[], '2019-05-31'::date),
    ('VWjhVhoCysX3gxC9Itql', 'Drop', 'https://drop.com/buy/drop-matt3o-mt3-susuwatari-custom-keycap-set?mode=guest_open', ARRAY['Global']::text[], '2018-11-01'::date),
    ('2b3vGjQX3YH12errxxd2', 'KBDfans', 'https://kbdfans.com/products/coolkids', ARRAY['Asia']::text[], '2020-06-20'::date),
    ('0NnUd5J5t3NNWBvAi9bX', 'KBDfans', 'https://kbdfans.com/products/pbtfans-1984', ARRAY['Global']::text[], '2025-09-30'::date),
    ('3a6K2UshbawytOcj3fwd', 'Swagkeys', 'https://swagkeys.notion.site/SWG-Retro-Red-Light-55af75d536018261850b810e6c95503c', ARRAY['South Korea']::text[], NULL::date),
    ('69o8VLk5bbnlrrfwcdta', 'Drop', 'https://drop.com/buy/latenpow-pbt-doubleshot-keycap-set/details?mode=guest_open', ARRAY['Global']::text[], NULL::date),
    ('GsZcIrsGIh6hHNtPQszm', 'Wuque Studio', 'https://shop.wuquestudio.com/products/ws-pbt-mizu-keycaps', ARRAY['Global']::text[], '2024-08-13'::date),
    ('2knyuDLFPgNx6RL1HSEe', 'BowlKeyboards', 'https://bowlkeyboards.com/pages/dcs-solar-green-landing-page', ARRAY['America']::text[], '2026-03-23'::date),
    ('0DUMr7B0I7PmPddsM3w8', 'BowlKeyboards', 'https://bowlkeyboards.com/collections/group-buy-preorder/products/gb-dcs-bowlblanks-downpayment', ARRAY['Global']::text[], '2025-08-10'::date),
    ('0DUMr7B0I7PmPddsM3w8', 'GEONWORKS', NULL, ARRAY['South Korea']::text[], '2025-08-10'::date),
    ('0DUMr7B0I7PmPddsM3w8', 'pantheonkeys', 'https://pantheonkeys.com/products/gb-dcs-bowl-blanks-singleshot-abs-keycaps', ARRAY['South East Asia']::text[], '2025-08-10'::date)
) AS seed (keyset_id, vendor_name, url, regions, gb_end)
WHERE NOT EXISTS (
  SELECT 1
  FROM public.listings
  WHERE listings.keyset_id = seed.keyset_id
    AND listings.vendor_name = seed.vendor_name
);

COMMIT;
