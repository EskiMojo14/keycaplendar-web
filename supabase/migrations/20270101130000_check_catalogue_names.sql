-- Reject blank and padded names, as materials, regions and colour systems do.
ALTER TABLE public.profiles
  ADD CONSTRAINT profiles_name_check CHECK (name <> '' AND name = btrim(name));

ALTER TABLE public.designers
  ADD CONSTRAINT designers_username_check CHECK (username <> '' AND username = btrim(username));

ALTER TABLE public.vendors
  ADD CONSTRAINT vendors_name_check CHECK (name <> '' AND name = btrim(name));

ALTER TABLE public.manufacturers
  ADD CONSTRAINT manufacturers_name_check CHECK (name <> '' AND name = btrim(name));
