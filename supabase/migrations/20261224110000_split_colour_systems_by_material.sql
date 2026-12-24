-- GMK and Signature Plastics give ABS and PBT colours different codes, so each
-- material has its own colour system. Links from keysets follow the renames.
UPDATE public.color_systems
SET name = 'GMK ABS'
WHERE name = 'GMK';

INSERT INTO public.color_systems (name, is_generic)
VALUES
  ('GMK PBT', false),
  ('Signature Plastics PBT', false)
ON CONFLICT (name) DO NOTHING;

-- GMK's PBT codes all start with X.
UPDATE public.colors
SET system_name = 'GMK PBT'
WHERE system_name = 'GMK ABS'
  AND code ~* '^X[A-Z0-9]{2,3}$';

-- Signature Plastics' codes do not show their material, so its PBT codes are
-- listed. None is also an ABS code.
UPDATE public.colors
SET system_name = 'Signature Plastics PBT'
WHERE system_name = 'Signature Plastics ABS'
  AND upper(code) IN (
    'BCT', 'BDJ', 'BDO', 'BFB', 'BFC', 'BFD', 'BFE', 'BFF', 'BFG', 'BFH', 'BFV', 'BFW',
    'GAH', 'GCA', 'GCH', 'GDE', 'GDL', 'GDM', 'GEC', 'GGX', 'GHO', 'GJQ', 'GJW', 'GKK',
    'GKL', 'GKP', 'GMC', 'GQC', 'GQJ', 'GQN', 'GQP', 'GQT', 'GRA', 'GRZ', 'GSE', 'GSF',
    'GSG', 'GSH', 'GSJ', 'GSK', 'GSN', 'GSO', 'GSQ', 'GTK', 'GTP', 'GTW', 'NEM', 'NQ',
    'OAL', 'OAX', 'OAY', 'OAZ', 'OBB', 'OT', 'OW', 'RAA', 'RAG', 'RAR', 'RBD', 'RBH',
    'RBR', 'RCA', 'RCB', 'RCC', 'RCD', 'RCE', 'RCF', 'RCG', 'RCH', 'RCK', 'RCL', 'RCM',
    'RCP', 'RDP', 'TGJ', 'TGL', 'TGM', 'TT', 'UP', 'VAL', 'VAZ', 'VBD', 'VCA', 'VCB',
    'VCC', 'VCD', 'VCE', 'VCG', 'VCH', 'VCR', 'VCT', 'VDH', 'VDJ', 'VS', 'WAN', 'WAS',
    'WAT', 'WBK', 'WBR', 'WCS', 'WCV', 'WCX', 'WDG', 'WFJ', 'WFN', 'WGB', 'WGD', 'YAF',
    'YAM', 'YAS', 'YBT', 'YBV', 'YBX', 'YBZ', 'YCJ', 'YCR', 'YR'
  );
