-- Lets editors choose which colours offer their hex for copying on keyset details.
ALTER TABLE public.colors
  ADD COLUMN allow_copy boolean NOT NULL DEFAULT false;
