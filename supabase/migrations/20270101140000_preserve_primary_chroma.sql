-- Record that a palette saved from a keyset keeps its assigned primary's chroma.
-- Custom seed colours, and palettes saved before this, use Material's fixed chroma.
ALTER TABLE public.user_settings
  ADD COLUMN preserve_primary_chroma boolean NOT NULL DEFAULT false;
