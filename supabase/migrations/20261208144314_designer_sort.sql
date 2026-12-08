CREATE OR REPLACE FUNCTION public.sort_designer(public.keysets_with_status)
RETURNS text
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $function$
  SELECT min(lower(designs.designer_name))
  FROM public.designs
  WHERE designs.keyset_id = $1.id;
$function$;