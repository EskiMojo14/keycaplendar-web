BEGIN;

-- Only rows created in this transaction may receive related seed data or updates.
CREATE TEMP TABLE seed_profiles (name text PRIMARY KEY) ON COMMIT DROP;
CREATE TEMP TABLE seed_keysets (id text PRIMARY KEY) ON COMMIT DROP;

-- A catalogue sample based on keysets.json.local.
WITH inserted AS (
INSERT INTO public.profiles (name)
VALUES
  ('KAT'),
  ('GMK'),
  ('SA'),
  ('MT3'),
  ('ePBT'),
  ('PBTfans'),
  ('SWG'),
  ('Cherry'),
  ('WS'),
  ('DCS')
ON CONFLICT (name) DO NOTHING
RETURNING name
)
INSERT INTO seed_profiles SELECT name FROM inserted;

INSERT INTO public.manufacturers (name)
VALUES ('Keyreative'), ('GMK'), ('Signature Plastics')
ON CONFLICT (name) DO NOTHING;

UPDATE public.profiles
SET default_manufacturer = CASE name WHEN 'KAT' THEN 'Keyreative' ELSE 'GMK' END,
    default_material = CASE name WHEN 'KAT' THEN 'PBT' ELSE 'ABS' END
WHERE name IN ('KAT', 'GMK')
  AND name IN (SELECT name FROM seed_profiles);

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
  ('2000FUN'),
  ('Aiglatson Studio'),
  ('All Caps'),
  ('Apex Keyboards'),
  ('Ashkeebs'),
  ('Auramech'),
  ('Awekeys'),
  ('BoardSource'),
  ('BowlKeyboards'),
  ('Cafege'),
  ('CandyKeys'),
  ('Cannon Keys'),
  ('ClickClack'),
  ('Coffeekeys'),
  ('Custom KBD'),
  ('DN Works'),
  ('Daily Clack'),
  ('Dang Keebs'),
  ('DeltaKeyCo'),
  ('DeskHero'),
  ('Deskesthe'),
  ('Divinikey'),
  ('Drop'),
  ('ELBoard'),
  ('Fancy Customs'),
  ('Flashquark'),
  ('FunKeys'),
  ('GEONWORKS'),
  ('GMK'),
  ('GMS'),
  ('HEX Keyboards'),
  ('Inpad'),
  ('Inputgear.de'),
  ('Jr.Mars'),
  ('KBDfans'),
  ('KBDlab'),
  ('KPRepublic'),
  ('Keebcats'),
  ('Keebsmod'),
  ('Keebz n Cables'),
  ('KeyBay'),
  ('Keygem'),
  ('Keykobo'),
  ('Kochi Keyboard'),
  ('Kono'),
  ('Ktechs'),
  ('Little Keyboards'),
  ('MAKeyboard'),
  ('MKUltra'),
  ('Maxgaming'),
  ('Mech Vault'),
  ('Mech.land'),
  ('MechMods'),
  ('Mechaland'),
  ('Mechanical Keyboards'),
  ('Mechboards'),
  ('Mechs & Co'),
  ('Mekanisk'),
  ('Mekibo'),
  ('Mokb Store'),
  ('MonacoKeys'),
  ('MyKeyboard'),
  ('NLandkeys'),
  ('NaughtyBoards'),
  ('NovelKeys'),
  ('Obabo'),
  ('Oblotzky Industries'),
  ('Omnitype'),
  ('Optic Boards'),
  ('Originative'),
  ('PNKeyboard'),
  ('PannaKeyboard'),
  ('ParamountKeebs'),
  ('Pegasus Computer'),
  ('PhaseByte'),
  ('Project Keyboard'),
  ('Protozoa Studio'),
  ('Qwertyqop'),
  ('Rebult Keyboards'),
  ('Rectangles'),
  ('Rheset.MX'),
  ('SaberKeebs'),
  ('SerpentKeys'),
  ('Shark'),
  ('Soi Gear'),
  ('SquarePlay'),
  ('Swagkeys'),
  ('Swagkeys (KR)'),
  ('SwitchKeys'),
  ('Switchmod'),
  ('SxM Designs'),
  ('Taobao'),
  ('The Keebs Store'),
  ('The Key Company'),
  ('Typist Club'),
  ('Unikeys'),
  ('Vala Supply'),
  ('Wuque Studio'),
  ('Yushakobo'),
  ('Zion Studios'),
  ('cocobrais'),
  ('g Heavy Industries'),
  ('iLumKB'),
  ('pantheonkeys'),
  ('pimpmykeyboard'),
  ('proto[Typist]'),
  ('splitkb'),
  ('zFrontier')
ON CONFLICT (name) DO NOTHING;

WITH inserted AS (
INSERT INTO public.keysets (
  id,
  profile,
  colorway,
  ic_date,
  gb_launch,
  gb_end,
  status_override,
  thumbnail,
  square_thumbnail,
  details,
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
    'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/image-list%2FkatLichT20211015185322.png?alt=media&token=05e76042-7948-42cb-8b75-fa6d307dfc12',
    'https://geekhack.org/index.php?topic=104129.0',
    'Designed by the creator of this site! :)',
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
    'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/image-list%2FgmkWoBBoWIconExtension.png?alt=media&token=5551c813-07cf-41b1-a7a6-fa995a7f7d14',
    'https://geekhack.org/index.php?topic=101664.0',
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
    'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/image-list%2FgmkSloth.png?alt=media&token=01aacee1-75c5-4f71-9a4b-61c7f30bd770',
    'https://geekhack.org/index.php?topic=108427.0',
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
    'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/image-list%2FgmkBingsu.png?alt=media&token=07832f86-26ac-4052-b4e6-3dc5defca67c',
    'https://geekhack.org/index.php?topic=102936.0',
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
    'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/image-list%2FsaLaser.png?alt=media&token=592498d2-505b-4388-9531-490ca0388e78',
    'https://drop.com/buy/drop-mito-sa-laser-custom-keycap-set',
    'Signature Plastics; shipped May 2020',
    true,
    'Ko5ndf0VQO',
    'day',
    '#290478'
  ),
  (
    'VWjhVhoCysX3gxC9Itql',
    'MT3',
    'Susuwatari',
    '2018-10-03',
    '2018-10-03',
    '2018-11-01',
    NULL,
    'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/thumbs%2Fmt3AbsSusuwatariT20210811022408.png?alt=media&token=35b293bc-cffe-4ef0-a466-e32ef312ded7',
    'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/image-list%2Fmt3AbsSusuwatariT20210811022408.png?alt=media&token=35b293bc-cffe-4ef0-a466-e32ef312ded7',
    'https://matt3o.com/susuwatari-production-prototypes-tldr-they-are-awesome/',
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
    'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/image-list%2FepbtCoolKids.png?alt=media&token=7290ec9e-cb1e-4258-8978-a7207b956802',
    'https://geekhack.org/index.php?topic=106670.0',
    'Shipped December 2020',
    true,
    'y-s4Huer_7',
    'day',
    '#d3e2e1'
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
    'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/image-list%2FkeykoboRetroRedLightT20230531172004.png?alt=media&token=197ea1e7-2fa3-411c-8a88-b31a96e0459b',
    'https://geekhack.org/index.php?topic=120439.0',
    NULL,
    false,
    '507vD6dII_',
    'quarter',
    '#64251f'
  ),
  (
    '69o8VLk5bbnlrrfwcdta',
    'Cherry',
    'BoW',
    '2023-02-26',
    NULL,
    NULL,
    'canceled',
    'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/thumbs%2FcherryBowPbtT20230228214344.png?alt=media&token=9557a928-9061-4da4-b0f8-b4392e6cda6d',
    'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/image-list%2FcherryBowPbtT20230228214344.png?alt=media&token=9557a928-9061-4da4-b0f8-b4392e6cda6d',
    'https://drop.com/buy/latenpow-pbt-doubleshot-keycap-set/details?mode=guest_open',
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
    'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/image-list%2FwsMizuT20240716212545.png?alt=media&token=25668832-196f-47f2-96b1-e59fcf4c5084',
    'https://geekhack.org/index.php?topic=123291.0',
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
    'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/image-list%2FdcsSolarGreenT20260225210311.png?alt=media&token=3f7ec960-3e96-41c7-8127-a2228dcc5b37',
    'https://geekhack.org/index.php?topic=126456.',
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
    'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/image-list%2FdcsHhkblanksT20250725234419.png?alt=media&token=58d31300-4e58-4999-8656-bf7de97ee5dd',
    'https://bowlkeyboards.com/collections/group-buy-preorder/products/gb-dcs-bowlblanks-downpayment',
    'ETA Q4 2025
Colors WA, GTL, RA, VCJ, BFK, YDB',
    false,
    '-LlXjbVMbd',
    'day',
    '#637289'
  )
ON CONFLICT (id) DO NOTHING
RETURNING id
)
INSERT INTO seed_keysets SELECT id FROM inserted;

INSERT INTO public.sales_images (keyset_id, position, url)
SELECT image.keyset_id, 0, image.url
FROM (
  VALUES
    ('4RISZuuZy4k9O6467FHm', 'https://i.postimg.cc/19prhb0q/KATlich-Status200131fin-Next-H.png'),
    ('04DHyIn28RdoheV2RwR0', 'https://i.postimg.cc/KZq4pdGx/GMKsloth-Bars201002fin-YNext.png'),
    ('GjlCFpAtBX4BuO3VueoL', 'https://i.postimg.cc/6BKdKG51/GMKbingsu-Status191116fin-Yext-H.png'),
    ('04XVzmk6rQn58ihcVXF1', 'https://i.postimg.cc/tpQ3jqgX/SAlaser-Orders190531final-H.png'),
    ('VWjhVhoCysX3gxC9Itql', 'https://i.postimg.cc/HYVFL0D4/MT3susuwatari-Orders181101vs-Stock2.png'),
    ('2b3vGjQX3YH12errxxd2', 'https://i.postimg.cc/GbS2yYW0/e-PBTcool-Kids-Status200620fin-Yes-Ext-H.png'),
    ('2knyuDLFPgNx6RL1HSEe', 'https://i.postimg.cc/zqfFvmms/DCSsolar-Green-Orders-Hist260323fin-Next.png'),
    ('0DUMr7B0I7PmPddsM3w8', 'https://i.postimg.cc/8k1JmGTt/DCShhk-Blanks-Progress250810fin-YNext.png')
) AS image(keyset_id, url)
JOIN seed_keysets ON seed_keysets.id = image.keyset_id;

UPDATE public.keysets
SET manufacturer = NULL,
    material = NULL,
    eta = '2021-01-01',
    eta_precision = 'month',
    original_eta = '2020-10-01',
    original_eta_precision = 'month',
    ship_date = '2021-04-01',
    ship_date_precision = 'month'
WHERE id = '4RISZuuZy4k9O6467FHm' AND id IN (SELECT id FROM seed_keysets);

UPDATE public.keysets
SET eta = '2025-10-01',
    eta_precision = 'quarter',
    notes = NULL
WHERE id = '0DUMr7B0I7PmPddsM3w8' AND id IN (SELECT id FROM seed_keysets);

UPDATE public.keysets
SET ship_date = CASE id
      WHEN '0207tialbFK21qYCkra3' THEN '2020-02-01'::date
      WHEN '2b3vGjQX3YH12errxxd2' THEN '2020-12-01'::date
      WHEN '04XVzmk6rQn58ihcVXF1' THEN '2020-05-01'::date
      WHEN 'GsZcIrsGIh6hHNtPQszm' THEN '2025-01-01'::date
      WHEN '2knyuDLFPgNx6RL1HSEe' THEN '2026-09-01'::date
    END,
    ship_date_precision = 'month',
    manufacturer = CASE id
      WHEN '04XVzmk6rQn58ihcVXF1' THEN 'Signature Plastics'
      ELSE manufacturer
    END,
    notes = NULL
WHERE id IN (
  '0207tialbFK21qYCkra3',
  '2b3vGjQX3YH12errxxd2',
  '04XVzmk6rQn58ihcVXF1',
  'GsZcIrsGIh6hHNtPQszm',
  '2knyuDLFPgNx6RL1HSEe'
)
AND id IN (SELECT id FROM seed_keysets);

UPDATE public.keysets
SET notes = NULL
WHERE id = '69o8VLk5bbnlrrfwcdta' AND id IN (SELECT id FROM seed_keysets);

WITH inserted AS (
INSERT INTO public.keysets (
  id, profile, colorway, ic_date, gb_launch, gb_end, thumbnail, square_thumbnail, details,
  shipped, short_id, gb_launch_precision, seed_color, revision
)
VALUES (
  '0NnUd5J5t3NNWBvAi9bX',
  'PBTfans',
  '1984',
  '2025-04-24',
  '2025-08-30',
  '2025-09-30',
  'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/thumbs%2Fpbtfans1984T20250708203547.png?alt=media&token=b5ea701c-ae72-4e43-b828-a6ac2b788c2b',
  'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/image-list%2Fpbtfans1984T20250708203547.png?alt=media&token=b5ea701c-ae72-4e43-b828-a6ac2b788c2b',
  'https://kbdfans.com/collections/coming-soon/products/pbtfans-1984',
  true,
  'sUOjmYMijt',
  'day',
  '#6daa4c',
  'r2'
)
ON CONFLICT (id) DO NOTHING
RETURNING id
)
INSERT INTO seed_keysets SELECT id FROM inserted;

INSERT INTO public.designs (designer_name, keyset_id)
SELECT seed.designer_name, seed.keyset_id
FROM (VALUES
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
) AS seed(designer_name, keyset_id)
WHERE seed.keyset_id IN (SELECT id FROM seed_keysets)
ON CONFLICT (designer_name, keyset_id) DO NOTHING;

-- Additional real catalogue records from keysets.json.local for Archive pagination.
WITH inserted AS (
INSERT INTO public.profiles (name)
VALUES
  ('KAT'),
  ('GMK'),
  ('JTK'),
  ('ePBT'),
  ('SWG'),
  ('SA'),
  ('OEM'),
  ('CRP'),
  ('PBTfans'),
  ('DCX'),
  ('KKB'),
  ('MW'),
  ('KAM'),
  ('DMK'),
  ('Cherry'),
  ('DSA'),
  ('Awekeys'),
  ('TUT'),
  ('DCS'),
  ('IFK'),
  ('MTNU'),
  ('MBK'),
  ('SWS'),
  ('PBS'),
  ('MT3'),
  ('WS'),
  ('PKaps'),
  ('KCH'),
  ('KAP')
ON CONFLICT (name) DO NOTHING
RETURNING name
)
INSERT INTO seed_profiles SELECT name FROM inserted;

UPDATE public.profiles
SET cherry = true
WHERE name IN ('GMK', 'ePBT', 'PBTfans', 'WS', 'Cherry', 'SWG', 'IFK')
  AND name IN (SELECT name FROM seed_profiles);

-- Signature Plastics makes SA, DSA, DCS and DSS; a migration also creates them.
UPDATE public.profiles
SET default_manufacturer = 'Signature Plastics'
WHERE name IN ('SA', 'DSA', 'DCS', 'DSS')
  AND default_manufacturer IS NULL;

INSERT INTO public.designers (username)
VALUES
  ('JSaintS'),
  ('Glove Studio'),
  ('glubazoid'),
  ('tiengalaxy'),
  ('Pachriksu'),
  ('Oblotzky'),
  ('RivieraS'),
  ('Momoka'),
  ('aethernet'),
  ('Hammerworks'),
  ('Masje'),
  ('LittleAad'),
  ('cocobrais'),
  ('Zambumon'),
  ('Krelbit'),
  ('SP People'),
  ('sososoya'),
  ('Rensuya'),
  ('Drop'),
  ('KEI'),
  ('balance'),
  ('hoq'),
  ('sGhost'),
  ('DeltaKeyCo'),
  ('SxM Designs'),
  ('shortdog6'),
  ('Scucka'),
  ('Lollipop'),
  ('Swishy'),
  ('Fredington'),
  ('Glimy'),
  ('SumJoy'),
  ('goju2506'),
  ('KLXH'),
  ('SenSitive Works'),
  ('sherryton'),
  ('Awekeys'),
  ('MiTo'),
  ('HoodrowThrillson'),
  ('Swear_Wolf'),
  ('The Key Company'),
  ('GergWorst'),
  ('S3LQ'),
  ('thesiscamper'),
  ('Tanghus'),
  ('PulseForge'),
  ('admgc'),
  ('Harlw'),
  ('Engicoder'),
  ('switchnollie'),
  ('SwagKeys'),
  ('tectonicplate'),
  ('cijanzen'),
  ('Rifen'),
  ('Langelandia'),
  ('sailorhg'),
  ('cassidoo'),
  ('halocantkb'),
  ('packman86'),
  ('Matt3o'),
  ('Jr.Mars'),
  ('illusixn'),
  ('Mangas'),
  ('Aaron Hong'),
  ('Tim.TheNeonFrog'),
  ('projectcain'),
  ('HifiFox'),
  ('biip'),
  ('Boba.Types'),
  ('pwade3'),
  ('alexbarb'),
  ('Skeil'),
  ('Warrenified'),
  ('paulgali'),
  ('Afresh'),
  ('boku'),
  ('bautcs'),
  ('Click Clack'),
  ('MrBingo'),
  ('Wongstongs'),
  ('Kokaloo'),
  ('KeylabsKeycaps'),
  ('BeesKeys'),
  ('Mars'),
  ('Scott L'),
  ('iNKY'),
  ('obabo'),
  ('madmax13')
ON CONFLICT (username) DO NOTHING;

WITH inserted AS (
INSERT INTO public.keysets (
  id, profile, colorway, ic_date, gb_launch, gb_end, thumbnail, square_thumbnail, details,
  short_id, gb_launch_precision, shipped, seed_color
)
VALUES
  ('05aMzw1MILWNcjI3etim', 'KAT', 'Raspberry', '2020-11-24', NULL, NULL, 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/thumbs%2FkatRaspberryT20210314193629.png?alt=media&token=f52943a8-7209-4b09-9c22-28279794c152', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/image-list%2FkatRaspberryT20210314193629.png?alt=media&token=f52943a8-7209-4b09-9c22-28279794c152', 'https://geekhack.org/index.php?topic=109795.0', 'MsJVrqrHKE', 'month', false, '#363229'),
  ('05dHiREbja3lc06G9MGJ', 'DMK', 'Fading', '2022-05-01', NULL, NULL, 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/thumbs%2FdmkFadingT20221022212832.png?alt=media&token=8d253ad7-3c9a-4ba1-9598-a54f92e1e685', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/image-list%2FdmkFadingT20221022212832.png?alt=media&token=8d253ad7-3c9a-4ba1-9598-a54f92e1e685', 'https://kprepublic.com/products/kpicpreic-domikey-x-glove-fading-dye-sub-cherry-profile-keycaps', '4uLnk5KyeF', 'month', false, '#31363a'),
  ('06xpXj4KgpVGkwgtDSia', 'GMK', 'Achromatic', '2018-11-24', NULL, NULL, 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/thumbs%2FgmkAchromatic.png?alt=media&token=c5a6bc7e-590d-480b-9ff9-02fdb821582b', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/image-list%2FgmkAchromatic.png?alt=media&token=c5a6bc7e-590d-480b-9ff9-02fdb821582b', 'https://geekhack.org/index.php?topic=98299.0', '_YFVpbUnis', 'month', false, '#2a251d'),
  ('07fXd8iVADgb7PR1x0Tt', 'JTK', 'Formidable', '2019-11-06', '2022-07-11', '2022-07-18', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/thumbs%2FjtkFormidable.png?alt=media&token=c3aa6079-7218-48e9-820c-9e33e6b48fd8', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/image-list%2FjtkFormidable.png?alt=media&token=c3aa6079-7218-48e9-820c-9e33e6b48fd8', 'https://geekhack.org/index.php?topic=103308.0', 'eneAN3g-dR', 'day', false, '#56465c'),
  ('0BNBDddHIbxKKq1cXet9', 'ePBT', 'Ivory', '2019-10-20', '2020-06-01', '2020-07-01', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/thumbs%2FepbtIvory.png?alt=media&token=42240118-4715-4fff-a4bd-f9adbccf071e', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/image-list%2FepbtIvory.png?alt=media&token=42240118-4715-4fff-a4bd-f9adbccf071e', 'https://geekhack.org/index.php?topic=106722.0', 'yeHpDpnbBY', 'day', true, '#f2e6d7'),
  ('0IKFUJo5N9ChMAyTNqQz', 'SWG', 'Space Cadet', '2026-06-26', '2026-10-15', '2026-11-12', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/thumbs%2FswgSpaceCadetT20261014024738.png?alt=media&token=72397d97-2f23-4da9-b432-935fcfd59842', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/image-list%2FswgSpaceCadetT20261014024738.png?alt=media&token=72397d97-2f23-4da9-b432-935fcfd59842', 'https://swagkeys.notion.site/SWG-Space-Cadet-3a4f75d5360180b5a8b0df6bb8d9348c', 'cPbcS8LXLO', 'day', false, '#2b241d'),
  ('0LfGjYtTrXUEnbY4xw4k', 'SA', 'Avostar', '2021-04-11', '2021-05-27', '2021-06-30', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/thumbs%2FsaAvostarT20210411211939.png?alt=media&token=20af9fd0-9a40-4f28-a6ba-93cb0baba816', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/image-list%2FsaAvostarT20210411211939.png?alt=media&token=20af9fd0-9a40-4f28-a6ba-93cb0baba816', 'https://geekhack.org/index.php?topic=112245.0', '13I6YMV0oe', 'day', false, '#3c3c2c'),
  ('0MVkZqKOgL3ZH3tRUhj4', 'OEM', 'Sugar Orange', '2021-06-13', '2021-06-18', '2021-07-15', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/thumbs%2FoemSugarOrangeT20210618161107.png?alt=media&token=78781e9a-7fd2-4991-8563-f9dbe9ca76f4', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/image-list%2FoemSugarOrangeT20210618161107.png?alt=media&token=78781e9a-7fd2-4991-8563-f9dbe9ca76f4', 'https://geekhack.org/index.php?topic=113343.0', 'mnFaE95oql', 'day', false, '#fa8542'),
  ('0MZCFrr8skQDqiTtxwMP', 'GMK', 'Colors', '2022-04-01', NULL, NULL, 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/thumbs%2FgmkColorsT20220401130727.png?alt=media&token=535c9264-7969-489b-ad8f-2386740be6c9', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/image-list%2FgmkColorsT20220401130727.png?alt=media&token=535c9264-7969-489b-ad8f-2386740be6c9', 'https://geekhack.org/index.php?topic=116772.0', 'a0-SVNLSpK', 'day', false, '#9d160d'),
  ('0O8WOX7MyOCS52QWfz3t', 'CRP', 'Tulip + Peacock', '2020-06-01', '2020-06-06', '2020-06-20', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/thumbs%2FcrpTulipPeacock.png?alt=media&token=bdafd139-f54e-4d90-8619-47378cec61fd', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/image-list%2FcrpTulipPeacock.png?alt=media&token=bdafd139-f54e-4d90-8619-47378cec61fd', 'https://drop.com/buy/hammerworks-crp-pbt-dye-subbed-keycap-set?mode=guest_open', 'P9jz76rjjp', 'day', true, '#948d7d'),
  ('0OgZOn6jZvjNqKxHasNh', 'GMK', 'Motorsport', '2024-02-03', NULL, NULL, 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/thumbs%2FgmkMotorsportT20240203173924.png?alt=media&token=b3943e7b-1f13-43e3-8f30-059ed349c921', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/image-list%2FgmkMotorsportT20240203173924.png?alt=media&token=b3943e7b-1f13-43e3-8f30-059ed349c921', 'https://geekhack.org/index.php?topic=122422.0', '299CEXpXPv', 'day', false, '#2baaad'),
  ('0Pg44Tx5RKb5u0v5DuM0', 'GMK', 'Panda', '2021-03-07', '2021-10-26', '2021-11-23', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/thumbs%2FgmkPandaT20210501084977.png?alt=media&token=a7a66468-446b-4393-8393-80640b0167c6', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/image-list%2FgmkPandaT20210501084977.png?alt=media&token=a7a66468-446b-4393-8393-80640b0167c6', 'https://geekhack.org/index.php?topic=115099.0', 'Ig9Frzxl8f', 'day', true, '#6f796e'),
  ('0SliYkP1hQr5xIuiVffu', 'GMK', 'Punktarbait', '2020-04-01', NULL, NULL, 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/thumbs%2FgmkPunktarbaitT20230402213207.png?alt=media&token=694d54b0-2694-4472-9b39-269e23a285d5', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/image-list%2FgmkPunktarbaitT20230402213207.png?alt=media&token=694d54b0-2694-4472-9b39-269e23a285d5', 'https://geekhack.org/index.php?topic=105424.0', '-K-Hu6rRYF', 'day', false, '#d3dee2'),
  ('0TQOnqNkKJbSB2oxt7Ci', 'GMK', 'Vamp', '2022-09-19', '2022-11-04', '2022-12-02', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/thumbs%2FgmkVampT20220919220004.png?alt=media&token=39c65b03-2eba-4f2a-8eac-412d5565f576', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/image-list%2FgmkVampT20220919220004.png?alt=media&token=39c65b03-2eba-4f2a-8eac-412d5565f576', 'https://geekhack.org/index.php?topic=118753.0', 'NsIPcNWR9U', 'day', true, '#eaedf3'),
  ('0UAT5jFqaezZR4jUGLqj', 'GMK', 'Storm', '2020-10-30', '2021-01-12', '2021-02-12', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/thumbs%2FgmkStorm.png?alt=media&token=7245639f-ea2e-4a44-aa5a-4514bd7cee4a', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/image-list%2FgmkStorm.png?alt=media&token=7245639f-ea2e-4a44-aa5a-4514bd7cee4a', 'https://geekhack.org/index.php?topic=110901.0', 'zLmqpkJuBY', 'day', true, '#505c61'),
  ('0ZOkofM5RRywFC2xqbsd', 'GMK', 'Terra', '2019-07-31', '2019-11-04', '2019-12-01', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/thumbs%2FgmkTerra.png?alt=media&token=1984e42a-18e7-4fed-b50b-1fb3fcd5b1c5', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/image-list%2FgmkTerra.png?alt=media&token=1984e42a-18e7-4fed-b50b-1fb3fcd5b1c5', 'https://geekhack.org/index.php?topic=103272.0', '-HF8tdrdyc', 'day', true, '#879e90'),
  ('0d8WQSJp0jn2YuaCpi8J', 'DCX', 'Green Marble', '2024-10-17', '2024-10-17', '2024-10-31', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/thumbs%2FdcxGreenMarbleT20241017211629.png?alt=media&token=76d07474-336d-4ab2-95cf-d57007351567', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/image-list%2FdcxGreenMarbleT20241017211629.png?alt=media&token=76d07474-336d-4ab2-95cf-d57007351567', 'https://drop.com/buy/drop-dcx-green-marble-keycap-set', 'eyXQl4YVYn', 'day', true, '#61bc8b'),
  ('0eUY9j2pBCMjCsWlU879', 'KKB', 'Soju Blue', '2025-02-21', '2025-03-23', '2025-04-23', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/thumbs%2FkkbSojuBlueT20250320204220.png?alt=media&token=b3a8fb70-c498-4bd8-82d9-fc8bd3f4ebaf', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/image-list%2FkkbSojuBlueT20250320204220.png?alt=media&token=b3a8fb70-c498-4bd8-82d9-fc8bd3f4ebaf', 'https://www.zfrontier.com/app/flow/k6MRJ3Na1naQ', 'pDsdGDxiA2', 'day', true, '#025d8a'),
  ('0gjHEdoLH0eB0YLQG8Mz', 'DCX', 'Sweet Tart', '2022-09-20', NULL, NULL, 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/thumbs%2FdcxSweetTartT20221207000525.png?alt=media&token=59627243-b254-4218-8410-b1de4fecdc7f', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/image-list%2FdcxSweetTartT20221207000525.png?alt=media&token=59627243-b254-4218-8410-b1de4fecdc7f', 'https://drop.com/vote/DCX-Colorway-poll?mode=guest_open', 'gUkN8oIYs5', 'day', false, '#494576'),
  ('0m2g8rkTy1siq394aBa4', 'PBTfans', 'Astraeus', '2024-08-21', '2026-05-22', '2026-06-22', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/thumbs%2FpbtfansAstraeusT20260210021915.png?alt=media&token=8741b564-e0c2-4960-89df-d96d5db0420e', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/image-list%2FpbtfansAstraeusT20260210021915.png?alt=media&token=8741b564-e0c2-4960-89df-d96d5db0420e', 'https://geekhack.org/index.php?topic=123523.0', 'S0da6b5Ydm', 'day', false, '#9d87b1'),
  ('0mzsS4y0YETodQgbdsyP', 'SA', 'Mechanist', '2016-11-03', '2019-02-04', '2019-03-04', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/thumbs%2FsaMechanistT20250726000557.png?alt=media&token=88415ba5-0182-4ee2-844a-22bb6c9d8299', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/image-list%2FsaMechanistT20250726000557.png?alt=media&token=88415ba5-0182-4ee2-844a-22bb6c9d8299', 'https://geekhack.org/index.php?topic=85610.0', 'lk0uGTZs_n', 'day', true, '#216f9b'),
  ('0oHYoO0eC82eFPUyGbDs', 'MW', 'Night Tare', '2026-04-08', NULL, NULL, 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/thumbs%2FmwNightTareT20260409235725.png?alt=media&token=f93a6f34-7d34-49cd-acca-6d966bd59f46', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/image-list%2FmwNightTareT20260409235725.png?alt=media&token=f93a6f34-7d34-49cd-acca-6d966bd59f46', 'https://geekhack.org/index.php?topic=126576.0', 'GH1tLivEI8', 'day', false, '#4a5b7e'),
  ('0pUHAo8vCvTzgtdcHpmr', 'GMK', 'Space Cadet', '2018-02-10', '2018-08-03', '2018-08-31', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/thumbs%2FgmkSpaceCadetT20240504041350.png?alt=media&token=04c10338-b712-469f-98ae-9d15cd2559ce', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/image-list%2FgmkSpaceCadetT20240504041350.png?alt=media&token=04c10338-b712-469f-98ae-9d15cd2559ce', 'https://geekhack.org/index.php?topic=96869.0', '1yv_9YskyK', 'day', true, '#0f1120'),
  ('0x0BAASmTo6Zzj9H9iUA', 'GMK', 'Liminal', '2026-10-21', '2026-11-16', '2026-12-15', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/thumbs%2FgmkLiminalT20261022031327.png?alt=media&token=280105bd-01f4-406b-b746-1596f96c036e', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/image-list%2FgmkLiminalT20261022031327.png?alt=media&token=280105bd-01f4-406b-b746-1596f96c036e', 'https://liminal.cat/', '__JSb0X6Vi', 'day', false, '#8c721a'),
  ('0zLTe4wdpAvtroHJmLwc', 'GMK', 'Nightowl', '2025-04-12', NULL, NULL, 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/thumbs%2FgmkNightowlT20250413040959.png?alt=media&token=90e92767-ebcc-4843-8333-6bb196ad65f4', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/image-list%2FgmkNightowlT20250413040959.png?alt=media&token=90e92767-ebcc-4843-8333-6bb196ad65f4', 'https://geekhack.org/index.php?topic=125035.0', '1c98m4JZ6z', 'day', false, '#172240'),
  ('0zOg4Tm1qdJttRRacpO1', 'GMK', 'Snom', '2021-01-24', NULL, NULL, 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/thumbs%2FgmkSnomT20210124231745.png?alt=media&token=547d3136-ab50-4975-a61b-5ad98b51fe00', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/image-list%2FgmkSnomT20210124231745.png?alt=media&token=547d3136-ab50-4975-a61b-5ad98b51fe00', 'https://geekhack.org/index.php?topic=110828.0', 'TaIGi7HuFe', 'month', false, '#6393d7'),
  ('10jzEB7VyghifbIOYl8i', 'KAM', 'Illusion', '2023-08-05', NULL, NULL, 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/thumbs%2FkamIllusionT20230808194250.png?alt=media&token=e3fc8a7c-7fd2-40dc-a386-27e6284b168f', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/image-list%2FkamIllusionT20230808194250.png?alt=media&token=e3fc8a7c-7fd2-40dc-a386-27e6284b168f', 'https://geekhack.org/index.php?topic=121041.0', 'Iq1A4LgulA', 'day', false, '#bcc2cb'),
  ('12FyWRhlsDAnO49U4Zrp', 'Cherry', 'Maharaja', '2022-06-06', NULL, NULL, 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/thumbs%2FcherryMaharajaT20220606155235.png?alt=media&token=8fce3f0a-b6b8-4d47-966f-73ab0ff5c1cb', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/image-list%2FcherryMaharajaT20220606155235.png?alt=media&token=8fce3f0a-b6b8-4d47-966f-73ab0ff5c1cb', 'https://geekhack.org/index.php?topic=117433.0', '_jCT7zzf9q', 'day', false, '#c5897b'),
  ('16xDAbawgSnvmeofZFSJ', 'GMK', 'Icon Beige', '2025-09-07', NULL, NULL, 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/thumbs%2FgmkIconBeigeT20250912224849.png?alt=media&token=b0727557-6192-43f8-a1a4-4fc046ccc9a3', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/image-list%2FgmkIconBeigeT20250912224849.png?alt=media&token=b0727557-6192-43f8-a1a4-4fc046ccc9a3', 'https://geekhack.org/index.php?topic=125671.0', 'RbzPc5YjLG', 'day', false, '#9ea3a9'),
  ('1CIPYwpODz6iOe1pEdsI', 'KKB', 'Ai', '2023-06-07', NULL, NULL, 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/thumbs%2FkeykoboAiT20230614222535.png?alt=media&token=58709806-328d-4386-97f2-0dc035bf4751', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/image-list%2FkeykoboAiT20230614222535.png?alt=media&token=58709806-328d-4386-97f2-0dc035bf4751', 'https://geekhack.org/index.php?topic=120495', '9oqFSlm5qD', 'day', false, '#ccaf7f'),
  ('1CP0i3aFdbUSxmQVWni4', 'KKB', 'Bloom', '2024-07-08', '2024-10-21', '2024-11-04', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/thumbs%2FkkbBloomT20241023185325.png?alt=media&token=ca373e62-564b-400e-be1f-58906a7a9ffe', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/image-list%2FkkbBloomT20241023185325.png?alt=media&token=ca373e62-564b-400e-be1f-58906a7a9ffe', 'https://geekhack.org/index.php?topic=123281.0', 'l38vG8z1pE', 'day', false, '#6d4863'),
  ('1H7ZPVdhnEBaRIMhPfpk', 'GMK', 'Honeywell', '2016-12-08', '2016-12-08', '2017-01-13', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/thumbs%2FgmkHoneywellT20240919004254.png?alt=media&token=9fe31e5e-35b6-45ab-b13a-9286d812f4d1', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/image-list%2FgmkHoneywellT20240919004254.png?alt=media&token=9fe31e5e-35b6-45ab-b13a-9286d812f4d1', 'https://geekhack.org/index.php?topic=86286.0', 'KgyqeL7Nid', 'day', true, '#fd2c42'),
  ('1JKjhQKJmO2D4T4jm19L', 'Awekeys', 'RGB Shine-through Metal', '2026-11-06', '2026-11-12', '2026-11-19', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/thumbs%2FawekeysRgbShinethroughMetalT20261107022705.png?alt=media&token=12dcec8e-1c5b-4470-8537-0a6362dfec5b', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/image-list%2FawekeysRgbShinethroughMetalT20261107022705.png?alt=media&token=12dcec8e-1c5b-4470-8537-0a6362dfec5b', 'https://keyatlas.io/projects/awekeys-rgb-shine-through-metal-1219-nov-2026', 'yEVcCuw5u1', 'day', false, '#537372'),
  ('1NZATa3gXSZ8cpWyDlYx', 'TUT', 'H.S.O.S.6', '2025-02-17', NULL, NULL, 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/thumbs%2FtutHsos6T20250219062831.png?alt=media&token=747e6c27-f745-4795-bdba-4a89f39d821b', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/image-list%2FtutHsos6T20250219062831.png?alt=media&token=747e6c27-f745-4795-bdba-4a89f39d821b', 'https://geekhack.org/index.php?topic=124529.0', 'QZDtWwGtWf', 'day', false, '#89b7c7'),
  ('1NzUNnHTn9U7LXrxC8fR', 'GMK', 'Coral', '2019-08-08', '2019-10-11', '2019-11-18', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/thumbs%2FgmkCoral.png?alt=media&token=d990cdec-d312-4f68-b211-96c8ab5c8573', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/image-list%2FgmkCoral.png?alt=media&token=d990cdec-d312-4f68-b211-96c8ab5c8573', 'https://geekhack.org/index.php?topic=102849', 'fsmfFT68Jf', 'day', true, '#f6564b'),
  ('1PUp40RoulDs8Ygm8MDJ', 'DCS', 'Convenience Store 40s', '2026-09-22', '2026-09-29', '2026-10-30', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/thumbs%2FdcsConvenienceStore40sT20260930050951.png?alt=media&token=39752eab-c9de-445a-9e7b-408d7dcba0a9', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/image-list%2FdcsConvenienceStore40sT20260930050951.png?alt=media&token=39752eab-c9de-445a-9e7b-408d7dcba0a9', 'https://keyatlas.io/projects/dcs-convie', 'AYFnNhb2FP', 'day', false, '#d3d9e2'),
  ('1Pbkhq4Va0IUVcjKGCMh', 'GMK', 'WoB Katakana', '2020-12-03', '2021-01-14', '2021-02-15', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/thumbs%2FgmkWoBKatakana.png?alt=media&token=f0773d4e-a671-4eae-a193-33c62839eca1', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/image-list%2FgmkWoBKatakana.png?alt=media&token=f0773d4e-a671-4eae-a193-33c62839eca1', 'https://geekhack.org/index.php?topic=110675.0', '2JjDAKjSc1', 'day', true, NULL),
  ('1QGGUFMSkn3LrcmyOMA1', 'IFK', 'Monochrome', '2021-03-05', '2021-03-05', '2021-03-19', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/thumbs%2FinfinikeyMonochromeT20210305232083.png?alt=media&token=fa162496-30ab-4a7f-8594-a5b9aaaaebce', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/image-list%2FinfinikeyMonochromeT20210305232083.png?alt=media&token=fa162496-30ab-4a7f-8594-a5b9aaaaebce', 'https://thekey.company/products/infinikey-monochrome-keycaps', 'huEX2YqIEr', 'day', true, '#985469'),
  ('1QoJiEQtsJoy5ZYqhkEV', 'GMK', 'Bread', '2020-04-25', '2020-07-01', '2020-08-01', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/thumbs%2FgmkBread.png?alt=media&token=5808859c-2c15-475e-87a1-f5bdaa373ce1', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/image-list%2FgmkBread.png?alt=media&token=5808859c-2c15-475e-87a1-f5bdaa373ce1', 'https://geekhack.org/index.php?topic=107200.0', 'vzi8yE2sp7', 'day', true, '#655544'),
  ('1VGqEgSWvJ9XrLsL9P0A', 'GMK', 'Evil Dolch', '2020-05-29', '2020-07-22', '2020-08-28', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/thumbs%2FgmkZoom.png?alt=media&token=98cf43b2-678c-4430-97a7-4d4343213b97', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/image-list%2FgmkZoom.png?alt=media&token=98cf43b2-678c-4430-97a7-4d4343213b97', 'https://geekhack.org/index.php?topic=107645.0', 'dMvDLEaxRM', 'day', true, '#ca4a59'),
  ('1XH0bVFN0s8iwAdm7ImC', 'GMK', '1965', '2026-02-12', NULL, NULL, 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/thumbs%2Fgmk1965T20260307001342.png?alt=media&token=824d155f-fd44-4331-a4ad-416d26d64d37', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/image-list%2Fgmk1965T20260307001342.png?alt=media&token=824d155f-fd44-4331-a4ad-416d26d64d37', 'https://ilumkb.com/products/ic-gmk-cyl-1965', 'L_G68On1T5', 'day', false, '#675e49'),
  ('1YUxbbnhfKYGo9rxPCSq', 'DCS', 'Cardio', '2024-08-28', NULL, NULL, 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/thumbs%2FdcsCardioT20240828215410.png?alt=media&token=ac18b62b-256f-415b-9e89-8223f5d1f4a2', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/image-list%2FdcsCardioT20240828215410.png?alt=media&token=ac18b62b-256f-415b-9e89-8223f5d1f4a2', 'https://geekhack.org/index.php?topic=123563.0', 'w1Xu-igs_K', 'day', false, '#cbca2d'),
  ('1YuSQFN8JpaaUUHfIZvy', 'Awekeys', 'Metal 10u Spacebars', '2024-12-03', '2025-02-12', '2025-02-20', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/thumbs%2FawekeysMetal10uSpacebarsT20250210172013.png?alt=media&token=90bcc329-009c-4839-99aa-716b60838aee', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/image-list%2FawekeysMetal10uSpacebarsT20250210172013.png?alt=media&token=90bcc329-009c-4839-99aa-716b60838aee', 'https://geekhack.org/index.php?topic=124077.0', '8HDvAb44H-', 'day', false, '#be9171'),
  ('1a0ZIAtlDzE9OyVOquvc', 'SA', 'Green Screen', '2015-09-27', '2018-07-01', '2018-07-31', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/thumbs%2FsaGreenScreenT20211020000356.png?alt=media&token=855a0dcd-96be-4b59-b6d0-bc22e76dae0f', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/image-list%2FsaGreenScreenT20211020000356.png?alt=media&token=855a0dcd-96be-4b59-b6d0-bc22e76dae0f', 'https://geekhack.org/index.php?topic=96469', 'EQLmCMNuzX', 'day', true, '#6c5a31'),
  ('1c9h3S6lUsC0VrIUyKPT', 'MTNU', '1976', '2026-12-01', '2026-12-04', '2027-01-01', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/thumbs%2Fmtnu1976T20261202063914.png?alt=media&token=321e9990-8293-434a-b63b-1dbeabaf13df', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/image-list%2Fmtnu1976T20261202063914.png?alt=media&token=321e9990-8293-434a-b63b-1dbeabaf13df', 'https://prototypist.net/products/gmk-mtnu-1976-keycap-set-coming-soon', '2rUuOXk4kR', 'day', false, '#594538'),
  ('1cOLkXJQaKvriwmUkupT', 'GMK', 'Keyboard & Co.', '2016-01-10', '2016-08-17', '2016-09-30', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/thumbs%2FgmkKeyboardCoT20240301005240.png?alt=media&token=f650028c-aa40-4f39-b7b2-8dcbe74f17c0', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/image-list%2FgmkKeyboardCoT20240301005240.png?alt=media&token=f650028c-aa40-4f39-b7b2-8dcbe74f17c0', 'https://geekhack.org/index.php?topic=84121', 'v3hRn4Xr33', 'day', true, '#15a099'),
  ('1czTYPRPk9QrNLJGEeaw', 'SWG', 'Classic Red', '2026-04-02', '2026-04-05', '2026-04-17', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/thumbs%2FswgClassicRedT20260408054613.png?alt=media&token=0ebc955d-a760-410c-a1a9-3476eba72088', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/image-list%2FswgClassicRedT20260408054613.png?alt=media&token=0ebc955d-a760-410c-a1a9-3476eba72088', 'https://www.swagkey.info/Classic-Red-321f75d536018064950eda8e8eacbd8e', 'dSbp874OyN', 'day', true, '#8f0e0f'),
  ('1emthWJaKKFaZOPqjsuM', 'MBK', 'Legend‡', '2021-01-15', '2021-01-15', '2021-02-15', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/thumbs%2FmbkChocLegends.png?alt=media&token=fa25783a-806c-4d52-885c-badd96178bef', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/image-list%2FmbkChocLegends.png?alt=media&token=fa25783a-806c-4d52-885c-badd96178bef', 'https://geekhack.org/index.php?topic=110682.0', 'JDz3tfx2Kt', 'day', true, '#7e858a'),
  ('1h9D8hcrfdMnXgI4vruA', 'SA', 'Skyriter', '2019-11-05', '2020-08-07', '2020-08-28', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/thumbs%2FsaSkyriterT20250303014933.png?alt=media&token=82f38f55-e3c7-4458-93be-7ed945fcedcf', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/image-list%2FsaSkyriterT20250303014933.png?alt=media&token=82f38f55-e3c7-4458-93be-7ed945fcedcf', 'https://geekhack.org/index.php?topic=107955', '3xvmuzQtYS', 'day', true, '#d9dee5'),
  ('1iHyoS0raowBOsadtuFa', 'JTK', '夜桜 NightSakura', '2020-07-27', '2020-11-05', '2020-11-25', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/thumbs%2FjtkNightSakura.png?alt=media&token=23d3cc5f-03d7-4efd-b231-d9acf8d5fd8c', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/image-list%2FjtkNightSakura.png?alt=media&token=23d3cc5f-03d7-4efd-b231-d9acf8d5fd8c', 'https://geekhack.org/index.php?topic=107748.0', 'fiumm6zEGb', 'day', true, '#292834'),
  ('1nZCGtKzgk52EGPi6UJa', 'IFK', 'Græn', '2020-03-23', '2020-04-03', '2020-05-03', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/thumbs%2FpbtGrN.png?alt=media&token=6d84e46a-d6a6-4919-935c-5ee570d29cfc', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/image-list%2FpbtGrN.png?alt=media&token=6d84e46a-d6a6-4919-935c-5ee570d29cfc', 'https://geekhack.org/index.php?topic=105452.0', 'tAn1dYS1Nd', 'day', true, '#cacac0'),
  ('1oBAVAUsbpDg27DS2ugi', 'DSA', 'Astrolokeys', '2019-09-05', '2019-09-05', '2019-10-01', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/thumbs%2FdsaAstrolokeysT20210815021044.png?alt=media&token=c85a7ce6-5eba-4a94-bc62-13b5f2d4ae8d', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/image-list%2FdsaAstrolokeysT20210815021044.png?alt=media&token=c85a7ce6-5eba-4a94-bc62-13b5f2d4ae8d', 'https://drop.com/buy/drop-dsa-astrolokeys-keycaps-by-sailorhg-and-cassidoo?mode=guest_open', 'JFHBE2hPDg', 'day', true, '#8b81bb'),
  ('1qqv3Mt23dN7r4hRbJmD', 'ePBT', 'Night Market', '2020-08-31', NULL, NULL, 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/thumbs%2FepbtNightMarket.png?alt=media&token=4b310e3c-af2c-4a0e-8895-7beee1ea56db', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/image-list%2FepbtNightMarket.png?alt=media&token=4b310e3c-af2c-4a0e-8895-7beee1ea56db', 'https://geekhack.org/index.php?topic=108405.0', 'FgGE8qUTzP', 'month', false, '#201e35'),
  ('1r3M4AAaoX5SrVa4r0yF', 'GMK', 'Jacque$', '2020-09-16', NULL, NULL, 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/thumbs%2FgmkJacque.png?alt=media&token=d5d0f8b3-60a7-4a57-87fd-4eee251e070d', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/image-list%2FgmkJacque.png?alt=media&token=d5d0f8b3-60a7-4a57-87fd-4eee251e070d', 'https://geekhack.org/index.php?topic=108640.0', '8DZLqbQWCe', 'month', false, '#dcb2bc'),
  ('1roTkiD7V6QlSWR84RDf', 'SWS', 'FAN U.C', '2026-05-06', NULL, NULL, 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/thumbs%2FdcsFanUcT20261014041837.png?alt=media&token=10bde934-9ddf-474b-aede-c26918f9ec5e', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/image-list%2FdcsFanUcT20261014041837.png?alt=media&token=10bde934-9ddf-474b-aede-c26918f9ec5e', 'https://keyatlas.io/projects/ic-sws-fan-uc', 'MClVVVxFeX', 'day', false, '#475a61'),
  ('1t49iHcNXtH3WUND6a1h', 'GMK', 'JAGS', '2021-03-01', '2021-07-24', '2021-08-24', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/thumbs%2FgmkJagsT20210301144163.png?alt=media&token=0968f966-8f71-411f-97d8-891d9d82578d', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/image-list%2FgmkJagsT20210301144163.png?alt=media&token=0968f966-8f71-411f-97d8-891d9d82578d', 'https://geekhack.org/index.php?topic=113937.0', 's5wC0ATAH3', 'day', true, '#a3acb7'),
  ('1vgWYnyy6914FvGgL5ax', 'SA', '1976', '2014-11-22', '2015-02-05', '2015-03-12', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/thumbs%2FsaR31976T20240905052602.png?alt=media&token=1d2acd11-e804-49ea-8509-7fdc5159bef2', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/image-list%2FsaR31976T20240905052602.png?alt=media&token=1d2acd11-e804-49ea-8509-7fdc5159bef2', 'https://geekhack.org/index.php?topic=65935.0', 'eGlFXrtx4b', 'day', true, '#e9411a'),
  ('1x3BabYOybVX5wBMRccN', 'GMK', 'WoB', '2017-04-04', '2018-09-07', '2018-10-07', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/thumbs%2FgmkWobT20240224235053.png?alt=media&token=251188ee-d16c-4b91-ba88-2f29f3a78ab1', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/image-list%2FgmkWobT20240224235053.png?alt=media&token=251188ee-d16c-4b91-ba88-2f29f3a78ab1', 'https://drop.com/buy/gmk-white-on-black-custom-keycap-set?mode=guest_open', '2Uqf5dM_QC', 'day', true, NULL),
  ('1yJZxRT84UrxXzKxBjwc', 'DSA', 'Otaku Kiibodo', '2015-05-20', '2015-10-18', '2015-11-18', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/thumbs%2FdsaOtakuKiibodoT20230504020037.png?alt=media&token=117f7fa2-dc74-49ac-a4a6-265b8786090c', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/image-list%2FdsaOtakuKiibodoT20230504020037.png?alt=media&token=117f7fa2-dc74-49ac-a4a6-265b8786090c', 'https://geekhack.org/index.php?topic=72086', '9CukTUQ3fw', 'day', false, '#8e7251'),
  ('1yhm3wZcsNt2xpBUKwdb', 'Cherry', 'Cities Steet', '2024-02-20', NULL, NULL, 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/thumbs%2FcherryCitiesSteetT20250123174324.png?alt=media&token=81394a68-7819-4d1b-89f5-b86773f8f3d5', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/image-list%2FcherryCitiesSteetT20250123174324.png?alt=media&token=81394a68-7819-4d1b-89f5-b86773f8f3d5', 'https://geekhack.org/index.php?topic=122516.0', 'p5ALC3JePT', 'day', false, '#8a0000'),
  ('1zpJmNGhQCiKT0YFTHOo', 'DCS', 'Input', '2021-11-29', '2022-02-10', '2022-03-10', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/thumbs%2FdcsInputT20220126000419.png?alt=media&token=206b8cf7-42ab-4f28-9b48-ac1f9bcd1f2d', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/image-list%2FdcsInputT20220126000419.png?alt=media&token=206b8cf7-42ab-4f28-9b48-ac1f9bcd1f2d', 'https://mechvault.net/products/dcs-input-40-keyboard-keycap-set', '0n8dqgKJGN', 'day', false, '#989ea2'),
  ('20Xb0Mkr3KrzZX4fueMI', 'DMK', 'Seven Elements Slime', '2024-07-05', '2024-07-10', '2024-07-31', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/thumbs%2FdmkSevenElementsSlimeT20240706191822.png?alt=media&token=b7d5c4af-ea58-4e31-b11f-523e5515e72d', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/image-list%2FdmkSevenElementsSlimeT20240706191822.png?alt=media&token=b7d5c4af-ea58-4e31-b11f-523e5515e72d', 'https://kprepublic.com/products/gb-hififox-x-domikey-seven-elements-slime-keycaps-abs-doubleshot-silk-screen-print-cherry-profile-semi-clear', '0n0y4ko5kS', 'day', true, '#7749d6'),
  ('21o8xlOiFXIkUNdrWcaP', 'PBS', 'Modern Abacus', '2025-05-02', '2025-05-16', '2025-06-15', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/thumbs%2FpbsModernAbacusT20260125004111.png?alt=media&token=7b8c076c-7d8e-49cd-a01a-f318085b4557', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/image-list%2FpbsModernAbacusT20260125004111.png?alt=media&token=7b8c076c-7d8e-49cd-a01a-f318085b4557', 'https://geekhack.org/index.php?topic=125120.0', '8VuRdalxdF', 'day', true, '#286973'),
  ('28xcRekpaInLjYReeLDE', 'MT3', 'WoB', '2020-10-21', '2020-10-21', '2020-11-16', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/thumbs%2Fmt3AbsWobT20221207014902.png?alt=media&token=dae75442-e49a-4be8-9f02-9ee81d0c057d', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/image-list%2Fmt3AbsWobT20221207014902.png?alt=media&token=dae75442-e49a-4be8-9f02-9ee81d0c057d', 'https://drop.com/buy/drop-mt3-white-on-black-keycap-set?mode=guest_open', 'faq3pNCLyL', 'day', true, NULL),
  ('2FHQfRe48jMArWbEwRar', 'GMK', 'Black & Gold', '2024-09-06', '2025-02-20', '2025-03-20', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/thumbs%2FgmkBlackGoldT20240920005818.png?alt=media&token=5b3ba10a-d71b-4e97-883b-5c5e375c1214', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/image-list%2FgmkBlackGoldT20240920005818.png?alt=media&token=5b3ba10a-d71b-4e97-883b-5c5e375c1214', 'https://geekhack.org/index.php?topic=124579.0', '63kBRVQ1XE', 'day', true, '#968242'),
  ('2IDSXBFzQhkbNkeBCoiY', 'GMK', 'Analog Dreams', '2019-04-06', '2019-11-01', '2019-11-30', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/thumbs%2FgmkAnalogDreams.png?alt=media&token=f42e3a5a-dd01-4be6-9a71-dc45d9892d7d', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/image-list%2FgmkAnalogDreams.png?alt=media&token=f42e3a5a-dd01-4be6-9a71-dc45d9892d7d', 'https://geekhack.org/index.php?topic=103200.0', 'G0GUbAwqI6', 'day', true, '#acaca2'),
  ('2IqgGeaH1DyynBCJjgCy', 'DSA', 'North', '2019-02-01', NULL, NULL, 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/thumbs%2FdsaNorthT20250410233633.png?alt=media&token=ec23c0e9-9bc6-45e3-bf49-c9627c62a0bd', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/image-list%2FdsaNorthT20250410233633.png?alt=media&token=ec23c0e9-9bc6-45e3-bf49-c9627c62a0bd', 'https://geekhack.org/index.php?topic=99231.0', 'e3dQq55sa2', 'day', false, '#1e75bd'),
  ('2JbKoBwpfO00QIze8BrC', 'WS', 'Orchid Strings', '2021-08-24', '2023-02-15', '2023-03-14', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/thumbs%2FwsOrchidStringsT20230215194339.png?alt=media&token=18bf13c4-e3ee-406f-b5b0-94df41b1f31f', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/image-list%2FwsOrchidStringsT20230215194339.png?alt=media&token=18bf13c4-e3ee-406f-b5b0-94df41b1f31f', 'https://geekhack.org/index.php?topic=119552.0', 'zeVfaeQjS2', 'day', true, '#261f31'),
  ('2JyYEXWQ32X5lSitbeJC', 'DCS', '9009', '2021-03-28', '2021-09-15', '2021-10-15', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/thumbs%2Fdcs9009T20210804142422.png?alt=media&token=51bbf090-328f-4e05-9d3c-6cafc84394c4', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/image-list%2Fdcs9009T20210804142422.png?alt=media&token=51bbf090-328f-4e05-9d3c-6cafc84394c4', 'https://geekhack.org/index.php?topic=114600.0', 'w78Bssypz1', 'day', true, '#3e4a55'),
  ('2KpD2mDISWj5ffYU2B2y', 'PBTfans', 'Poco', '2022-09-07', '2023-04-28', '2023-05-05', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/thumbs%2FpbtfansAbsPocoT20230429135702.png?alt=media&token=780bfe43-89fb-4f27-adcb-2bb5066d19f2', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/image-list%2FpbtfansAbsPocoT20230429135702.png?alt=media&token=780bfe43-89fb-4f27-adcb-2bb5066d19f2', 'https://kbdfans.com/collections/interest-checks/products/pbtfans-poco', 'lPdqqywwOe', 'day', true, '#c56f7b'),
  ('2MfItJ69aTv9PpvUgO0t', 'DCS', 'Greengul', '2026-04-10', '2026-04-10', '2026-05-10', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/thumbs%2FdcsGreengulT20260505020558.png?alt=media&token=a4543b5a-0ff9-442e-b36a-af161678d509', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/image-list%2FdcsGreengulT20260505020558.png?alt=media&token=a4543b5a-0ff9-442e-b36a-af161678d509', 'https://keyatlas.io/projects/dcs-greengul', 'ZUEqaKF8QI', 'day', false, '#1c2431'),
  ('2OK0Ppc7QwlqTFn2PyLc', 'GMK', 'nuSignal', '2026-10-31', NULL, NULL, 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/thumbs%2FgmkNusignalT20261031222913.png?alt=media&token=68c958d9-a9e7-4a70-a7fa-eebf824ae780', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/image-list%2FgmkNusignalT20261031222913.png?alt=media&token=68c958d9-a9e7-4a70-a7fa-eebf824ae780', 'https://geekhack.org/index.php?topic=127283.0', 'WlE8q2cI2A', 'day', false, '#2048b3'),
  ('2Oz8MpPxU2Z5NC1ejSZW', 'Cherry', 'Drama', '2024-04-08', NULL, NULL, 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/thumbs%2FcherryDramaT20240410002936.png?alt=media&token=339b1713-1a53-49a0-a8f5-a1f0159f1e06', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/image-list%2FcherryDramaT20240410002936.png?alt=media&token=339b1713-1a53-49a0-a8f5-a1f0159f1e06', 'https://geekhack.org/index.php?topic=122762', 'PmVFSrcfi9', 'day', false, '#3c3c4b'),
  ('2P7h8zqP7uosfax8zz3T', 'GMK', '³ (Cubed)', '2022-08-26', '2023-03-03', '2023-03-24', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/thumbs%2FgmkT20220903115332.png?alt=media&token=91e4686d-580b-419e-a0f3-7b129421a83f', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/image-list%2FgmkT20220903115332.png?alt=media&token=91e4686d-580b-419e-a0f3-7b129421a83f', 'https://geekhack.org/index.php?topic=119704.0', 'dqBEVAwqq8', 'day', true, '#7a64de'),
  ('2Rj5D2CA7U8JtT1z9vxp', 'IFK', 'Dark Cyrillic', '2020-07-02', '2020-10-09', '2020-10-23', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/thumbs%2FinfinikeyBlueCyrillic.png?alt=media&token=9853a13c-148c-407b-958e-66de2427254a', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/image-list%2FinfinikeyBlueCyrillic.png?alt=media&token=9853a13c-148c-407b-958e-66de2427254a', 'https://geekhack.org/index.php?topic=108989.0', 'dF8Mq4tbGn', 'day', true, '#377ec1'),
  ('2SAh9XZd8ZU72JvGYLoY', 'KAM', 'Wraith', '2018-08-30', '2020-01-27', '2020-02-28', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/thumbs%2FkamWraith.png?alt=media&token=0aacd4a2-31a6-40ca-adb2-b4eae895b709', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/image-list%2FkamWraith.png?alt=media&token=0aacd4a2-31a6-40ca-adb2-b4eae895b709', 'https://geekhack.org/index.php?topic=104405.0', 'fSkvU0kghz', 'day', true, '#457896'),
  ('2SnR6nbyUip3CiWXVMgz', 'GMK', 'Kanbara', '2021-04-17', NULL, NULL, 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/thumbs%2FgmkKanbaraT20210417195916.png?alt=media&token=b5d550d7-0966-43de-8b67-d3d4d70950c0', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/image-list%2FgmkKanbaraT20210417195916.png?alt=media&token=b5d550d7-0966-43de-8b67-d3d4d70950c0', 'https://geekhack.org/index.php?topic=112348.0', 'deUgTktUHC', 'month', false, '#a0a5ad'),
  ('2SwPC9AYw76T8nthDvaJ', 'PKaps', 'RGBEnglish', '2023-03-13', '2023-07-07', '2023-08-09', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/thumbs%2FpkapsRgbenglishT20230607232629.png?alt=media&token=0af52b9b-94e9-46a5-86a9-082951581c4e', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/image-list%2FpkapsRgbenglishT20230607232629.png?alt=media&token=0af52b9b-94e9-46a5-86a9-082951581c4e', 'https://geekhack.org/index.php?topic=120804', 'tYWnp5cacc', 'day', true, '#28738e'),
  ('2T9IGie1AOP5hSGBoNMx', 'GMK', 'Hammerhead', '2018-11-19', '2020-07-06', '2020-07-31', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/thumbs%2FgmkHammerhead.png?alt=media&token=56461402-d59c-4492-ab86-badbe5802534', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/image-list%2FgmkHammerhead.png?alt=media&token=56461402-d59c-4492-ab86-badbe5802534', 'https://geekhack.org/index.php?topic=101037.0', 'ngB8A_V8iV', 'day', true, '#1c2130'),
  ('2XrgyzIwNL4W2LgNQ4DV', 'PBTfans', 'Retro 100', '2023-04-10', '2024-01-31', '2024-02-29', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/thumbs%2FpbtfansRetro100T20230410163853.png?alt=media&token=490ef56b-ad29-4dc8-b798-e880163e8313', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/image-list%2FpbtfansRetro100T20230410163853.png?alt=media&token=490ef56b-ad29-4dc8-b798-e880163e8313', 'https://geekhack.org/index.php?topic=122324.0', 'LSNkI262Yn', 'day', true, '#94836c'),
  ('2aWNTqEXGNlz5mMRqPAW', 'GMK', 'Café', '2019-05-20', '2019-10-01', '2019-11-01', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/thumbs%2FgmkCafe.png?alt=media&token=5dbd0939-3dea-4b5e-9dd5-517186280090', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/image-list%2FgmkCafe.png?alt=media&token=5dbd0939-3dea-4b5e-9dd5-517186280090', 'https://geekhack.org/index.php?topic=102580.0', 'DIdZnqUUDW', 'day', true, '#828474'),
  ('2c6ioA8gHsUnJXyEJN7B', 'DMK', 'Inazuma', '2022-06-26', '2022-08-27', '2022-09-20', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/thumbs%2FdomikeyInazumaT20220627231218.png?alt=media&token=eab26bbc-bfb8-4dad-a04e-49ecb897a5ac', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/image-list%2FdomikeyInazumaT20220627231218.png?alt=media&token=eab26bbc-bfb8-4dad-a04e-49ecb897a5ac', 'https://geekhack.org/index.php?topic=118199.0', 'qeb0E7Mgi2', 'day', true, '#ac59e6'),
  ('2dFbRGmETNabISnLX2Du', 'DCS', 'Grass Valley 40s Addon', '2026-10-13', '2026-10-16', '2026-10-19', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/thumbs%2FdcsGrassValley40sAddonT20261015010620.png?alt=media&token=bb7c19b1-ddfb-4a81-941d-77ef10cd5a9b', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/image-list%2FdcsGrassValley40sAddonT20261015010620.png?alt=media&token=bb7c19b1-ddfb-4a81-941d-77ef10cd5a9b', 'https://keyatlas.io/projects/dcs-grass-valley-40s-addon', '7Yt3TluoVw', 'day', false, '#bfc4ca'),
  ('2eorUuIE1As34i5LzjEz', 'GMK', 'Trader', '2021-06-19', '2021-07-01', '2021-07-31', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/thumbs%2FgmkTraderT20210619080733.png?alt=media&token=2f36da5a-fd56-486b-83d6-8e7297aec379', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/image-list%2FgmkTraderT20210619080733.png?alt=media&token=2f36da5a-fd56-486b-83d6-8e7297aec379', 'https://mitormk.com/trader/', 'xdYilh0tpK', 'day', true, '#5d615a'),
  ('2eqGM58galTMLUv7prkD', 'KAP', 'Kind of Blue', '2025-07-02', NULL, NULL, 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/thumbs%2FkapKindOfBlueT20250917001151.png?alt=media&token=994f1074-ce41-48d1-b659-d6e07fd14e51', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/image-list%2FkapKindOfBlueT20250917001151.png?alt=media&token=994f1074-ce41-48d1-b659-d6e07fd14e51', 'https://www.instagram.com/p/DLoDGKmv6xs/?utm_source=ig_web_copy_link&igsh=MzRlODBiNWFlZA==', 'uvOWIPlxQI', 'day', false, '#be7b4f')
ON CONFLICT (id) DO NOTHING
RETURNING id
)
INSERT INTO seed_keysets SELECT id FROM inserted;

WITH inserted AS (
INSERT INTO public.keysets (
  id, profile, colorway, ic_date, gb_launch, gb_end, thumbnail, square_thumbnail, details,
  short_id, gb_launch_precision, shipped, seed_color, revision
)
VALUES
  ('0QxJkIT73eqc8lvisd3b', 'GMK', 'Burgundy', '2017-09-09', '2018-05-06', '2018-06-30', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/thumbs%2FgmkBurgundyR2T20230325003027.png?alt=media&token=488e70c9-c6a4-4da2-aa87-3da0a13c810b', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/image-list%2FgmkBurgundyR2T20230325003027.png?alt=media&token=488e70c9-c6a4-4da2-aa87-3da0a13c810b', 'https://geekhack.org/index.php?topic=95494.0', 'czmxzMiLS4', 'day', true, '#6b1f25', 'r2'),
  ('0YhfPET8gDXU8Pvk6wXJ', 'PBTfans', 'Rim', '2024-01-05', '2025-04-18', '2025-05-18', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/thumbs%2FpbtfansRimR2T20240107230144.png?alt=media&token=43c9e5e6-e461-4912-8a6a-d509a9c33ecd', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/image-list%2FpbtfansRimR2T20240107230144.png?alt=media&token=43c9e5e6-e461-4912-8a6a-d509a9c33ecd', 'https://kbdfans.com/collections/interest-checks/products/pbtfans-rim-r2', '9FIdJZ4hQc', 'day', true, '#ca4d5b', 'r2'),
  ('14Q703u69VkBakbEpgsk', 'DSA', '2077', '2021-08-13', '2021-08-13', '2021-09-13', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/thumbs%2Fdsa2077R2T20241008225436.png?alt=media&token=54df379c-8de1-4740-b093-50e7fdf23123', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/image-list%2Fdsa2077R2T20241008225436.png?alt=media&token=54df379c-8de1-4740-b093-50e7fdf23123', 'https://drop.com/buy/drop-glimy-dsa-2077-keycap-set?mode=guest_open', 'rd3F1LSzCe', 'day', true, '#81d8cf', 'r2'),
  ('1Mc7cwVP56sOhVABXDHH', 'GMK', 'Red Devils', '2025-03-24', '2026-09-15', '2026-10-09', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/thumbs%2FgmkRedDevilsR2T20260915180114.png?alt=media&token=3c3663e6-9e57-40b2-b515-75d041d38453', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/image-list%2FgmkRedDevilsR2T20260915180114.png?alt=media&token=3c3663e6-9e57-40b2-b515-75d041d38453', 'https://geekhack.org/index.php?topic=124695', 'IfQZ-Bs4ZZ', 'day', false, '#d11829', 'r2'),
  ('1MLl5vtvZJJGEPtINxKQ', 'SA', 'Pulse', '2018-03-07', '2018-04-09', '2018-04-29', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/thumbs%2FsaPulseR3T20250426204334.png?alt=media&token=1f11bd77-421e-4102-90fe-c8a0ee9b8c23', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/image-list%2FsaPulseR3T20250426204334.png?alt=media&token=1f11bd77-421e-4102-90fe-c8a0ee9b8c23', 'https://geekhack.org/index.php?topic=94427', '8kaMOpq1NP', 'day', true, '#3b586f', 'r3'),
  ('1rRu0ZG4ecTzIi6QUj9Q', 'DSA', 'Granite', '2014-08-10', '2014-08-24', '2014-08-28', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/thumbs%2FdsaGraniteT20240626214028.png?alt=media&token=2758fc1f-afc3-45b4-9b2d-db3fe21d32e0', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/image-list%2FdsaGraniteT20240626214028.png?alt=media&token=2758fc1f-afc3-45b4-9b2d-db3fe21d32e0', 'https://geekhack.org/index.php?topic=61612', 'HQnmf7YW43', 'day', true, '#24c588', 'r2'),
  ('2JqSdV9cOeaTGYBs0nmc', 'GMK', 'Rudy', '2021-09-04', '2021-10-01', '2021-11-01', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/thumbs%2FgmkRudyR2T20210904214817.png?alt=media&token=4ddca53b-182f-4285-86e6-403f3d4633c9', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/image-list%2FgmkRudyR2T20210904214817.png?alt=media&token=4ddca53b-182f-4285-86e6-403f3d4633c9', 'https://geekhack.org/index.php?topic=114814.0', 'oHREyuukeN', 'day', true, '#c5c2cc', 'r2'),
  ('2Y37S3dSBujYuGOypWix', 'PBTfans', 'Purpolch', '2022-04-18', '2023-08-11', '2023-08-18', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/thumbs%2FpbtfansPurpolchR2T20240108011123.png?alt=media&token=376b4d6e-2b4a-4565-bc04-3db3ab47dc3d', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/image-list%2FpbtfansPurpolchR2T20240108011123.png?alt=media&token=376b4d6e-2b4a-4565-bc04-3db3ab47dc3d', 'https://geekhack.org/index.php?topic=116954.0', '8QGIBh925y', 'day', true, '#646672', 'r2')
ON CONFLICT (id) DO NOTHING
RETURNING id
)
INSERT INTO seed_keysets SELECT id FROM inserted;

WITH inserted AS (
INSERT INTO public.keysets (
  id, profile, colorway, ic_date, gb_launch, gb_end, thumbnail, square_thumbnail, details,
  short_id, gb_launch_precision, shipped, seed_color, status_override
)
VALUES
  ('128eXodYENIm5nxEv6h6', 'DMK', 'Minty Fresh', '2021-04-27', '2022-08-15', '2022-09-15', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/thumbs%2FdomikeyMintyFreshT20220106204646.png?alt=media&token=6f55c3f0-7635-4a39-903f-a8714279ff7f', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/image-list%2FdomikeyMintyFreshT20220106204646.png?alt=media&token=6f55c3f0-7635-4a39-903f-a8714279ff7f', 'https://geekhack.org/index.php?topic=118097.0', 'B3QVT5EYuj', 'day', false, '#569471', 'canceled'),
  ('1v70D1x5E5uWu27cIT9t', 'KKB', 'Beige & Dolch', '2022-08-26', '2022-09-02', '2022-10-10', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/thumbs%2FkeykoboBeigeDolchT20220902174757.png?alt=media&token=40a088d1-74d1-4a4b-a3d9-8c503074dd97', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/image-list%2FkeykoboBeigeDolchT20220902174757.png?alt=media&token=40a088d1-74d1-4a4b-a3d9-8c503074dd97', 'https://geekhack.org/index.php?topic=118256.0', 'qqCTIYks9b', 'day', false, '#beb9a8', 'canceled'),
  ('2VlkSA8QVoergIJwLfjq', 'KCH', 'Blender Shortcut', '2025-03-01', '2025-03-01', '2025-04-01', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/thumbs%2FkchBlenderShortcutT20250306012116.png?alt=media&token=170c7d05-c6c3-4628-94d9-af202a7703fe', 'https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/image-list%2FkchBlenderShortcutT20250306012116.png?alt=media&token=170c7d05-c6c3-4628-94d9-af202a7703fe', 'https://geekhack.org/index.php?topic=124594.0', 'eQ4VIKpuXN', 'day', false, '#15111c', 'canceled')
ON CONFLICT (id) DO NOTHING
RETURNING id
)
INSERT INTO seed_keysets SELECT id FROM inserted;

-- The legacy `SA-R3` profile is SA with a uniform row 3 sculpt.
UPDATE public.keysets
SET sculpt = '3-3-3-3-3-3'
WHERE id = '1vgWYnyy6914FvGgL5ax' AND id IN (SELECT id FROM seed_keysets);

-- Legacy profiles and colourways such as `MT3 ABS` or `BoW PBT` name a
-- material, which is the keyset's.
UPDATE public.keysets
SET material = CASE id
      WHEN '05dHiREbja3lc06G9MGJ' THEN 'PBT'
      WHEN '1emthWJaKKFaZOPqjsuM' THEN 'PBT'
      WHEN '69o8VLk5bbnlrrfwcdta' THEN 'PBT'
      ELSE 'ABS'
    END
WHERE id IN (
  'VWjhVhoCysX3gxC9Itql',
  '69o8VLk5bbnlrrfwcdta',
  '05dHiREbja3lc06G9MGJ',
  '1emthWJaKKFaZOPqjsuM',
  '28xcRekpaInLjYReeLDE',
  '2KpD2mDISWj5ffYU2B2y'
)
AND id IN (SELECT id FROM seed_keysets);

INSERT INTO public.designs (designer_name, keyset_id)
SELECT seed.designer_name, seed.keyset_id
FROM (VALUES
  ('JSaintS', '05aMzw1MILWNcjI3etim'),
  ('Glove Studio', '05dHiREbja3lc06G9MGJ'),
  ('glubazoid', '06xpXj4KgpVGkwgtDSia'),
  ('tiengalaxy', '07fXd8iVADgb7PR1x0Tt'),
  ('Pachriksu', '0BNBDddHIbxKKq1cXet9'),
  ('Oblotzky', '0IKFUJo5N9ChMAyTNqQz'),
  ('RivieraS', '0LfGjYtTrXUEnbY4xw4k'),
  ('Momoka', '0MVkZqKOgL3ZH3tRUhj4'),
  ('aethernet', '0MZCFrr8skQDqiTtxwMP'),
  ('Hammerworks', '0O8WOX7MyOCS52QWfz3t'),
  ('Masje', '0OgZOn6jZvjNqKxHasNh'),
  ('LittleAad', '0Pg44Tx5RKb5u0v5DuM0'),
  ('cocobrais', '0QxJkIT73eqc8lvisd3b'),
  ('Zambumon', '0SliYkP1hQr5xIuiVffu'),
  ('Krelbit', '0TQOnqNkKJbSB2oxt7Ci'),
  ('SP People', '0UAT5jFqaezZR4jUGLqj'),
  ('sososoya', '0YhfPET8gDXU8Pvk6wXJ'),
  ('Rensuya', '0ZOkofM5RRywFC2xqbsd'),
  ('Drop', '0d8WQSJp0jn2YuaCpi8J'),
  ('KEI', '0eUY9j2pBCMjCsWlU879'),
  ('Drop', '0gjHEdoLH0eB0YLQG8Mz'),
  ('balance', '0m2g8rkTy1siq394aBa4'),
  ('hoq', '0mzsS4y0YETodQgbdsyP'),
  ('sGhost', '0oHYoO0eC82eFPUyGbDs'),
  ('Oblotzky', '0pUHAo8vCvTzgtdcHpmr'),
  ('DeltaKeyCo', '0x0BAASmTo6Zzj9H9iUA'),
  ('SxM Designs', '0zLTe4wdpAvtroHJmLwc'),
  ('shortdog6', '0zOg4Tm1qdJttRRacpO1'),
  ('Scucka', '10jzEB7VyghifbIOYl8i'),
  ('Lollipop', '10jzEB7VyghifbIOYl8i'),
  ('Swishy', '128eXodYENIm5nxEv6h6'),
  ('Fredington', '12FyWRhlsDAnO49U4Zrp'),
  ('Glimy', '14Q703u69VkBakbEpgsk'),
  ('SumJoy', '16xDAbawgSnvmeofZFSJ'),
  ('goju2506', '1CIPYwpODz6iOe1pEdsI'),
  ('KLXH', '1CP0i3aFdbUSxmQVWni4'),
  ('SenSitive Works', '1CP0i3aFdbUSxmQVWni4'),
  ('sherryton', '1H7ZPVdhnEBaRIMhPfpk'),
  ('Awekeys', '1JKjhQKJmO2D4T4jm19L'),
  ('MiTo', '1MLl5vtvZJJGEPtINxKQ'),
  ('Fredington', '1Mc7cwVP56sOhVABXDHH'),
  ('sososoya', '1NZATa3gXSZ8cpWyDlYx'),
  ('HoodrowThrillson', '1NzUNnHTn9U7LXrxC8fR'),
  ('Swear_Wolf', '1PUp40RoulDs8Ygm8MDJ'),
  ('Pachriksu', '1Pbkhq4Va0IUVcjKGCMh'),
  ('The Key Company', '1QGGUFMSkn3LrcmyOMA1'),
  ('GergWorst', '1QoJiEQtsJoy5ZYqhkEV'),
  ('S3LQ', '1VGqEgSWvJ9XrLsL9P0A'),
  ('thesiscamper', '1XH0bVFN0s8iwAdm7ImC'),
  ('Tanghus', '1YUxbbnhfKYGo9rxPCSq'),
  ('PulseForge', '1YuSQFN8JpaaUUHfIZvy'),
  ('admgc', '1a0ZIAtlDzE9OyVOquvc'),
  ('Harlw', '1a0ZIAtlDzE9OyVOquvc'),
  ('Oblotzky', '1a0ZIAtlDzE9OyVOquvc'),
  ('Engicoder', '1c9h3S6lUsC0VrIUyKPT'),
  ('switchnollie', '1cOLkXJQaKvriwmUkupT'),
  ('SwagKeys', '1czTYPRPk9QrNLJGEeaw'),
  ('tectonicplate', '1emthWJaKKFaZOPqjsuM'),
  ('cijanzen', '1h9D8hcrfdMnXgI4vruA'),
  ('Rifen', '1iHyoS0raowBOsadtuFa'),
  ('Langelandia', '1nZCGtKzgk52EGPi6UJa'),
  ('sailorhg', '1oBAVAUsbpDg27DS2ugi'),
  ('cassidoo', '1oBAVAUsbpDg27DS2ugi'),
  ('halocantkb', '1qqv3Mt23dN7r4hRbJmD'),
  ('packman86', '1r3M4AAaoX5SrVa4r0yF'),
  ('Matt3o', '1rRu0ZG4ecTzIi6QUj9Q'),
  ('Jr.Mars', '1roTkiD7V6QlSWR84RDf'),
  ('illusixn', '1t49iHcNXtH3WUND6a1h'),
  ('Mangas', '1v70D1x5E5uWu27cIT9t'),
  ('Engicoder', '1vgWYnyy6914FvGgL5ax'),
  ('Drop', '1x3BabYOybVX5wBMRccN'),
  ('Aaron Hong', '1yJZxRT84UrxXzKxBjwc'),
  ('Tim.TheNeonFrog', '1yhm3wZcsNt2xpBUKwdb'),
  ('projectcain', '1zpJmNGhQCiKT0YFTHOo'),
  ('HifiFox', '20Xb0Mkr3KrzZX4fueMI'),
  ('biip', '21o8xlOiFXIkUNdrWcaP'),
  ('Drop', '28xcRekpaInLjYReeLDE'),
  ('Boba.Types', '2FHQfRe48jMArWbEwRar'),
  ('pwade3', '2IDSXBFzQhkbNkeBCoiY'),
  ('alexbarb', '2IqgGeaH1DyynBCJjgCy'),
  ('Skeil', '2JbKoBwpfO00QIze8BrC'),
  ('Warrenified', '2JqSdV9cOeaTGYBs0nmc'),
  ('paulgali', '2JyYEXWQ32X5lSitbeJC'),
  ('Afresh', '2KpD2mDISWj5ffYU2B2y'),
  ('boku', '2MfItJ69aTv9PpvUgO0t'),
  ('bautcs', '2OK0Ppc7QwlqTFn2PyLc'),
  ('Click Clack', '2Oz8MpPxU2Z5NC1ejSZW'),
  ('MrBingo', '2P7h8zqP7uosfax8zz3T'),
  ('Wongstongs', '2Rj5D2CA7U8JtT1z9vxp'),
  ('biip', '2SAh9XZd8ZU72JvGYLoY'),
  ('Krelbit', '2SnR6nbyUip3CiWXVMgz'),
  ('Kokaloo', '2SwPC9AYw76T8nthDvaJ'),
  ('KeylabsKeycaps', '2T9IGie1AOP5hSGBoNMx'),
  ('BeesKeys', '2VlkSA8QVoergIJwLfjq'),
  ('Mars', '2XrgyzIwNL4W2LgNQ4DV'),
  ('Scott L', '2Y37S3dSBujYuGOypWix'),
  ('Langelandia', '2aWNTqEXGNlz5mMRqPAW'),
  ('iNKY', '2c6ioA8gHsUnJXyEJN7B'),
  ('obabo', '2dFbRGmETNabISnLX2Du'),
  ('MiTo', '2eorUuIE1As34i5LzjEz'),
  ('madmax13', '2eqGM58galTMLUv7prkD')
) AS seed(designer_name, keyset_id)
WHERE seed.keyset_id IN (SELECT id FROM seed_keysets)
ON CONFLICT (designer_name, keyset_id) DO NOTHING;

-- Every source listing for the sampled keysets, including vendor-specific end dates.
CREATE TEMP TABLE seed_listings ON COMMIT DROP AS
SELECT seed.keyset_id, seed.vendor_name, seed.url, seed.regions, seed.gb_end
FROM (
  VALUES
    ('0207tialbFK21qYCkra3', 'Cannon Keys', 'https://cannonkeys.com/collections/group-buy/products/gmk-wob-bow-icon-extension-kit', ARRAY['America']::text[], '2019-08-31'::date),
    ('0207tialbFK21qYCkra3', 'MyKeyboard', 'https://mykeyboard.eu/catalogue/gmk-bow-icon-extension-kit_1121/', ARRAY['Europe']::text[], '2019-08-31'::date),
    ('0207tialbFK21qYCkra3', 'KBDfans', 'https://kbdfans.com/collections/group-buy/products/gb-gmk-wob-bow-icon-extension-kit', ARRAY['Asia']::text[], '2019-08-31'::date),
    ('0207tialbFK21qYCkra3', 'Daily Clack', 'https://dailyclack.com/collections/keycaps/products/gmk-wob-bow-extension-kit', ARRAY['Oceania']::text[], '2019-08-31'::date),
    ('04DHyIn28RdoheV2RwR0', 'NovelKeys', 'https://novelkeys.xyz/collections/frontpage/products/gmk-sloth-gb', ARRAY['America']::text[], '2020-10-02'::date),
    ('04DHyIn28RdoheV2RwR0', 'DeskHero', 'https://www.deskhero.ca/products/gmk-sloth', ARRAY['Canada']::text[], '2020-10-02'::date),
    ('04DHyIn28RdoheV2RwR0', 'zFrontier', 'https://www.zfrontier.com/mch/oNZRRzyVdGqo', ARRAY['China']::text[], '2020-10-02'::date),
    ('04DHyIn28RdoheV2RwR0', 'MyKeyboard', 'https://mykeyboard.eu/catalogue/category/group-buys/gmk-sloth_337/', ARRAY['Europe']::text[], '2020-10-02'::date),
    ('04DHyIn28RdoheV2RwR0', 'Daily Clack', 'https://dailyclack.com/collections/group-buys/products/gmk-sloth', ARRAY['Oceania']::text[], '2020-10-02'::date),
    ('04DHyIn28RdoheV2RwR0', 'iLumKB', NULL, ARRAY['South East Asia']::text[], '2020-10-02'::date),
    ('04XVzmk6rQn58ihcVXF1', 'Drop', 'https://drop.com/buy/drop-mito-sa-laser-custom-keycap-set', ARRAY['Global']::text[], '2019-05-31'::date),
    ('05dHiREbja3lc06G9MGJ', 'KPRepublic', 'https://kprepublic.com/products/kpicpreic-domikey-x-glove-fading-dye-sub-cherry-profile-keycaps', ARRAY['Global']::text[], NULL::date),
    ('07fXd8iVADgb7PR1x0Tt', 'zFrontier', 'https://www.zfrontier.com/app/mch/l3Oe2vNPab8l', ARRAY['Global']::text[], '2022-07-18'::date),
    ('0BNBDddHIbxKKq1cXet9', 'Kono', 'https://kono.store/products/epbt-ivory', ARRAY['America']::text[], '2020-07-01'::date),
    ('0BNBDddHIbxKKq1cXet9', 'KBDfans', 'https://kbdfans.com/collections/interest-checks/products/ic-epbt-ivory-keycaps-set', ARRAY['Asia']::text[], '2020-07-01'::date),
    ('0BNBDddHIbxKKq1cXet9', 'DeskHero', 'https://www.deskhero.ca/products/epbt-ivory', ARRAY['Canada']::text[], '2020-07-01'::date),
    ('0BNBDddHIbxKKq1cXet9', 'MyKeyboard', 'https://mykeyboard.eu/catalogue/category/group-buys/epbt-ivory_293/', ARRAY['Europe']::text[], '2020-07-01'::date),
    ('0BNBDddHIbxKKq1cXet9', 'Daily Clack', 'https://dailyclack.com/collections/group-buys/products/epbt-ivory', ARRAY['Oceania']::text[], '2020-07-01'::date),
    ('0DUMr7B0I7PmPddsM3w8', 'BowlKeyboards', 'https://bowlkeyboards.com/collections/group-buy-preorder/products/gb-dcs-bowlblanks-downpayment', ARRAY['Global']::text[], '2025-08-10'::date),
    ('0DUMr7B0I7PmPddsM3w8', 'GEONWORKS', NULL, ARRAY['South Korea']::text[], '2025-08-10'::date),
    ('0DUMr7B0I7PmPddsM3w8', 'pantheonkeys', 'https://pantheonkeys.com/products/gb-dcs-bowl-blanks-singleshot-abs-keycaps', ARRAY['South East Asia']::text[], '2025-08-10'::date),
    ('0IKFUJo5N9ChMAyTNqQz', 'Divinikey', 'https://divinikey.com/products/swg-space-cadet-keycaps', ARRAY['America']::text[], '2026-11-12'::date),
    ('0IKFUJo5N9ChMAyTNqQz', 'Oblotzky Industries', 'https://oblotzky.industries/products/swg-cadet', ARRAY['Europe']::text[], '2026-11-12'::date),
    ('0IKFUJo5N9ChMAyTNqQz', 'proto[Typist]', 'https://prototypist.net/products/group-buy-swg-space-cadet', ARRAY['United Kingdom']::text[], '2026-11-12'::date),
    ('0IKFUJo5N9ChMAyTNqQz', 'KeyBay', 'https://keybay.tech/products/gb-swg-space-cadet', ARRAY['Canada']::text[], '2026-11-12'::date),
    ('0IKFUJo5N9ChMAyTNqQz', 'Mokb Store', 'https://mokbstore.com/swg-space-cadet-keycap-set', ARRAY['Vietnam']::text[], '2026-11-12'::date),
    ('0IKFUJo5N9ChMAyTNqQz', 'Aiglatson Studio', 'https://aiglatsonstudio.com/products/swg-space-cadet', ARRAY['Thailand']::text[], '2026-11-12'::date),
    ('0IKFUJo5N9ChMAyTNqQz', 'iLumKB', 'https://ilumkb.com/products/group-buy-swg-space-cadet', ARRAY['South East Asia']::text[], '2026-11-12'::date),
    ('0IKFUJo5N9ChMAyTNqQz', 'Keebz n Cables', 'https://www.keebzncables.com/products/swg-space-cadet', ARRAY['Oceania']::text[], '2026-11-12'::date),
    ('0IKFUJo5N9ChMAyTNqQz', 'Swagkeys (KR)', 'https://www.swagkey.kr/235/?idx=1957', ARRAY['South Korea']::text[], '2026-11-12'::date),
    ('0LfGjYtTrXUEnbY4xw4k', 'ELBoard', 'https://elboard.store/collections/frontpage/products/domikey-x-glove-studio-avostar-sa-abs-doubleshot-keycap-set', ARRAY['Global']::text[], '2021-06-30'::date),
    ('0MVkZqKOgL3ZH3tRUhj4', 'Flashquark', 'https://flashquark.com/product/momoka-sugar-orange-keycaps-group-buy/', ARRAY['Global']::text[], '2021-07-15'::date),
    ('0NnUd5J5t3NNWBvAi9bX', 'KBDfans', 'https://kbdfans.com/products/pbtfans-1984', ARRAY['Global']::text[], '2025-09-30'::date),
    ('0NnUd5J5t3NNWBvAi9bX', 'MechMods', 'https://www.mechmods.co.uk/products/pbtfans-1984', ARRAY['United Kingdom']::text[], '2025-09-30'::date),
    ('0NnUd5J5t3NNWBvAi9bX', 'GEONWORKS', NULL, ARRAY['South Korea']::text[], '2025-09-30'::date),
    ('0NnUd5J5t3NNWBvAi9bX', 'Keygem', 'https://keygem.com/products/pbtfans-1984-r2-pre-order', ARRAY['Europe', 'Germany']::text[], '2025-09-30'::date),
    ('0NnUd5J5t3NNWBvAi9bX', 'Maxgaming', NULL, ARRAY['South East Asia']::text[], '2025-09-30'::date),
    ('0NnUd5J5t3NNWBvAi9bX', 'Divinikey', 'https://divinikey.com/products/pbtfans-1984-keycaps', ARRAY['America']::text[], '2025-09-30'::date),
    ('0NnUd5J5t3NNWBvAi9bX', 'Unikeys', NULL, ARRAY['Canada']::text[], '2025-09-30'::date),
    ('0O8WOX7MyOCS52QWfz3t', 'Drop', 'https://drop.com/buy/hammerworks-crp-pbt-dye-subbed-keycap-set', ARRAY['Global']::text[], '2020-06-20'::date),
    ('0Pg44Tx5RKb5u0v5DuM0', 'Vala Supply', 'https://vala.supply/products/gmk-panda', ARRAY['America']::text[], '2021-11-23'::date),
    ('0Pg44Tx5RKb5u0v5DuM0', 'Ashkeebs', 'https://www.ashkeebs.com/product/gmk-panda-keycaps/', ARRAY['Canada']::text[], '2021-11-23'::date),
    ('0Pg44Tx5RKb5u0v5DuM0', 'CandyKeys', 'https://candykeys.com/group-buys/gmk-panda', ARRAY['Europe']::text[], '2021-11-23'::date),
    ('0Pg44Tx5RKb5u0v5DuM0', 'proto[Typist]', 'https://prototypist.net/collections/live-group-buys/products/group-buy-gmk-panda', ARRAY['United Kingdom']::text[], '2021-11-23'::date),
    ('0Pg44Tx5RKb5u0v5DuM0', 'SwitchKeys', 'https://www.switchkeys.com.au/products/gmk-panda-group-buy', ARRAY['Oceania']::text[], '2021-11-23'::date),
    ('0Pg44Tx5RKb5u0v5DuM0', 'zFrontier', 'https://www.zfrontier.com/app/mch/BpVxweVJ896l', ARRAY['China']::text[], '2021-11-23'::date),
    ('0Pg44Tx5RKb5u0v5DuM0', 'Swagkeys', 'https://swagkeys.com/collections/group-buys-1/products/gb-gmk-panda', ARRAY['South Korea']::text[], '2021-11-23'::date),
    ('0Pg44Tx5RKb5u0v5DuM0', 'iLumKB', 'https://ilumkb.com/collections/live/products/gmk-panda', ARRAY['South East Asia']::text[], '2021-11-23'::date),
    ('0Pg44Tx5RKb5u0v5DuM0', 'Rectangles', 'https://rectangles.store/collections/group-buys/products/group-buy-gmk-panda', ARRAY['India']::text[], '2021-11-23'::date),
    ('0Pg44Tx5RKb5u0v5DuM0', 'zFrontier', 'https://en.zfrontier.com/products/gmk-panda', ARRAY['Asia']::text[], '2021-11-23'::date),
    ('0QxJkIT73eqc8lvisd3b', 'Mekibo', NULL, ARRAY['America']::text[], '2018-06-30'::date),
    ('0QxJkIT73eqc8lvisd3b', 'CandyKeys', NULL, ARRAY['Europe']::text[], '2018-06-30'::date),
    ('0QxJkIT73eqc8lvisd3b', 'zFrontier', 'https://www.zfrontier.com/app/mch/l3LAA34LzE6o', ARRAY['China']::text[], '2018-06-30'::date),
    ('0QxJkIT73eqc8lvisd3b', 'KBDlab', 'https://kbdlab.co.kr/index.php?document_srl=5209653&mid=board_gb_do', ARRAY['South Korea']::text[], '2018-06-30'::date),
    ('0QxJkIT73eqc8lvisd3b', 'zFrontier', NULL, ARRAY['Asia']::text[], '2018-06-30'::date),
    ('0QxJkIT73eqc8lvisd3b', 'cocobrais', 'https://goo.gl/forms/eIyPmFgX5ZCG27C42', ARRAY['Global']::text[], '2018-06-30'::date),
    ('0TQOnqNkKJbSB2oxt7Ci', 'Switchmod', 'https://switchmod.net/products/gmk-vamp-keycap-set-gb', ARRAY['America']::text[], '2022-12-02'::date),
    ('0TQOnqNkKJbSB2oxt7Ci', 'Oblotzky Industries', 'https://oblotzky.industries/products/gmk-vamp', ARRAY['Europe']::text[], '2022-12-02'::date),
    ('0TQOnqNkKJbSB2oxt7Ci', 'DeskHero', 'https://www.deskhero.ca/collections/open-group-buys/products/gmk-vamp', ARRAY['Canada']::text[], '2022-12-02'::date),
    ('0TQOnqNkKJbSB2oxt7Ci', 'Daily Clack', 'https://dailyclack.com/products/gmk-vamp', ARRAY['Oceania']::text[], '2022-12-02'::date),
    ('0TQOnqNkKJbSB2oxt7Ci', 'iLumKB', 'https://ilumkb.com/products/group-buy-gmk-vamp/', ARRAY['South East Asia']::text[], '2022-12-02'::date),
    ('0TQOnqNkKJbSB2oxt7Ci', 'proto[Typist]', 'https://prototypist.net/collections/live-group-buys/products/group-buy-gmk-vamp', ARRAY['United Kingdom']::text[], '2022-12-02'::date),
    ('0TQOnqNkKJbSB2oxt7Ci', 'Swagkeys', 'https://swagkeys.com/products/gb-gmk-vamp', ARRAY['South Korea']::text[], '2022-12-02'::date),
    ('0TQOnqNkKJbSB2oxt7Ci', 'zFrontier', 'https://www.zfrontier.com/app/mch/1Jp33nk8qxno', ARRAY['China']::text[], '2022-12-02'::date),
    ('0TQOnqNkKJbSB2oxt7Ci', 'zFrontier', 'https://en.zfrontier.com/collections/groupbuy/products/gmk-vamp', ARRAY['Asia']::text[], '2022-12-02'::date),
    ('0UAT5jFqaezZR4jUGLqj', 'Kono', 'https://kono.store/collections/all-products-list/products/gmk-storm', ARRAY['America']::text[], '2021-02-12'::date),
    ('0UAT5jFqaezZR4jUGLqj', 'iLumKB', 'https://ilumkb.com/collections/groupbuy/products/gb-gmk-storm', ARRAY['Asia']::text[], '2021-02-12'::date),
    ('0UAT5jFqaezZR4jUGLqj', 'DeskHero', 'https://www.deskhero.ca/products/gmk-storm', ARRAY['Canada']::text[], '2021-02-12'::date),
    ('0UAT5jFqaezZR4jUGLqj', 'zFrontier', 'https://www.zfrontier.com/app/mch/1j4QLq64EPeo', ARRAY['China']::text[], '2021-02-12'::date),
    ('0UAT5jFqaezZR4jUGLqj', 'MyKeyboard', 'https://mykeyboard.eu/catalogue/category/group-buys/gmk-storm_396/', ARRAY['Europe']::text[], '2021-02-12'::date),
    ('0UAT5jFqaezZR4jUGLqj', 'Daily Clack', 'https://dailyclack.com/collections/group-buys/products/gmk-storm', ARRAY['Oceania']::text[], '2021-02-12'::date),
    ('0YhfPET8gDXU8Pvk6wXJ', 'KBDfans', 'https://kbdfans.com/products/pbtfans-rim-r2', ARRAY['Global']::text[], '2025-05-18'::date),
    ('0YhfPET8gDXU8Pvk6wXJ', 'GEONWORKS', NULL, ARRAY['South Korea']::text[], '2025-05-18'::date),
    ('0YhfPET8gDXU8Pvk6wXJ', 'Divinikey', 'https://divinikey.com/products/pbtfans-rim-r2-keycaps', ARRAY['America']::text[], '2025-05-18'::date),
    ('0YhfPET8gDXU8Pvk6wXJ', 'MechMods', 'https://www.mechmods.co.uk/products/pre-order-pbtfans-rim-r2', ARRAY['United Kingdom']::text[], '2025-05-18'::date),
    ('0YhfPET8gDXU8Pvk6wXJ', 'Keygem', 'https://keygem.com/products/pbtfans-rim-r2-pre-order', ARRAY['Europe']::text[], '2025-05-18'::date),
    ('0ZOkofM5RRywFC2xqbsd', 'Omnitype', 'https://dixiemech.com/gmkterra', ARRAY['America']::text[], '2019-12-01'::date),
    ('0ZOkofM5RRywFC2xqbsd', 'iLumKB', 'https://ilumkb.com/collections/groupbuy/products/group-buy-gmk-terra', ARRAY['Asia']::text[], '2019-12-01'::date),
    ('0ZOkofM5RRywFC2xqbsd', 'MyKeyboard', 'https://mykeyboard.eu/catalogue/category/group-buys/gmk-terra_216/', ARRAY['Europe']::text[], '2019-12-01'::date),
    ('0ZOkofM5RRywFC2xqbsd', 'Daily Clack', 'https://dailyclack.com/collections/group-buys/products/gmk-terra', ARRAY['Oceania']::text[], '2019-12-01'::date),
    ('0d8WQSJp0jn2YuaCpi8J', 'Drop', 'https://drop.com/buy/drop-dcx-green-marble-keycap-set', ARRAY['Global']::text[], '2024-10-31'::date),
    ('0eUY9j2pBCMjCsWlU879', 'Divinikey', 'https://divinikey.com/collections/keykobo/products/keykobo-soju-keycaps', ARRAY['America']::text[], '2025-04-23'::date),
    ('0eUY9j2pBCMjCsWlU879', 'Unikeys', 'https://unikeyboards.com/en-hk/products/keykobo-soju-abs-double-shot-keycap-set', ARRAY['Canada']::text[], '2025-04-23'::date),
    ('0eUY9j2pBCMjCsWlU879', 'PNKeyboard', NULL, ARRAY['China', 'Taiwan']::text[], '2025-04-23'::date),
    ('0eUY9j2pBCMjCsWlU879', 'Ktechs', 'https://ktechs.store/products/keykobo-soju-blue', ARRAY['Singapore']::text[], '2025-04-23'::date),
    ('0eUY9j2pBCMjCsWlU879', 'Taobao', 'https://e.tb.cn/h.TxTmthMtiG5GUpd?tk=HtAHeNxY4T8', ARRAY['Global']::text[], '2025-04-23'::date),
    ('0eUY9j2pBCMjCsWlU879', 'KBDfans', 'https://kbdfans.com/products/keykobo-soju-r2', ARRAY['China']::text[], '2025-04-23'::date),
    ('0eUY9j2pBCMjCsWlU879', 'zFrontier', NULL, ARRAY['China']::text[], '2025-04-23'::date),
    ('0eUY9j2pBCMjCsWlU879', 'Keykobo', 'https://www.keykobo.com/products/in-stock-keykobo-soju', ARRAY['China']::text[], '2025-04-23'::date),
    ('0gjHEdoLH0eB0YLQG8Mz', 'Drop', NULL, ARRAY['Global']::text[], NULL::date),
    ('0m2g8rkTy1siq394aBa4', 'KBDfans', 'https://kbdfans.com/collections/interest-checks/products/pbtfans-astraeus', ARRAY['Global']::text[], '2026-06-22'::date),
    ('0m2g8rkTy1siq394aBa4', 'Divinikey', 'https://divinikey.com/collections/coming-soon/products/pbtfans-astraeus-keycaps', ARRAY['America']::text[], '2026-06-22'::date),
    ('0m2g8rkTy1siq394aBa4', 'Inputgear.de', 'https://inputgear.com/products/pbtfans-astraeus-keycap-set', ARRAY['Europe']::text[], '2026-06-22'::date),
    ('0m2g8rkTy1siq394aBa4', 'MechMods', NULL, ARRAY['United Kingdom']::text[], '2026-06-22'::date),
    ('0m2g8rkTy1siq394aBa4', 'DeskHero', 'https://www.deskhero.ca/products/gmk-cyl-astraeus-keycaps', ARRAY['Canada']::text[], '2026-06-22'::date),
    ('0mzsS4y0YETodQgbdsyP', 'zFrontier', 'https://www.zfrontier.com/app/mch/l3nWAJXvePp1', ARRAY['Asia']::text[], '2019-03-04'::date),
    ('0pUHAo8vCvTzgtdcHpmr', 'Drop', 'https://drop.com/buy/massdrop-x-oblotzky-gmk-space-cadet-keycap-set?mode=guest_open', ARRAY['Global']::text[], '2018-08-31'::date),
    ('0pUHAo8vCvTzgtdcHpmr', 'zFrontier', 'https://www.zfrontier.com/m/4278', ARRAY['China']::text[], '2018-08-31'::date),
    ('0x0BAASmTo6Zzj9H9iUA', 'BowlKeyboards', 'https://bowlkeyboards.com/products/gb-gmk-liminal', ARRAY['America']::text[], '2026-12-15'::date),
    ('0x0BAASmTo6Zzj9H9iUA', 'DeltaKeyCo', 'https://deltakeyco.com/products/gmk-cyl-liminal-group-buy', ARRAY['Europe']::text[], '2026-12-15'::date),
    ('0x0BAASmTo6Zzj9H9iUA', 'proto[Typist]', 'https://prototypist.net/products/gmk-cyl-liminal-keycap-set-group-buy', ARRAY['United Kingdom']::text[], '2026-12-15'::date),
    ('0x0BAASmTo6Zzj9H9iUA', 'KeyBay', 'https://keybay.tech/products/gb-gmk-cyl-liminal', ARRAY['Canada']::text[], '2026-12-15'::date),
    ('0x0BAASmTo6Zzj9H9iUA', 'pantheonkeys', 'https://pantheonkeys.com/products/gb-gmk-cyl-liminal-abs-keycap-set', ARRAY['South East Asia']::text[], '2026-12-15'::date),
    ('0x0BAASmTo6Zzj9H9iUA', 'Aiglatson Studio', 'https://aiglatsonstudio.com/products/gmk-luminal', ARRAY['Thailand']::text[], '2026-12-15'::date),
    ('0x0BAASmTo6Zzj9H9iUA', 'Swagkeys', 'https://swagkeys.com/products/group-buy-gmk-cyl-liminal', ARRAY['South Korea']::text[], '2026-12-15'::date),
    ('0x0BAASmTo6Zzj9H9iUA', 'Typist Club', NULL, ARRAY['China']::text[], '2026-12-15'::date),
    ('0x0BAASmTo6Zzj9H9iUA', 'GMK', 'https://www.gmk.net/shop/en/gmk-cyl-liminal-keycaps/gmk10151.1', ARRAY['Global']::text[], '2026-12-15'::date),
    ('0x0BAASmTo6Zzj9H9iUA', 'Swagkeys (KR)', 'https://www.swagkey.kr/1733221419/?idx=1982', ARRAY['South Korea']::text[], '2026-12-15'::date),
    ('0zLTe4wdpAvtroHJmLwc', 'Omnitype', NULL, ARRAY['America']::text[], NULL::date),
    ('0zLTe4wdpAvtroHJmLwc', 'Oblotzky Industries', NULL, ARRAY['Europe']::text[], NULL::date),
    ('0zLTe4wdpAvtroHJmLwc', 'KBDfans', 'https://kbdfans.com/collections/interest-checks/products/gmk-cyl-nightowl', ARRAY['China']::text[], NULL::date),
    ('0zLTe4wdpAvtroHJmLwc', 'SxM Designs', NULL, ARRAY['Global']::text[], NULL::date),
    ('128eXodYENIm5nxEv6h6', 'Cannon Keys', 'https://cannonkeys.com/products/gb-dmk-minty-fresh', ARRAY['America']::text[], '2022-09-15'::date),
    ('128eXodYENIm5nxEv6h6', 'Keygem', 'https://keygem.store/products/group-buy-dmk-minty-fresh', ARRAY['Europe']::text[], '2022-09-15'::date),
    ('128eXodYENIm5nxEv6h6', 'Protozoa Studio', 'https://protozoa.studio/collections/group-buys-keysets/products/dmk-minty-fresh-by-swishy', ARRAY['United Kingdom']::text[], '2022-09-15'::date),
    ('128eXodYENIm5nxEv6h6', 'Custom KBD', 'https://customkbd.com/products/dmk-minty-fresh', ARRAY['Oceania']::text[], '2022-09-15'::date),
    ('128eXodYENIm5nxEv6h6', 'HEX Keyboards', 'https://hexkeyboards.com/collections/group-buys/products/dmk-minty-fresh', ARRAY['South East Asia']::text[], '2022-09-15'::date),
    ('128eXodYENIm5nxEv6h6', 'zFrontier', 'https://www.zfrontier.com/app/mch/lrDNQWyb3e7B', ARRAY['China']::text[], '2022-09-15'::date),
    ('128eXodYENIm5nxEv6h6', 'Swagkeys', 'https://swagkeys.com/collections/group-buys-1/products/gb-dmk-minty-fresh', ARRAY['South Korea']::text[], '2022-09-15'::date),
    ('14Q703u69VkBakbEpgsk', 'Drop', 'https://drop.com/buy/drop-glimy-dsa-2077-keycap-set?mode=guest_open', ARRAY['Global']::text[], '2021-09-13'::date),
    ('16xDAbawgSnvmeofZFSJ', 'KBDfans', 'https://kbdfans.com/collections/interest-checks/products/gmk-cyl-icon-beige', ARRAY['Global']::text[], NULL::date),
    ('16xDAbawgSnvmeofZFSJ', 'Daily Clack', NULL, ARRAY['Oceania']::text[], NULL::date),
    ('16xDAbawgSnvmeofZFSJ', 'iLumKB', NULL, ARRAY['South East Asia']::text[], NULL::date),
    ('1CIPYwpODz6iOe1pEdsI', 'NLandkeys', NULL, ARRAY['China']::text[], NULL::date),
    ('1CIPYwpODz6iOe1pEdsI', 'Ktechs', NULL, ARRAY['South East Asia']::text[], NULL::date),
    ('1CIPYwpODz6iOe1pEdsI', 'The Keebs Store', NULL, ARRAY['Vietnam']::text[], NULL::date),
    ('1CIPYwpODz6iOe1pEdsI', 'Keygem', NULL, ARRAY['Europe']::text[], NULL::date),
    ('1CIPYwpODz6iOe1pEdsI', 'All Caps', NULL, ARRAY['Oceania']::text[], NULL::date),
    ('1CP0i3aFdbUSxmQVWni4', 'Jr.Mars', NULL, ARRAY['China']::text[], '2024-11-04'::date),
    ('1CP0i3aFdbUSxmQVWni4', 'PNKeyboard', NULL, ARRAY['Taiwan']::text[], '2024-11-04'::date),
    ('1CP0i3aFdbUSxmQVWni4', 'SerpentKeys', 'https://www.serpentkeys.co.uk/products/kkb-bloom-keycap-set', ARRAY['United Kingdom']::text[], '2024-11-04'::date),
    ('1CP0i3aFdbUSxmQVWni4', 'Oblotzky Industries', NULL, ARRAY['Europe']::text[], '2024-11-04'::date),
    ('1CP0i3aFdbUSxmQVWni4', 'GEONWORKS', NULL, ARRAY['South Korea']::text[], '2024-11-04'::date),
    ('1CP0i3aFdbUSxmQVWni4', 'Aiglatson Studio', 'https://aiglatsonstudio.com/products/gb-keykobo-bloom', ARRAY['Thailand']::text[], '2024-11-04'::date),
    ('1CP0i3aFdbUSxmQVWni4', 'Ktechs', 'https://ktechs.store/products/keykobo-bloom-keycap-set', ARRAY['Singapore']::text[], '2024-11-04'::date),
    ('1CP0i3aFdbUSxmQVWni4', 'Unikeys', 'https://unikeyboards.com/products/keykobo-bloom-abs-double-shot-keycap-set', ARRAY['Canada']::text[], '2024-11-04'::date),
    ('1CP0i3aFdbUSxmQVWni4', 'Keebz n Cables', NULL, ARRAY['Oceania']::text[], '2024-11-04'::date),
    ('1CP0i3aFdbUSxmQVWni4', 'Divinikey', 'https://divinikey.com/products/keykobo-bloom-keycap-set', ARRAY['America']::text[], '2024-11-04'::date),
    ('1CP0i3aFdbUSxmQVWni4', 'Deskesthe', 'https://deskesthe.com/products/key-kobo-bloom-keycap', ARRAY['Japan']::text[], '2024-11-04'::date),
    ('1CP0i3aFdbUSxmQVWni4', 'Mechaland', 'https://mechaland.id/products/group-buy-keykobo-bloom', ARRAY['Indonesia']::text[], '2024-11-04'::date),
    ('1CP0i3aFdbUSxmQVWni4', 'Keygem', 'https://keygem.com/products/keykobo-bloom-keycaps-group-buy', ARRAY['Europe']::text[], '2024-11-04'::date),
    ('1CP0i3aFdbUSxmQVWni4', 'Cafege', 'https://cafege.com.au/products/pre-order-kkb-bloom', ARRAY['Oceania']::text[], '2024-11-04'::date),
    ('1CP0i3aFdbUSxmQVWni4', 'Mokb Store', 'https://mokbstore.com/key-kobo-bloom-keycap-set', ARRAY['Vietnam']::text[], '2024-11-04'::date),
    ('1H7ZPVdhnEBaRIMhPfpk', 'Originative', NULL, ARRAY['Global']::text[], '2017-01-13'::date),
    ('1JKjhQKJmO2D4T4jm19L', 'proto[Typist]', 'https://prototypist.net/products/awekeys-rgb-shine-through-metal-keycaps-1', ARRAY['United Kingdom']::text[], '2026-11-19'::date),
    ('1JKjhQKJmO2D4T4jm19L', 'Coffeekeys', 'https://coffeekeys.eu/it-us/products/group-buy-awekeys-rgb-shine-through-metal-keycaps', ARRAY['Europe', 'Italy']::text[], '2026-11-19'::date),
    ('1JKjhQKJmO2D4T4jm19L', 'Awekeys', 'https://awekeys.com/pages/awekeys-rgb-shinethrough-metal-keycaps-set', ARRAY['Global']::text[], '2026-11-19'::date),
    ('1JKjhQKJmO2D4T4jm19L', 'ClickClack', 'https://clickclack.io/products/gb-awekeys-rgb-shine-through-metal-keycaps', ARRAY['America']::text[], '2026-11-19'::date),
    ('1MLl5vtvZJJGEPtINxKQ', 'Drop', 'https://drop.com/buy/pulse-sa-keycap-set?mode=guest_open', ARRAY['Global']::text[], '2018-04-29'::date),
    ('1Mc7cwVP56sOhVABXDHH', 'Omnitype', 'https://omnitype.com/products/gmk-red-devils-keycaps', ARRAY['America']::text[], '2026-10-09'::date),
    ('1Mc7cwVP56sOhVABXDHH', 'proto[Typist]', 'https://prototypist.net/products/group-buy-gmk-cyl-red-devils', ARRAY['United Kingdom']::text[], '2026-10-09'::date),
    ('1Mc7cwVP56sOhVABXDHH', 'GMK', 'https://www.gmk.net/shop/en/gmk-cyl-red-devils-r2-keycaps/gmk10133.1', ARRAY['Global']::text[], '2026-10-09'::date),
    ('1Mc7cwVP56sOhVABXDHH', 'DeskHero', 'https://www.deskhero.ca/products/gmk-cyl-red-devils-keycaps', ARRAY['Canada']::text[], '2026-10-14'::date),
    ('1Mc7cwVP56sOhVABXDHH', 'Oblotzky Industries', 'https://oblotzky.industries/products/gmk-cyl-red-devils-r2', ARRAY['Europe']::text[], '2026-10-12'::date),
    ('1Mc7cwVP56sOhVABXDHH', 'GEONWORKS', 'https://geon.works/products/group-buy-gmk-cyl-red-devil', ARRAY['South Korea']::text[], '2026-10-09'::date),
    ('1Mc7cwVP56sOhVABXDHH', 'KBDfans', 'https://kbdfans.com/products/gmk-red-devils', ARRAY['China']::text[], '2026-10-09'::date),
    ('1Mc7cwVP56sOhVABXDHH', 'iLumKB', 'https://ilumkb.com/products/group-buy-gmk-cyl-red-devils', ARRAY['South East Asia']::text[], '2026-10-09'::date),
    ('1Mc7cwVP56sOhVABXDHH', 'Keebz n Cables', 'https://www.keebzncables.com/products/gmk-red-devil-r2', ARRAY['Oceania']::text[], '2026-10-09'::date),
    ('1Mc7cwVP56sOhVABXDHH', 'Aiglatson Studio', 'https://aiglatsonstudio.com/products/gb-%E0%B8%84%E0%B8%B5%E0%B8%A2%E0%B9%8C%E0%B9%81%E0%B8%84%E0%B8%9B-gmk-cyl-red-devils', ARRAY['Thailand']::text[], '2026-10-09'::date),
    ('1NzUNnHTn9U7LXrxC8fR', 'Mekibo', 'http://txkeyboards.com/en/shop/keysets/gmk-coral-us-only-detail', ARRAY['America']::text[], '2019-11-18'::date),
    ('1NzUNnHTn9U7LXrxC8fR', 'MyKeyboard', 'https://mykeyboard.eu/catalogue/category/group-buys/gmk-coral_202/', ARRAY['Europe']::text[], '2019-11-18'::date),
    ('1NzUNnHTn9U7LXrxC8fR', 'Daily Clack', 'https://dailyclack.com/products/gmk-coral', ARRAY['Oceania']::text[], '2019-11-18'::date),
    ('1PUp40RoulDs8Ygm8MDJ', 'SaberKeebs', 'https://saberkeebs.com/products/group-buy-dcs-convenience-store', ARRAY['America', 'Global']::text[], '2026-10-30'::date),
    ('1PUp40RoulDs8Ygm8MDJ', 'Typist Club', NULL, ARRAY['China']::text[], '2026-10-30'::date),
    ('1Pbkhq4Va0IUVcjKGCMh', 'Drop', 'https://drop.com/buy/drop-gmk-white-on-black-katakana-custom-keycap-set', ARRAY['Global']::text[], '2021-02-15'::date),
    ('1QGGUFMSkn3LrcmyOMA1', 'The Key Company', 'https://thekey.company/products/infinikey-monochrome-keycaps', ARRAY['America']::text[], '2021-03-19'::date),
    ('1QGGUFMSkn3LrcmyOMA1', 'zFrontier', NULL, ARRAY['Asia']::text[], '2021-03-19'::date),
    ('1QGGUFMSkn3LrcmyOMA1', 'Ashkeebs', 'https://www.ashkeebs.com/product/infinikey-monochrome-keycaps/', ARRAY['Canada']::text[], '2021-03-19'::date),
    ('1QGGUFMSkn3LrcmyOMA1', 'SwitchKeys', 'https://www.switchkeys.com.au/collections/current-group-buys/products/ifk-monochrome-group-buy', ARRAY['Oceania']::text[], '2021-03-19'::date),
    ('1QGGUFMSkn3LrcmyOMA1', 'Zion Studios', 'https://zionstudios.ph/product/gbifkcolorchrome/', ARRAY['South East Asia']::text[], '2021-03-19'::date),
    ('1QGGUFMSkn3LrcmyOMA1', 'proto[Typist]', 'https://prototypist.net/collections/infinikey-monochrome/products/group-buy-infinikey-monochrome', ARRAY['United Kingdom', 'Europe']::text[], '2021-03-19'::date),
    ('1QoJiEQtsJoy5ZYqhkEV', 'Cannon Keys', 'https://cannonkeys.com/collections/featured/products/gb-gmk-bread', ARRAY['America']::text[], '2020-08-01'::date),
    ('1QoJiEQtsJoy5ZYqhkEV', 'iLumKB', 'https://ilumkb.com/collections/groupbuy/products/gb-gmk-bread', ARRAY['Asia']::text[], '2020-08-01'::date),
    ('1QoJiEQtsJoy5ZYqhkEV', 'DeskHero', 'https://www.deskhero.ca/products/gmk-bread', ARRAY['Canada']::text[], '2020-08-01'::date),
    ('1QoJiEQtsJoy5ZYqhkEV', 'MyKeyboard', 'https://mykeyboard.eu/catalogue/category/group-buys/gmk-bread_310/', ARRAY['Europe']::text[], '2020-08-01'::date),
    ('1QoJiEQtsJoy5ZYqhkEV', 'Daily Clack', 'https://dailyclack.com/products/gmk-bread', ARRAY['Oceania']::text[], '2020-08-01'::date),
    ('1VGqEgSWvJ9XrLsL9P0A', 'Kono', 'https://kono.store/products/gmk-evil-dolch', ARRAY['America']::text[], '2020-08-28'::date),
    ('1VGqEgSWvJ9XrLsL9P0A', 'KBDfans', 'https://kbdfans.com/collections/new-arrival/products/gbgmk-evil-dolch', ARRAY['Asia']::text[], '2020-08-28'::date),
    ('1VGqEgSWvJ9XrLsL9P0A', 'Auramech', 'https://auramech.com/products/gmk-evil-dolch', ARRAY['Canada']::text[], '2020-08-28'::date),
    ('1VGqEgSWvJ9XrLsL9P0A', 'MyKeyboard', 'https://mykeyboard.eu/catalogue/category/group-buys/gmk-evil-dolch_317/', ARRAY['Europe']::text[], '2020-08-28'::date),
    ('1VGqEgSWvJ9XrLsL9P0A', 'Mekanisk', 'https://mekanisktastatur.no/collections/gmk-evil-dolch', ARRAY['Norway']::text[], '2020-08-28'::date),
    ('1VGqEgSWvJ9XrLsL9P0A', 'Daily Clack', 'https://dailyclack.com/products/gmk-evil-dolch', ARRAY['Oceania']::text[], '2020-08-28'::date),
    ('1YuSQFN8JpaaUUHfIZvy', 'ClickClack', 'https://clickclack.io/products/group-buy-awekeys-10u-full-metal-spacebar', ARRAY['America']::text[], '2025-02-20'::date),
    ('1YuSQFN8JpaaUUHfIZvy', 'Dang Keebs', 'https://dangkeebs.com/products/pre-order-awekeys-10u-full-metal-spacebar', ARRAY['America']::text[], '2025-02-22'::date),
    ('1YuSQFN8JpaaUUHfIZvy', 'proto[Typist]', 'https://prototypist.net/products/group-buy-awekeys-10u-full-metal-spacebar', ARRAY['United Kingdom']::text[], '2025-02-20'::date),
    ('1YuSQFN8JpaaUUHfIZvy', 'Keebz n Cables', 'https://www.keebzncables.com/products/group-buy-awekeys-10u-full-metal-spacebar', ARRAY['Oceania']::text[], '2025-02-20'::date),
    ('1YuSQFN8JpaaUUHfIZvy', 'Ktechs', 'https://ktechs.store/products/awekeys-10u-metal-spacebar', ARRAY['Singapore']::text[], '2025-02-20'::date),
    ('1YuSQFN8JpaaUUHfIZvy', 'Awekeys', 'https://awekeys.com/products/awekeys-10u-metal-spacebar', ARRAY['Global']::text[], '2025-02-20'::date),
    ('1a0ZIAtlDzE9OyVOquvc', 'Drop', 'https://matrixzj.github.io/docs/sa-keycaps/Green-Screen-R1/', ARRAY['Global']::text[], '2018-07-31'::date),
    ('1c9h3S6lUsC0VrIUyKPT', 'proto[Typist]', 'https://prototypist.net/products/gmk-mtnu-1976-keycap-set-coming-soon', ARRAY['United Kingdom']::text[], '2027-01-01'::date),
    ('1cOLkXJQaKvriwmUkupT', 'Originative', 'https://www.originativeco.com/products/keyboard-co', ARRAY['Global']::text[], '2016-09-30'::date),
    ('1czTYPRPk9QrNLJGEeaw', 'proto[Typist]', 'https://prototypist.net/products/group-buy-swg-classic-red', ARRAY['United Kingdom']::text[], '2026-04-17'::date),
    ('1czTYPRPk9QrNLJGEeaw', 'Divinikey', 'https://divinikey.com/products/swg-classic-red-keycaps', ARRAY['America']::text[], '2026-04-17'::date),
    ('1czTYPRPk9QrNLJGEeaw', 'DeltaKeyCo', 'https://deltakeyco.com/products/swg-classic-red-pre-order', ARRAY['Europe']::text[], '2026-04-17'::date),
    ('1czTYPRPk9QrNLJGEeaw', 'KeyBay', 'https://keybay.tech/products/gb-swg-classic-red', ARRAY['Canada']::text[], '2026-04-17'::date),
    ('1czTYPRPk9QrNLJGEeaw', 'Qwertyqop', NULL, ARRAY['South East Asia']::text[], '2026-04-17'::date),
    ('1czTYPRPk9QrNLJGEeaw', 'Mokb Store', NULL, ARRAY['Vietnam']::text[], '2026-04-17'::date),
    ('1emthWJaKKFaZOPqjsuM', 'MKUltra', 'https://mkultra.click/products/gb-mbk-legend-keycaps', ARRAY['America']::text[], '2021-02-15'::date),
    ('1emthWJaKKFaZOPqjsuM', 'Little Keyboards', 'https://www.littlekeyboards.com/collections/new-products/products/mbk-legend-keycaps', ARRAY['America']::text[], '2021-02-15'::date),
    ('1emthWJaKKFaZOPqjsuM', 'BoardSource', 'https://boardsource.xyz/store/5ffa403622bbb0151bfef66d', ARRAY['America']::text[], '2021-02-15'::date),
    ('1emthWJaKKFaZOPqjsuM', 'g Heavy Industries', 'https://www.gboards.ca/product/mbk-choc-legends-gb', ARRAY['Canada']::text[], '2021-02-15'::date),
    ('1emthWJaKKFaZOPqjsuM', 'splitkb', 'https://splitkb.com/collections/new-and-recently-updated/products/mbk-choc-low-profile-keycaps', ARRAY['Europe']::text[], '2021-02-15'::date),
    ('1emthWJaKKFaZOPqjsuM', 'Yushakobo', 'https://yushakobo.jp/shop/gb-mbk-legend/', ARRAY['Japan']::text[], '2021-02-15'::date),
    ('1emthWJaKKFaZOPqjsuM', 'Kochi Keyboard', 'https://kochikeyboard.stores.jp/?category_id=5f7efd0a8f2ebd418089d997', ARRAY['Japan']::text[], '2021-02-15'::date),
    ('1emthWJaKKFaZOPqjsuM', 'Optic Boards', 'https://preorders.opticboards.com/product/mbk-legend-choc-low-profile-keycaps', ARRAY['United Kingdom']::text[], '2021-02-15'::date),
    ('1emthWJaKKFaZOPqjsuM', 'Mechboards', 'https://groupbuys.mechboards.co.uk/shop/mbk-legend-choc-low-profile-keycaps/', ARRAY['United Kingdom']::text[], '2021-02-15'::date),
    ('1h9D8hcrfdMnXgI4vruA', 'NovelKeys', 'https://novelkeys.xyz/collections/frontpage/products/sa-skyriter', ARRAY['America']::text[], '2020-08-28'::date),
    ('1h9D8hcrfdMnXgI4vruA', 'zFrontier', 'https://en.zfrontier.com/products/sa-skyriter', ARRAY['Asia']::text[], '2020-08-28'::date),
    ('1h9D8hcrfdMnXgI4vruA', 'DeskHero', 'https://www.deskhero.ca/products/sa-skywriter', ARRAY['Canada']::text[], '2020-08-28'::date),
    ('1h9D8hcrfdMnXgI4vruA', 'zFrontier', 'https://www.zfrontier.com/mch/lL8gnVOdJbgl', ARRAY['China']::text[], '2020-08-28'::date),
    ('1h9D8hcrfdMnXgI4vruA', 'MyKeyboard', 'https://mykeyboard.eu/catalogue/category/group-buys/sa-skyriter_328/', ARRAY['Europe']::text[], '2020-08-28'::date),
    ('1h9D8hcrfdMnXgI4vruA', 'Daily Clack', 'https://dailyclack.com/collections/group-buys/products/sa-skyriter', ARRAY['Oceania']::text[], '2020-08-28'::date),
    ('1iHyoS0raowBOsadtuFa', 'The Key Company', 'https://thekey.company/collections/upcoming-releases/products/jtk-night-sakura-keycaps', ARRAY['America']::text[], '2020-11-25'::date),
    ('1iHyoS0raowBOsadtuFa', 'zFrontier', 'https://en.zfrontier.com/collections/groupbuy/products/jtk-nightsakura', ARRAY['Asia']::text[], '2020-11-25'::date),
    ('1iHyoS0raowBOsadtuFa', 'DeskHero', 'https://www.deskhero.ca/products/jtk-night-sakura', ARRAY['Canada']::text[], '2020-11-25'::date),
    ('1iHyoS0raowBOsadtuFa', 'zFrontier', 'https://www.zfrontier.com/app/mch/1KOdjLY3WNk1', ARRAY['China']::text[], '2020-11-25'::date),
    ('1iHyoS0raowBOsadtuFa', 'MyKeyboard', 'https://mykeyboard.eu/catalogue/category/group-buys/jtk-night-sakura_365/', ARRAY['Europe']::text[], '2020-11-25'::date),
    ('1iHyoS0raowBOsadtuFa', 'SwitchKeys', 'https://www.switchkeys.com.au/collections/keycap-collections/products/jtk-night-sakura', ARRAY['Oceania']::text[], '2020-11-25'::date),
    ('1nZCGtKzgk52EGPi6UJa', 'The Key Company', 'https://thekey.company/products/infinikey-pbt-graen', ARRAY['America']::text[], '2020-05-03'::date),
    ('1nZCGtKzgk52EGPi6UJa', 'zFrontier', 'https://en.zfrontier.com/products/infinikey-graen?variant=31945828499534', ARRAY['Asia']::text[], '2020-05-03'::date),
    ('1nZCGtKzgk52EGPi6UJa', 'DeskHero', 'https://www.deskhero.ca/products/infinikey-graen', ARRAY['Canada']::text[], '2020-05-03'::date),
    ('1nZCGtKzgk52EGPi6UJa', 'zFrontier', 'https://www.zfrontier.com/m/5797', ARRAY['China']::text[], '2020-05-03'::date),
    ('1nZCGtKzgk52EGPi6UJa', 'proto[Typist]', 'https://prototypist.net/collections/infinikey-pbt-graen', ARRAY['Europe']::text[], '2020-05-03'::date),
    ('1nZCGtKzgk52EGPi6UJa', 'SwitchKeys', 'https://www.switchkeys.com.au/collections/keycap-collections/products/pbt-graen-group-buy', ARRAY['Oceania']::text[], '2020-05-03'::date),
    ('1oBAVAUsbpDg27DS2ugi', 'Drop', 'https://drop.com/buy/drop-dsa-astrolokeys-keycaps-by-sailorhg-and-cassidoo?mode=guest_open', ARRAY['Global']::text[], '2019-10-01'::date),
    ('1qqv3Mt23dN7r4hRbJmD', 'DeskHero', NULL, ARRAY['Canada']::text[], NULL::date),
    ('1rRu0ZG4ecTzIi6QUj9Q', 'Drop', 'https://drop.com/buy/granite-keycap-set?mode=guest_open', ARRAY['Global']::text[], '2014-08-28'::date),
    ('1roTkiD7V6QlSWR84RDf', 'Swagkeys', 'https://swagkeys.notion.site/SWS-FAN-U-C-ad4f75d5360182b7978a01490e9b7408', ARRAY['Global']::text[], NULL::date),
    ('1roTkiD7V6QlSWR84RDf', 'Divinikey', NULL, ARRAY['America']::text[], NULL::date),
    ('1roTkiD7V6QlSWR84RDf', 'MonacoKeys', NULL, ARRAY['Europe']::text[], NULL::date),
    ('1roTkiD7V6QlSWR84RDf', 'Keebz n Cables', NULL, ARRAY['Oceania']::text[], NULL::date),
    ('1roTkiD7V6QlSWR84RDf', 'Qwertyqop', NULL, ARRAY['South East Asia']::text[], NULL::date),
    ('1roTkiD7V6QlSWR84RDf', 'KeyBay', NULL, ARRAY['Canada']::text[], NULL::date),
    ('1roTkiD7V6QlSWR84RDf', 'Mokb Store', NULL, ARRAY['Vietnam']::text[], NULL::date),
    ('1t49iHcNXtH3WUND6a1h', 'Cannon Keys', 'https://cannonkeys.com/products/gb-gmk-jags', ARRAY['America']::text[], '2021-08-24'::date),
    ('1t49iHcNXtH3WUND6a1h', 'DeskHero', 'https://www.deskhero.ca/products/gmk-jags', ARRAY['Canada']::text[], '2021-08-24'::date),
    ('1t49iHcNXtH3WUND6a1h', 'zFrontier', 'https://www.zfrontier.com/app/mch/lMMGQYX9gmZl', ARRAY['China']::text[], '2021-08-24'::date),
    ('1t49iHcNXtH3WUND6a1h', 'MyKeyboard', 'https://mykeyboard.eu/catalogue/category/group-buys/keycaps/gmk-jags_539/', ARRAY['Europe']::text[], '2021-08-24'::date),
    ('1t49iHcNXtH3WUND6a1h', 'Swagkeys', 'https://swagkeys.com/collections/group-buys-1/products/gb-gmk-jags', ARRAY['South Korea']::text[], '2021-08-24'::date),
    ('1t49iHcNXtH3WUND6a1h', 'Daily Clack', 'https://dailyclack.com/products/gmk-jags', ARRAY['Oceania']::text[], '2021-08-24'::date),
    ('1t49iHcNXtH3WUND6a1h', 'iLumKB', 'https://ilumkb.com/collections/live/products/gmk-jags', ARRAY['South East Asia']::text[], '2021-08-24'::date),
    ('1t49iHcNXtH3WUND6a1h', 'proto[Typist]', 'https://prototypist.net/collections/live-group-buys/products/group-buy-gmk-jags', ARRAY['United Kingdom']::text[], '2021-08-24'::date),
    ('1t49iHcNXtH3WUND6a1h', 'Oblotzky Industries', 'https://oblotzky.industries/pages/myleftovers', ARRAY['Europe']::text[], '2024-07-21'::date),
    ('1v70D1x5E5uWu27cIT9t', 'Mechs & Co', 'https://mechsandco.com/collections/current-group-buys/products/beige-dolch-keycaps', ARRAY['America']::text[], '2022-10-10'::date),
    ('1v70D1x5E5uWu27cIT9t', 'Keygem', 'https://keygem.store/products/group-buy-keykobo-beige-dolch-keycaps', ARRAY['Europe']::text[], '2022-10-10'::date),
    ('1v70D1x5E5uWu27cIT9t', 'Daily Clack', 'https://dailyclack.com/products/keykobo-beige-dolch', ARRAY['Oceania']::text[], '2022-10-10'::date),
    ('1v70D1x5E5uWu27cIT9t', 'Zion Studios', 'https://zionstudios.ph/product/groupbuy-kk-dolchbeige/', ARRAY['South East Asia']::text[], '2022-10-10'::date),
    ('1v70D1x5E5uWu27cIT9t', 'proto[Typist]', 'https://prototypist.net/collections/live-group-buys/products/group-buy-keykobo-beige-dolch', ARRAY['United Kingdom']::text[], '2022-10-10'::date),
    ('1v70D1x5E5uWu27cIT9t', 'zFrontier', 'https://en.zfrontier.com/products/keykobo-dolch-beige', ARRAY['Asia']::text[], '2022-10-10'::date),
    ('1v70D1x5E5uWu27cIT9t', 'zFrontier', 'https://www.zfrontier.com/app/mch/lDDeLPRXOArl', ARRAY['China']::text[], '2022-10-10'::date),
    ('1v70D1x5E5uWu27cIT9t', 'GEONWORKS', 'https://geon.works/products/gb-keykobo-beige-dolch', ARRAY['South Korea']::text[], '2022-10-10'::date),
    ('1v70D1x5E5uWu27cIT9t', 'Ashkeebs', 'https://www.ashkeebs.com/product/keykobo-beige-dolch-keycaps/', ARRAY['Canada']::text[], '2022-10-10'::date),
    ('1vgWYnyy6914FvGgL5ax', 'pimpmykeyboard', NULL, ARRAY['Global']::text[], '2015-03-12'::date),
    ('1x3BabYOybVX5wBMRccN', 'Drop', 'https://drop.com/buy/gmk-white-on-black-custom-keycap-set?mode=guest_open', ARRAY['Global']::text[], '2018-10-07'::date),
    ('1x3BabYOybVX5wBMRccN', 'GMK', 'https://www.gmk.net/shop/en/gmk-cyl-wob-white-on-black-keycaps/fptk5007', ARRAY['Global']::text[], '2018-10-07'::date),
    ('1yJZxRT84UrxXzKxBjwc', 'Drop', 'https://drop.com/buy/otaku-kiibodo-pbt-dsa-keycap-set?mode=guest_open', ARRAY['Global']::text[], '2015-11-18'::date),
    ('1zpJmNGhQCiKT0YFTHOo', 'Mech Vault', 'https://mechvault.net/products/dcs-input-40-keyboard-keycap-set', ARRAY['Global']::text[], '2022-03-10'::date),
    ('20Xb0Mkr3KrzZX4fueMI', 'KPRepublic', 'https://kprepublic.com/products/gb-hififox-x-domikey-seven-elements-slime-keycaps-abs-doubleshot-silk-screen-print-cherry-profile-semi-clear', ARRAY['Global']::text[], '2024-07-31'::date),
    ('20Xb0Mkr3KrzZX4fueMI', 'Drop', 'https://drop.com/buy/hififox-x-domikey-slime-abs-keycap-set?mode=guest_open', ARRAY['Global']::text[], '2024-08-22'::date),
    ('21o8xlOiFXIkUNdrWcaP', 'Cannon Keys', 'https://cannonkeys.com/products/pbs-modern-abacus', ARRAY['America']::text[], '2025-06-15'::date),
    ('21o8xlOiFXIkUNdrWcaP', 'zFrontier', 'https://en.zfrontier.com/products/group-buy-pbs-modern-abacus', ARRAY['Asia']::text[], '2025-06-16'::date),
    ('21o8xlOiFXIkUNdrWcaP', 'zFrontier', 'https://www.zfrontier.com/app/mch/lyGrOAvqznV6', ARRAY['China']::text[], '2025-06-16'::date),
    ('21o8xlOiFXIkUNdrWcaP', 'MonacoKeys', 'https://monacokeys.de/en/products/pbs-modern-abacus-pbt-keycap-set', ARRAY['Europe']::text[], '2025-06-15'::date),
    ('21o8xlOiFXIkUNdrWcaP', 'Keygem', 'https://keygem.com/products/pbs-modern-abacus-keycap-set-group-buy', ARRAY['Europe']::text[], '2025-06-15'::date),
    ('21o8xlOiFXIkUNdrWcaP', 'proto[Typist]', 'https://prototypist.net/products/group-buy-pbs-modern-abacus-moab-keycaps', ARRAY['United Kingdom']::text[], '2025-06-15'::date),
    ('21o8xlOiFXIkUNdrWcaP', 'Swagkeys (KR)', 'https://www.swagkey.kr/shop_view/?idx=1182', ARRAY['South Korea']::text[], '2025-06-15'::date),
    ('28xcRekpaInLjYReeLDE', 'Drop', 'https://drop.com/buy/drop-mt3-white-on-black-keycap-set?mode=guest_open', ARRAY['Global']::text[], '2020-11-16'::date),
    ('2FHQfRe48jMArWbEwRar', 'Divinikey', 'https://divinikey.com/products/gmk-black-and-gold-keycaps', ARRAY['America']::text[], '2025-03-20'::date),
    ('2FHQfRe48jMArWbEwRar', 'DeskHero', 'https://www.deskhero.ca/products/gmk-cyl-black-and-gold-keycaps', ARRAY['Canada']::text[], '2025-03-20'::date),
    ('2FHQfRe48jMArWbEwRar', 'KBDfans', 'https://kbdfans.com/collections/interest-checks/products/gmk-black-gold', ARRAY['Global']::text[], '2025-03-20'::date),
    ('2FHQfRe48jMArWbEwRar', 'GEONWORKS', 'https://geon.works/collections/gmk-black-gold', ARRAY['South Korea']::text[], '2025-03-20'::date),
    ('2FHQfRe48jMArWbEwRar', 'Keygem', 'https://keygem.com/products/gmk-black-and-gold-group-buy', ARRAY['Europe']::text[], '2025-03-20'::date),
    ('2FHQfRe48jMArWbEwRar', 'proto[Typist]', 'https://prototypist.net/products/group-buy-gmk-black-gold', ARRAY['United Kingdom']::text[], '2025-03-20'::date),
    ('2FHQfRe48jMArWbEwRar', 'Ktechs', 'https://ktechs.store/products/gmk-black-gold', ARRAY['Singapore']::text[], '2025-03-20'::date),
    ('2FHQfRe48jMArWbEwRar', 'Daily Clack', 'https://dailyclack.com/products/gmk-cyl-black-gold', ARRAY['Oceania']::text[], '2025-03-20'::date),
    ('2IDSXBFzQhkbNkeBCoiY', 'NovelKeys', 'https://novelkeys.xyz/products/gmk-analog-dreams', ARRAY['America']::text[], '2019-11-30'::date),
    ('2IDSXBFzQhkbNkeBCoiY', 'zFrontier', 'https://en.zfrontier.com/products/gmk-analog-dreams', ARRAY['Asia']::text[], '2019-11-30'::date),
    ('2IDSXBFzQhkbNkeBCoiY', 'zFrontier', 'https://www.zfrontier.com/m/5644', ARRAY['China']::text[], '2019-11-30'::date),
    ('2IDSXBFzQhkbNkeBCoiY', 'MyKeyboard', 'https://mykeyboard.eu/catalogue/category/group-buys/gmk-analog-dreams_207/', ARRAY['Europe']::text[], '2019-11-30'::date),
    ('2IDSXBFzQhkbNkeBCoiY', 'Daily Clack', 'https://dailyclack.com/products/gmk-analogdreams', ARRAY['Oceania']::text[], '2019-11-30'::date),
    ('2JbKoBwpfO00QIze8BrC', 'Wuque Studio', 'https://shop.wuquestudio.com/products/ws-orchid-strings', ARRAY['Global']::text[], '2023-03-14'::date),
    ('2JbKoBwpfO00QIze8BrC', 'Cannon Keys', 'https://cannonkeys.com/products/ws-orchid-strings', ARRAY['America']::text[], '2023-03-14'::date),
    ('2JbKoBwpfO00QIze8BrC', 'Mech.land', 'https://mech.land/products/ws-orchid-strings', ARRAY['Canada']::text[], '2023-03-14'::date),
    ('2JbKoBwpfO00QIze8BrC', 'Rebult Keyboards', 'https://www.rebultkeyboards.com/products/-gb-ws-orchid-strings-keycaps-set', ARRAY['Malaysia']::text[], '2023-03-14'::date),
    ('2JbKoBwpfO00QIze8BrC', 'Zion Studios', 'https://zionstudios.ph/product/groupbuy-ws-orchid-string', ARRAY['Philippines']::text[], '2023-03-14'::date),
    ('2JbKoBwpfO00QIze8BrC', 'iLumKB', 'https://ilumkb.com/products/group-buy-ws-orchid-strings', ARRAY['Singapore']::text[], '2023-03-14'::date),
    ('2JbKoBwpfO00QIze8BrC', 'Inpad', 'https://www.inpad.com.tw/product.php?act=view&id=8888', ARRAY['Taiwan']::text[], '2023-03-14'::date),
    ('2JbKoBwpfO00QIze8BrC', 'Soi Gear', 'https://soigear.vn/keycap-ws-orchid-strings', ARRAY['Vietnam']::text[], '2023-03-14'::date),
    ('2JbKoBwpfO00QIze8BrC', 'Keygem', 'https://keygem.com/products/group-buy-ws-orchid-strings', ARRAY['Europe']::text[], '2023-03-14'::date),
    ('2JbKoBwpfO00QIze8BrC', 'Keebz n Cables', 'https://www.keebzncables.com/collections/keycaps/products/ws-orchid-strings-keycaps-and-deskmats?variant=44443917091125', ARRAY['Oceania']::text[], '2023-03-14'::date),
    ('2JbKoBwpfO00QIze8BrC', 'Keebcats', 'https://keebcats.co.uk/products/ws-orchid-strings', ARRAY['United Kingdom']::text[], '2023-03-14'::date),
    ('2JqSdV9cOeaTGYBs0nmc', 'Cannon Keys', 'https://cannonkeys.com/collections/featured/products/gb-gmk-rudy-r2', ARRAY['America']::text[], '2021-11-01'::date),
    ('2JqSdV9cOeaTGYBs0nmc', 'DeskHero', 'https://www.deskhero.ca/products/gmk-rudy-r2', ARRAY['Canada']::text[], '2021-11-01'::date),
    ('2JqSdV9cOeaTGYBs0nmc', 'MyKeyboard', 'https://mykeyboard.eu/catalogue/category/group-buys/keycaps/gmk-rudy-r2_588/', ARRAY['Europe']::text[], '2021-11-01'::date),
    ('2JqSdV9cOeaTGYBs0nmc', 'iLumKB', 'https://ilumkb.com/collections/live/products/gmk-rudy-2', ARRAY['Asia']::text[], '2021-11-01'::date),
    ('2JqSdV9cOeaTGYBs0nmc', 'Daily Clack', 'https://dailyclack.com/collections/keysets-group-buys/products/gmk-rudy-r2', ARRAY['Oceania']::text[], '2021-11-01'::date),
    ('2JqSdV9cOeaTGYBs0nmc', 'Swagkeys', 'https://swagkeys.com/collections/group-buys-1/products/gb-gmk-rudy-r2', ARRAY['South Korea']::text[], '2021-11-01'::date),
    ('2JqSdV9cOeaTGYBs0nmc', 'proto[Typist]', 'https://prototypist.net/collections/live-group-buys/products/group-buy-gmk-rudy-r2', ARRAY['United Kingdom']::text[], '2021-11-01'::date),
    ('2JqSdV9cOeaTGYBs0nmc', 'Oblotzky Industries', 'https://oblotzky.industries/pages/myleftovers', ARRAY['Europe']::text[], '2024-09-22'::date),
    ('2JyYEXWQ32X5lSitbeJC', 'Cannon Keys', 'https://cannonkeys.com/collections/featured/products/dcs-9009', ARRAY['America']::text[], '2021-10-15'::date),
    ('2JyYEXWQ32X5lSitbeJC', 'MyKeyboard', 'https://mykeyboard.eu/catalogue/category/group-buys/keycaps/dcs-9009_577/', ARRAY['Europe']::text[], '2021-10-15'::date),
    ('2JyYEXWQ32X5lSitbeJC', 'proto[Typist]', 'https://prototypist.net/collections/live-group-buys/products/group-buy-dcs-9009', ARRAY['United Kingdom']::text[], '2021-10-15'::date),
    ('2JyYEXWQ32X5lSitbeJC', 'Daily Clack', 'https://dailyclack.com/products/dcs-9009', ARRAY['Oceania']::text[], '2021-10-15'::date),
    ('2JyYEXWQ32X5lSitbeJC', 'HEX Keyboards', 'https://hexkeyboards.com/collections/group-buys/products/dcs-9009', ARRAY['South East Asia']::text[], '2021-10-15'::date),
    ('2JyYEXWQ32X5lSitbeJC', 'Rectangles', 'https://rectangles.store/products/group-buy-dcs-9009', ARRAY['India']::text[], '2021-10-15'::date),
    ('2JyYEXWQ32X5lSitbeJC', 'Apex Keyboards', 'https://www.apexkeyboards.com/products/gb-dcs-9009', ARRAY['Canada']::text[], '2021-10-15'::date),
    ('2JyYEXWQ32X5lSitbeJC', 'Fancy Customs', 'https://fancycustoms.com/en/collections/gb-keycaps/products/group-buy-dcs-9009', ARRAY['South America']::text[], '2021-10-15'::date),
    ('2KpD2mDISWj5ffYU2B2y', 'KBDfans', 'https://kbdfans.myshopify.com/products/pbtfans-poco', ARRAY['Global']::text[], '2023-05-05'::date),
    ('2KpD2mDISWj5ffYU2B2y', 'Keygem', 'https://keygem.com/products/pbtfans%E2%84%A2-poco-pre-order', ARRAY['Europe']::text[], '2023-05-05'::date),
    ('2KpD2mDISWj5ffYU2B2y', 'GEONWORKS', 'https://geon.works/products/pbtfans-poco', ARRAY['South Korea']::text[], '2023-05-05'::date),
    ('2KpD2mDISWj5ffYU2B2y', 'Mechs & Co', NULL, ARRAY['America']::text[], '2023-05-05'::date),
    ('2KpD2mDISWj5ffYU2B2y', 'DeskHero', 'https://www.deskhero.ca/products/pbtfans-poco', ARRAY['Canada']::text[], '2023-05-05'::date),
    ('2KpD2mDISWj5ffYU2B2y', 'proto[Typist]', 'https://prototypist.net/products/in-stock-pbtfans-poco', ARRAY['United Kingdom']::text[], '2023-05-05'::date),
    ('2MfItJ69aTv9PpvUgO0t', 'DN Works', 'https://dnworks.co/live-group-buys/dcs-greengul', ARRAY['Global']::text[], '2026-05-10'::date),
    ('2OK0Ppc7QwlqTFn2PyLc', 'Divinikey', NULL, ARRAY['America']::text[], NULL::date),
    ('2OK0Ppc7QwlqTFn2PyLc', 'DeltaKeyCo', NULL, ARRAY['Europe']::text[], NULL::date),
    ('2OK0Ppc7QwlqTFn2PyLc', 'proto[Typist]', NULL, ARRAY['United Kingdom']::text[], NULL::date),
    ('2OK0Ppc7QwlqTFn2PyLc', 'Unikeys', NULL, ARRAY['Canada', 'Global']::text[], NULL::date),
    ('2OK0Ppc7QwlqTFn2PyLc', 'KBDfans', NULL, ARRAY['China']::text[], NULL::date),
    ('2OK0Ppc7QwlqTFn2PyLc', 'Ktechs', NULL, ARRAY['South East Asia']::text[], NULL::date),
    ('2OK0Ppc7QwlqTFn2PyLc', 'Yushakobo', NULL, ARRAY['Japan']::text[], NULL::date),
    ('2OK0Ppc7QwlqTFn2PyLc', 'GEONWORKS', NULL, ARRAY['South Korea']::text[], NULL::date),
    ('2OK0Ppc7QwlqTFn2PyLc', 'Keebz n Cables', NULL, ARRAY['Oceania']::text[], NULL::date),
    ('2P7h8zqP7uosfax8zz3T', 'NovelKeys', 'https://novelkeys.com/products/gmk-cubed', ARRAY['America']::text[], '2023-03-24'::date),
    ('2P7h8zqP7uosfax8zz3T', 'DeskHero', 'https://www.deskhero.ca/products/gmk-cubed-cyl-keycaps', ARRAY['Canada']::text[], '2023-03-24'::date),
    ('2P7h8zqP7uosfax8zz3T', 'Rheset.MX', 'https://rheset.mx/collections/keycaps/products/copy-of-gb-gmk-mictlan', ARRAY['Mexico']::text[], '2023-03-24'::date),
    ('2P7h8zqP7uosfax8zz3T', 'proto[Typist]', 'https://prototypist.net/collections/live-group-buys/products/group-buy-gmk-keycaps', ARRAY['United Kingdom']::text[], '2023-03-24'::date),
    ('2P7h8zqP7uosfax8zz3T', 'Oblotzky Industries', 'https://oblotzky.industries/products/gmk-cubed', ARRAY['Europe']::text[], '2023-03-24'::date),
    ('2P7h8zqP7uosfax8zz3T', 'zFrontier', 'https://www.zfrontier.com/app/mch/1Q68rAyA6jql', ARRAY['China']::text[], '2023-03-24'::date),
    ('2P7h8zqP7uosfax8zz3T', 'zFrontier', 'https://en.zfrontier.com/products/gmk-cubed', ARRAY['Asia']::text[], '2023-03-24'::date),
    ('2P7h8zqP7uosfax8zz3T', 'iLumKB', 'https://ilumkb.com/products/gmk-cubed-keycap-set', ARRAY['South East Asia']::text[], '2023-03-24'::date),
    ('2P7h8zqP7uosfax8zz3T', 'Daily Clack', 'https://dailyclack.com/products/gmk-cubed', ARRAY['Oceania']::text[], '2023-03-24'::date),
    ('2Rj5D2CA7U8JtT1z9vxp', 'The Key Company', 'https://thekey.company/products/infinikey-dark-cyrillic-keycaps', ARRAY['America']::text[], '2020-10-23'::date),
    ('2Rj5D2CA7U8JtT1z9vxp', 'zFrontier', 'https://en.zfrontier.com/products/infinikey-dark-cyrillic', ARRAY['Asia']::text[], '2020-10-23'::date),
    ('2Rj5D2CA7U8JtT1z9vxp', 'MAKeyboard', 'https://makeyboard.com/products/infinikey-dark-cyrillic-keycaps', ARRAY['Canada']::text[], '2020-10-23'::date),
    ('2Rj5D2CA7U8JtT1z9vxp', 'proto[Typist]', 'https://prototypist.net/collections/infinikey-dark-cyrillic', ARRAY['Europe']::text[], '2020-10-23'::date),
    ('2Rj5D2CA7U8JtT1z9vxp', 'SwitchKeys', 'https://www.switchkeys.com.au/collections/keycap-collections/products/ifk-dark-cyrillic', ARRAY['Oceania']::text[], '2020-10-23'::date),
    ('2SAh9XZd8ZU72JvGYLoY', 'NovelKeys', 'https://novelkeys.xyz/products/kam-wraith-gb', ARRAY['America']::text[], '2020-02-28'::date),
    ('2SAh9XZd8ZU72JvGYLoY', 'zFrontier', 'https://en.zfrontier.com/products/kam-wraith', ARRAY['Asia']::text[], '2020-02-28'::date),
    ('2SAh9XZd8ZU72JvGYLoY', 'zFrontier', 'https://www.zfrontier.com/m/5734', ARRAY['China']::text[], '2020-02-28'::date),
    ('2SAh9XZd8ZU72JvGYLoY', 'CandyKeys', 'https://candykeys.com/group-buys/kam-wraith', ARRAY['Europe']::text[], '2020-02-28'::date),
    ('2SAh9XZd8ZU72JvGYLoY', 'Daily Clack', 'https://dailyclack.com/products/kam-wraith', ARRAY['Oceania']::text[], '2020-02-28'::date),
    ('2SnR6nbyUip3CiWXVMgz', 'Switchmod', NULL, ARRAY['America']::text[], NULL::date),
    ('2SwPC9AYw76T8nthDvaJ', 'ParamountKeebs', 'https://paramountkeeb.com/products/pre-order-pkaps-rgbenglish-pbt-keycap-set', ARRAY['America']::text[], '2023-08-09'::date),
    ('2SwPC9AYw76T8nthDvaJ', 'Keygem', 'https://keygem.com/products/pre-order-rgbenglish', ARRAY['Europe']::text[], '2023-08-09'::date),
    ('2SwPC9AYw76T8nthDvaJ', 'proto[Typist]', 'https://prototypist.net/collections/pre-orders/products/pre-order-rgbenglish', ARRAY['United Kingdom']::text[], '2023-08-04'::date),
    ('2SwPC9AYw76T8nthDvaJ', 'All Caps', 'https://allcaps.store/products/preorder-pkaps-rgbenglish', ARRAY['Oceania']::text[], '2023-08-07'::date),
    ('2SwPC9AYw76T8nthDvaJ', 'HEX Keyboards', 'https://hexkeyboards.com/products/pkaps-rgbenglish', ARRAY['Asia']::text[], '2023-08-04'::date),
    ('2T9IGie1AOP5hSGBoNMx', 'NovelKeys', 'https://novelkeys.xyz/collections/frontpage/products/gmk-hammerhead-gb', ARRAY['America']::text[], '2020-07-31'::date),
    ('2T9IGie1AOP5hSGBoNMx', 'zFrontier', 'https://en.zfrontier.com/collections/groupbuy/products/gmk-hammerhead-1', ARRAY['Asia']::text[], '2020-07-31'::date),
    ('2T9IGie1AOP5hSGBoNMx', 'DeskHero', 'https://www.deskhero.ca/products/gmk-hammerhead', ARRAY['Canada']::text[], '2020-07-31'::date),
    ('2T9IGie1AOP5hSGBoNMx', 'CandyKeys', 'https://candykeys.com/group-buys/gmk-hammerhead', ARRAY['Europe']::text[], '2020-07-31'::date),
    ('2T9IGie1AOP5hSGBoNMx', 'Daily Clack', 'https://dailyclack.com/collections/group-buys/products/gmk-hammerhead', ARRAY['Oceania']::text[], '2020-07-31'::date),
    ('2VlkSA8QVoergIJwLfjq', 'PhaseByte', 'https://phasebyte.com/products/blender-viewport-mat-bees-keys-x-phasebyte', ARRAY['Global']::text[], '2025-04-01'::date),
    ('2XrgyzIwNL4W2LgNQ4DV', 'KBDfans', 'https://kbdfans.com/products/retro-100', ARRAY['Global']::text[], '2024-02-29'::date),
    ('2XrgyzIwNL4W2LgNQ4DV', 'Divinikey', 'https://divinikey.com/products/pbtfans-retro-100-keycap-set', ARRAY['America']::text[], '2024-02-29'::date),
    ('2XrgyzIwNL4W2LgNQ4DV', 'GEONWORKS', NULL, ARRAY['South Korea']::text[], '2024-02-29'::date),
    ('2XrgyzIwNL4W2LgNQ4DV', 'Mechanical Keyboards', 'https://mechanicalkeyboards.com/search?keyword=retro+100', ARRAY['America']::text[], '2024-02-29'::date),
    ('2XrgyzIwNL4W2LgNQ4DV', 'SquarePlay', 'https://www.tokopedia.com/squareplay/pbtfans-retro-100-pbt-double-shot-cherry-profifle-keycaps-set-icon-base-kit-af685', ARRAY['India']::text[], '2024-02-29'::date),
    ('2XrgyzIwNL4W2LgNQ4DV', 'Unikeys', 'https://unikeyboards.com/products/pbtfans-retro-100-keycap-set', ARRAY['Canada']::text[], '2024-02-29'::date),
    ('2XrgyzIwNL4W2LgNQ4DV', 'proto[Typist]', NULL, ARRAY['United Kingdom']::text[], '2024-02-29'::date),
    ('2XrgyzIwNL4W2LgNQ4DV', 'Yushakobo', 'https://shop.yushakobo.jp/en/products/8463', ARRAY['Japan']::text[], '2024-02-29'::date),
    ('2XrgyzIwNL4W2LgNQ4DV', 'PannaKeyboard', NULL, ARRAY['Taiwan']::text[], '2024-02-29'::date),
    ('2XrgyzIwNL4W2LgNQ4DV', 'Keygem', 'https://keygem.com/products/pbtfans-retro-100-pre-order', ARRAY['Europe']::text[], '2024-02-29'::date),
    ('2Y37S3dSBujYuGOypWix', 'KBDfans', 'https://kbdfans.com/collections/interest-checks/products/pbtfans-doubleshot-purpolch', ARRAY['Global']::text[], '2023-08-18'::date),
    ('2Y37S3dSBujYuGOypWix', 'MechMods', 'https://www.mechmods.co.uk/products/pre-order-pbtfans%E2%84%A2-purpolch-r2', ARRAY['United Kingdom']::text[], '2023-08-18'::date),
    ('2Y37S3dSBujYuGOypWix', 'Keygem', 'https://keygem.com/products/pbtfans%E2%84%A2-purpolch-r2-pre-order', ARRAY['Europe']::text[], '2023-08-18'::date),
    ('2Y37S3dSBujYuGOypWix', 'Divinikey', 'https://divinikey.com/products/pbtfans%E2%84%A2-purpolch-keycap-set-doubleshot-pbt', ARRAY['America']::text[], '2023-08-18'::date),
    ('2Y37S3dSBujYuGOypWix', 'GEONWORKS', NULL, ARRAY['South Korea']::text[], '2023-08-18'::date),
    ('2Y37S3dSBujYuGOypWix', 'Ktechs', 'https://ktechs.store/products/pbtfans-purpolch-r2', ARRAY['South East Asia']::text[], '2023-08-18'::date),
    ('2Y37S3dSBujYuGOypWix', 'Keebz n Cables', 'https://www.keebzncables.com/products/pre-order-pbtfans-purpolch-r2', ARRAY['Australia']::text[], '2023-08-18'::date),
    ('2aWNTqEXGNlz5mMRqPAW', 'Cannon Keys', 'https://cannonkeys.com/products/gb-gmk-cafe', ARRAY['America']::text[], '2019-11-01'::date),
    ('2aWNTqEXGNlz5mMRqPAW', 'iLumKB', 'https://ilumkb.com/products/group-buy-gmk-cafe', ARRAY['Asia']::text[], '2019-11-01'::date),
    ('2aWNTqEXGNlz5mMRqPAW', 'DeskHero', 'https://www.deskhero.ca/products/gmk-cafe', ARRAY['Canada']::text[], '2019-11-01'::date),
    ('2aWNTqEXGNlz5mMRqPAW', 'MyKeyboard', 'https://mykeyboard.eu/', ARRAY['Europe']::text[], '2019-11-01'::date),
    ('2aWNTqEXGNlz5mMRqPAW', 'Daily Clack', 'https://dailyclack.com/products/gmk-cafe', ARRAY['Oceania']::text[], '2019-11-01'::date),
    ('2b3vGjQX3YH12errxxd2', 'KBDfans', 'https://kbdfans.com/products/coolkids', ARRAY['Asia']::text[], '2020-06-20'::date),
    ('2b3vGjQX3YH12errxxd2', 'DeskHero', 'https://www.deskhero.ca/products/epbt-cool-kids-extras', ARRAY['Canada']::text[], '2020-06-20'::date),
    ('2b3vGjQX3YH12errxxd2', 'CandyKeys', 'https://candykeys.com/group-buys/epbt-cool-kids', ARRAY['Europe']::text[], '2020-06-20'::date),
    ('2c6ioA8gHsUnJXyEJN7B', 'KPRepublic', 'https://kprepublic.com/collections/group-buy/products/gb-inky-studio-inazuma-theme-keycaps', ARRAY['Asia']::text[], '2022-09-20'::date),
    ('2c6ioA8gHsUnJXyEJN7B', 'Swagkeys', 'https://www.swagkey.kr/47/?idx=376', ARRAY['South Korea']::text[], '2022-09-20'::date),
    ('2c6ioA8gHsUnJXyEJN7B', 'The Keebs Store', NULL, ARRAY['Vietnam']::text[], '2022-09-20'::date),
    ('2c6ioA8gHsUnJXyEJN7B', 'NaughtyBoards', 'http://naughtyboards.com/', ARRAY['Oceania']::text[], '2022-09-20'::date),
    ('2dFbRGmETNabISnLX2Du', 'Obabo', 'https://www.obabo.org/product/dcs-grass-valley-40s-kit-group-buy', ARRAY['Global']::text[], '2026-10-19'::date),
    ('2dFbRGmETNabISnLX2Du', 'Shark', 'https://forms.gle/FkhwNcSy47zDspx39', ARRAY['Europe']::text[], '2026-10-19'::date),
    ('2eorUuIE1As34i5LzjEz', 'Drop', 'https://drop.com/buy/drop-mito-gmk-trader-custom-keycap-set?mode=guest_open', ARRAY['Global']::text[], '2021-07-31'::date),
    ('2knyuDLFPgNx6RL1HSEe', 'BowlKeyboards', 'https://bowlkeyboards.com/pages/dcs-solar-green-landing-page', ARRAY['America']::text[], '2026-03-23'::date),
    ('2knyuDLFPgNx6RL1HSEe', 'proto[Typist]', 'https://prototypist.net/products/group-buy-dcs-solar-green', ARRAY['United Kingdom']::text[], '2026-03-23'::date),
    ('2knyuDLFPgNx6RL1HSEe', 'DeltaKeyCo', 'https://deltakeyco.com/products/dcs-solar-green-group-buy', ARRAY['Europe']::text[], '2026-03-23'::date),
    ('2knyuDLFPgNx6RL1HSEe', 'Keebz n Cables', 'https://www.keebzncables.com/products/group-buy-dcs-solar-green-keycaps', ARRAY['Oceania']::text[], '2026-03-23'::date),
    ('2knyuDLFPgNx6RL1HSEe', 'pantheonkeys', 'https://pantheonkeys.com/products/gb-dcs-solar-green-abs-keycaps', ARRAY['South East Asia']::text[], '2026-03-23'::date),
    ('2knyuDLFPgNx6RL1HSEe', 'GEONWORKS', 'https://geon.works/products/group-buy-dcs-solar-green', ARRAY['South Korea']::text[], '2026-03-23'::date),
    ('2knyuDLFPgNx6RL1HSEe', 'Typist Club', NULL, ARRAY['China']::text[], '2026-03-23'::date),
    ('2knyuDLFPgNx6RL1HSEe', 'Yushakobo', NULL, ARRAY['Japan']::text[], '2026-03-23'::date),
    ('3a6K2UshbawytOcj3fwd', 'Divinikey', NULL, ARRAY['America']::text[], NULL::date),
    ('3a6K2UshbawytOcj3fwd', 'MonacoKeys', NULL, ARRAY['Europe']::text[], NULL::date),
    ('3a6K2UshbawytOcj3fwd', 'Keebz n Cables', NULL, ARRAY['Oceania']::text[], NULL::date),
    ('3a6K2UshbawytOcj3fwd', 'Qwertyqop', NULL, ARRAY['South East Asia']::text[], NULL::date),
    ('3a6K2UshbawytOcj3fwd', 'KeyBay', NULL, ARRAY['Canada']::text[], NULL::date),
    ('3a6K2UshbawytOcj3fwd', 'Mokb Store', NULL, ARRAY['Vietnam']::text[], NULL::date),
    ('3a6K2UshbawytOcj3fwd', 'Swagkeys', 'https://swagkeys.notion.site/SWG-Retro-Red-Light-55af75d536018261850b810e6c95503c', ARRAY['South Korea']::text[], NULL::date),
    ('4RISZuuZy4k9O6467FHm', 'NovelKeys', 'https://novelkeys.xyz/products/kat-lich-gb', ARRAY['America']::text[], '2020-01-31'::date),
    ('4RISZuuZy4k9O6467FHm', 'zFrontier', 'https://en.zfrontier.com/collections/groupbuy/products/copy-of-group-buy-kat-lich-1', ARRAY['Asia']::text[], '2020-01-31'::date),
    ('4RISZuuZy4k9O6467FHm', 'DeskHero', 'https://www.deskhero.ca/products/kat-lich', ARRAY['Canada']::text[], '2020-01-31'::date),
    ('4RISZuuZy4k9O6467FHm', 'zFrontier', 'https://www.zfrontier.com/m/5713', ARRAY['China']::text[], '2020-01-31'::date),
    ('4RISZuuZy4k9O6467FHm', 'MyKeyboard', 'https://mykeyboard.eu/catalogue/category/group-buys/kat-lich_240/', ARRAY['Europe']::text[], '2020-01-31'::date),
    ('4RISZuuZy4k9O6467FHm', 'SwitchKeys', 'https://www.switchkeys.com.au/products/kat-liche-group-buy', ARRAY['Oceania']::text[], '2020-01-31'::date),
    ('4RISZuuZy4k9O6467FHm', 'FunKeys', 'https://groupbuy.funkeys.com.ua/kat_lich', ARRAY['Ukraine', 'Belarus', 'Russia']::text[], '2020-01-31'::date),
    ('69o8VLk5bbnlrrfwcdta', 'Drop', 'https://drop.com/buy/latenpow-pbt-doubleshot-keycap-set/details?mode=guest_open', ARRAY['Global']::text[], NULL::date),
    ('GjlCFpAtBX4BuO3VueoL', 'Project Keyboard', 'https://store.projectkeyboard.com/collections/gmk-bingsu', ARRAY['America']::text[], '2019-11-16'::date),
    ('GjlCFpAtBX4BuO3VueoL', 'MyKeyboard', 'https://mykeyboard.eu/catalogue/category/group-buys/gmk-bingsu_204/', ARRAY['Europe']::text[], '2019-11-16'::date),
    ('GjlCFpAtBX4BuO3VueoL', 'Daily Clack', 'https://dailyclack.com/products/gmk-bingsu', ARRAY['Oceania']::text[], '2019-11-16'::date),
    ('GsZcIrsGIh6hHNtPQszm', 'Wuque Studio', 'https://shop.wuquestudio.com/products/ws-pbt-mizu-keycaps', ARRAY['Global']::text[], '2024-08-13'::date),
    ('GsZcIrsGIh6hHNtPQszm', 'Cannon Keys', 'https://cannonkeys.com/products/ws-mizu', ARRAY['America']::text[], '2024-08-13'::date),
    ('GsZcIrsGIh6hHNtPQszm', 'Mech.land', 'https://mech.land/products/ws-pbt-mizu', ARRAY['Canada']::text[], '2024-08-13'::date),
    ('GsZcIrsGIh6hHNtPQszm', 'DeskHero', 'https://www.deskhero.ca/products/ws-pbt-mizu-keycaps-group-buy', ARRAY['Canada']::text[], '2024-08-13'::date),
    ('GsZcIrsGIh6hHNtPQszm', 'proto[Typist]', 'https://prototypist.net/products/group-buy-ws-pbt-mizu', ARRAY['United Kingdom']::text[], '2024-08-13'::date),
    ('GsZcIrsGIh6hHNtPQszm', 'Coffeekeys', 'https://coffeekeys.eu/en/products/group-buy-ws-pbt-mizu-keycaps', ARRAY['Italy']::text[], '2024-08-13'::date),
    ('GsZcIrsGIh6hHNtPQszm', 'Keebz n Cables', 'https://www.keebzncables.com/products/ws-pbt-mizu', ARRAY['Oceania']::text[], '2024-08-13'::date),
    ('GsZcIrsGIh6hHNtPQszm', 'Keygem', 'https://keygem.com/products/ws-pbt-mizu-keycaps-group-buy', ARRAY['Europe']::text[], '2024-08-13'::date),
    ('GsZcIrsGIh6hHNtPQszm', 'iLumKB', 'https://ilumkb.com/products/ws-pbt-mizu', ARRAY['South East Asia']::text[], '2024-08-13'::date),
    ('GsZcIrsGIh6hHNtPQszm', 'Inpad', 'https://www.inpad.com.tw/product.php?act=view&id=11212', ARRAY['Taiwan']::text[], '2024-08-13'::date),
    ('GsZcIrsGIh6hHNtPQszm', 'Yushakobo', 'https://shop.yushakobo.jp/products/9430', ARRAY['Japan']::text[], '2024-08-13'::date),
    ('GsZcIrsGIh6hHNtPQszm', 'Soi Gear', 'https://soigear.vn/gb-keycap-ws-mizu-pbt-doubleshot', ARRAY['Vietnam']::text[], '2024-08-13'::date),
    ('GsZcIrsGIh6hHNtPQszm', 'Pegasus Computer', 'https://shop.pegasus.hk/products/220270', ARRAY['Hong Kong']::text[], '2024-08-13'::date),
    ('GsZcIrsGIh6hHNtPQszm', 'Rebult Keyboards', 'https://www.rebultkeyboards.com/products/gb-ws-pbt-mizu-keycaps-set', ARRAY['Malaysia']::text[], '2024-08-13'::date),
    ('GsZcIrsGIh6hHNtPQszm', 'Keebsmod', 'https://www.keebsmod.com/products/ws-mizu-keycaps', ARRAY['India']::text[], '2024-08-13'::date),
    ('GsZcIrsGIh6hHNtPQszm', 'GMS', NULL, ARRAY['Thailand']::text[], '2024-08-13'::date),
    ('GsZcIrsGIh6hHNtPQszm', '2000FUN', NULL, ARRAY['Hong Kong']::text[], '2024-08-13'::date),
    ('GsZcIrsGIh6hHNtPQszm', 'Zion Studios', 'https://zionstudios.ph/product/groupbuy-ws-pbt-mizu-keycaps/', ARRAY['Philippines']::text[], '2024-08-13'::date),
    ('VWjhVhoCysX3gxC9Itql', 'Drop', 'https://drop.com/buy/drop-matt3o-mt3-susuwatari-custom-keycap-set?mode=guest_open', ARRAY['Global']::text[], '2018-11-01'::date)
) AS seed (keyset_id, vendor_name, url, regions, gb_end)
WHERE seed.keyset_id IN (SELECT id FROM seed_keysets);

INSERT INTO public.regions (name)
SELECT DISTINCT unnest(regions) FROM seed_listings
ON CONFLICT DO NOTHING;

INSERT INTO public.listings (keyset_id, vendor_name, url, gb_end)
SELECT keyset_id, vendor_name, url, gb_end FROM seed_listings;

-- No vendor has two listings with the same URL for a sampled keyset.
INSERT INTO public.listing_regions (listing_id, region_name)
SELECT listing.listing_id, unnest(seed.regions)
FROM seed_listings AS seed
JOIN public.listings AS listing
  ON listing.keyset_id = seed.keyset_id
  AND listing.vendor_name = seed.vendor_name
  AND listing.url IS NOT DISTINCT FROM seed.url;

UPDATE public.listings AS listing
SET ship_date = seed.ship_date,
    ship_date_precision = 'month'
FROM (
  VALUES
    ('04DHyIn28RdoheV2RwR0', 'DeskHero', '2022-01-01'::date),
    ('0BNBDddHIbxKKq1cXet9', 'DeskHero', '2021-03-01'::date),
    ('0TQOnqNkKJbSB2oxt7Ci', 'proto[Typist]', '2023-10-01'::date),
    ('0UAT5jFqaezZR4jUGLqj', 'DeskHero', '2022-07-01'::date),
    ('0ZOkofM5RRywFC2xqbsd', 'Omnitype', '2021-04-01'::date),
    ('1QGGUFMSkn3LrcmyOMA1', 'Ashkeebs', '2022-05-01'::date),
    ('1QoJiEQtsJoy5ZYqhkEV', 'DeskHero', '2021-11-01'::date),
    ('1iHyoS0raowBOsadtuFa', 'DeskHero', '2022-06-01'::date),
    ('21o8xlOiFXIkUNdrWcaP', 'Cannon Keys', '2026-01-01'::date),
    ('2FHQfRe48jMArWbEwRar', 'proto[Typist]', '2025-08-01'::date),
    ('2P7h8zqP7uosfax8zz3T', 'proto[Typist]', '2023-12-01'::date),
    ('2T9IGie1AOP5hSGBoNMx', 'DeskHero', '2021-10-01'::date),
    ('2aWNTqEXGNlz5mMRqPAW', 'Cannon Keys', '2020-04-01'::date),
    ('2knyuDLFPgNx6RL1HSEe', 'proto[Typist]', '2026-09-01'::date),
    ('GsZcIrsGIh6hHNtPQszm', 'Cannon Keys', '2025-01-01'::date)
) AS seed (keyset_id, vendor_name, ship_date)
WHERE listing.keyset_id = seed.keyset_id
  AND listing.vendor_name = seed.vendor_name
  AND listing.keyset_id IN (SELECT id FROM seed_keysets);

UPDATE public.keysets
SET notes = NULL
WHERE id = '04DHyIn28RdoheV2RwR0'
  AND notes = 'Desk[H]ero shipped January 2022'
  AND id IN (SELECT id FROM seed_keysets);

INSERT INTO public.kit_prices (keyset_id, listing_id, name, amount, currency)
SELECT listing.keyset_id, listing.listing_id, price.name, price.amount, 'USD'
FROM public.listings AS listing
CROSS JOIN (
  VALUES
    ('Classic Base', 65::numeric),
    ('Blue Base', 65::numeric),
    ('Novelties', 16::numeric),
    ('Classic Numpad', 12::numeric),
    ('Blue Numpad', 12::numeric)
) AS price(name, amount)
WHERE listing.keyset_id = '0IKFUJo5N9ChMAyTNqQz'
  AND listing.vendor_name = 'Divinikey'
  AND listing.url = 'https://divinikey.com/products/swg-space-cadet-keycaps'
  AND listing.keyset_id IN (SELECT id FROM seed_keysets)
ON CONFLICT DO NOTHING;

INSERT INTO public.color_systems (name, is_generic)
VALUES ('Pantone', false)
ON CONFLICT (name) DO NOTHING;

INSERT INTO public.colors (system_name, code, hex)
VALUES
  ('Pantone', '2008 C', '#eec06e'),
  ('Pantone', '2085 C', '#dfcde7'),
  ('Pantone', '4126 C', '#514064'),
  ('Pantone', '4119 C', '#3f3843')
ON CONFLICT (system_name, code) DO NOTHING;

-- Palette colours need a hex value. Other codes get theirs from the colour hex
-- lookup, which is not committed.
INSERT INTO public.colors (system_name, code, hex)
VALUES
  ('GMK ABS', 'WS1', NULL),
  ('GMK ABS', 'CR', NULL),
  ('Signature Plastics ABS', 'WA', NULL),
  ('Signature Plastics ABS', 'GTL', NULL),
  ('Signature Plastics ABS', 'RA', NULL),
  ('Signature Plastics ABS', 'VCJ', NULL),
  ('Signature Plastics ABS', 'BFK', NULL),
  ('Signature Plastics ABS', 'YDB', NULL),
  ('Signature Plastics ABS', 'BFP', '#0073a2'),
  ('Signature Plastics ABS', 'GD', '#63696a'),
  ('Signature Plastics ABS', 'WCK', NULL)
ON CONFLICT (system_name, code) DO NOTHING;

INSERT INTO public.keyset_colors (keyset_id, system_name, color_code)
SELECT seed.keyset_id, seed.system_name, seed.color_code
FROM (VALUES
  ('4RISZuuZy4k9O6467FHm', 'Pantone', '2008 C'),
  ('4RISZuuZy4k9O6467FHm', 'Pantone', '2085 C'),
  ('4RISZuuZy4k9O6467FHm', 'Pantone', '4126 C'),
  ('4RISZuuZy4k9O6467FHm', 'Pantone', '4119 C'),
  ('4RISZuuZy4k9O6467FHm', 'Generic', 'Purple'),
  ('4RISZuuZy4k9O6467FHm', 'Generic', 'Yellow'),
  ('0207tialbFK21qYCkra3', 'GMK ABS', 'WS1'),
  ('0207tialbFK21qYCkra3', 'GMK ABS', 'CR'),
  ('0DUMr7B0I7PmPddsM3w8', 'Signature Plastics ABS', 'WA'),
  ('0DUMr7B0I7PmPddsM3w8', 'Signature Plastics ABS', 'GTL'),
  ('0DUMr7B0I7PmPddsM3w8', 'Signature Plastics ABS', 'RA'),
  ('0DUMr7B0I7PmPddsM3w8', 'Signature Plastics ABS', 'VCJ'),
  ('0DUMr7B0I7PmPddsM3w8', 'Signature Plastics ABS', 'BFK'),
  ('0DUMr7B0I7PmPddsM3w8', 'Signature Plastics ABS', 'YDB'),
  ('0IKFUJo5N9ChMAyTNqQz', 'Signature Plastics ABS', 'BFP'),
  ('0IKFUJo5N9ChMAyTNqQz', 'Signature Plastics ABS', 'GD'),
  ('0IKFUJo5N9ChMAyTNqQz', 'Signature Plastics ABS', 'WCK'),
  ('0pUHAo8vCvTzgtdcHpmr', 'Signature Plastics ABS', 'BFP'),
  ('0pUHAo8vCvTzgtdcHpmr', 'Signature Plastics ABS', 'GD'),
  ('0pUHAo8vCvTzgtdcHpmr', 'Signature Plastics ABS', 'WCK')
) AS seed(keyset_id, system_name, color_code)
WHERE seed.keyset_id IN (SELECT id FROM seed_keysets)
ON CONFLICT (keyset_id, system_name, color_code) DO NOTHING;

UPDATE public.keyset_colors
SET is_primary = false, is_accent = false
WHERE keyset_id = '4RISZuuZy4k9O6467FHm' AND (is_primary OR is_accent)
  AND keyset_id IN (SELECT id FROM seed_keysets);

UPDATE public.keyset_colors
SET is_primary = color_code = '2085 C', is_accent = color_code = '2008 C'
WHERE keyset_id = '4RISZuuZy4k9O6467FHm'
  AND system_name = 'Pantone' AND color_code IN ('2085 C', '2008 C')
  AND keyset_id IN (SELECT id FROM seed_keysets);

UPDATE public.keyset_colors
SET is_primary = false, is_accent = false
WHERE keyset_id IN ('0IKFUJo5N9ChMAyTNqQz', '0pUHAo8vCvTzgtdcHpmr')
  AND (is_primary OR is_accent)
  AND keyset_id IN (SELECT id FROM seed_keysets);

UPDATE public.keyset_colors
SET is_primary = color_code = 'GD', is_accent = color_code = 'BFP'
WHERE keyset_id IN ('0IKFUJo5N9ChMAyTNqQz', '0pUHAo8vCvTzgtdcHpmr')
  AND system_name = 'Signature Plastics ABS' AND color_code IN ('GD', 'BFP')
  AND keyset_id IN (SELECT id FROM seed_keysets);

COMMIT;
