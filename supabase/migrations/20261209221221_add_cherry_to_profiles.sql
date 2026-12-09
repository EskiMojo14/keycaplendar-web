ALTER TABLE public.profiles
  ADD COLUMN cherry boolean NOT NULL DEFAULT false;

UPDATE public.profiles
SET cherry = true
WHERE name IN ('GMK', 'ePBT', 'PBTfans', 'WS', 'Cherry', 'SWG', 'IFK');
