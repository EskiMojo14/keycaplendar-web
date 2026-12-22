-- Codes that differ only in spacing, such as Pantone `100C` and `100 C`, are
-- the same colour, so they are unique ignoring spacing as well as case.
CREATE UNIQUE INDEX colors_system_code_loose_idx
  ON public.colors USING btree (system_name, lower(regexp_replace(code, '\s+', '', 'g')));

DROP INDEX public.colors_system_code_case_insensitive_idx;
