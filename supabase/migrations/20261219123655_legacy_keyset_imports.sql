-- Keysets imported from the legacy site, which keep their legacy IDs. A later
-- import uses this to tell them apart from keysets created here, and removes
-- those deleted from the legacy site.
CREATE TABLE private.legacy_keysets (
  keyset_id text NOT NULL,
  CONSTRAINT legacy_keysets_pkey PRIMARY KEY (keyset_id),
  CONSTRAINT legacy_keysets_keyset_id_fkey FOREIGN KEY (keyset_id) REFERENCES public.keysets(id) ON DELETE CASCADE
);

ALTER TABLE private.legacy_keysets
  ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE private.legacy_keysets FROM PUBLIC, anon, authenticated, service_role;
