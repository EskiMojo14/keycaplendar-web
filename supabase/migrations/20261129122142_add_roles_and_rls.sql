CREATE TYPE private.app_role AS ENUM ('admin', 'editor');

CREATE TABLE private.user_roles (
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role private.app_role NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  assigned_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  PRIMARY KEY (user_id, role)
);

CREATE TABLE private.designer_users (
  designer_username text PRIMARY KEY
    REFERENCES public.designers(username) ON UPDATE CASCADE ON DELETE RESTRICT,
  auth_user_id uuid NOT NULL UNIQUE
    REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  linked_by uuid REFERENCES auth.users(id) ON DELETE SET NULL
);

ALTER TABLE private.user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE private.designer_users ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE
  private.user_roles,
  private.designer_users
  FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON TYPE private.app_role FROM PUBLIC, anon, authenticated, service_role;
GRANT USAGE ON TYPE private.app_role TO authenticated;
GRANT USAGE ON SCHEMA private TO authenticated;

ALTER FUNCTION private.apply_precision(public.date_precision, date)
  SET search_path = '';

CREATE FUNCTION private.has_any_role(allowed_roles private.app_role[])
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM private.user_roles
    WHERE user_id = (SELECT auth.uid())
      AND role = ANY (allowed_roles)
  );
$$;

REVOKE ALL ON FUNCTION private.has_any_role(private.app_role[])
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.has_any_role(private.app_role[])
  TO authenticated;

CREATE FUNCTION private.is_keyset_designer(p_keyset_id text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.designs
    JOIN public.designers
      ON designers.username = designs.designer_name
    JOIN private.designer_users
      ON designer_users.designer_username = designers.username
    WHERE designs.keyset_id = p_keyset_id
      AND designer_users.auth_user_id = (SELECT auth.uid())
  );
$$;

REVOKE ALL ON FUNCTION private.is_keyset_designer(text)
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.is_keyset_designer(text)
  TO authenticated;

CREATE FUNCTION public.current_roles()
RETURNS text[]
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT COALESCE(
    array_agg(role_name ORDER BY role_name),
    ARRAY[]::text[]
  )
  FROM (
    SELECT user_roles.role::text AS role_name
    FROM private.user_roles
    WHERE user_roles.user_id = (SELECT auth.uid())

    UNION

    SELECT 'designer'
    WHERE EXISTS (
      SELECT 1
      FROM private.designer_users
      WHERE designer_users.auth_user_id = (SELECT auth.uid())
    )
  ) AS user_roles;
$$;

CREATE FUNCTION public.link_designer_user(
  p_designer_username text,
  p_auth_user_id uuid
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF (SELECT auth.uid()) IS NULL
     OR NOT private.has_any_role(ARRAY['admin']::private.app_role[]) THEN
    RAISE EXCEPTION 'Only admins can link designer accounts'
      USING ERRCODE = '42501';
  END IF;

  INSERT INTO private.designer_users (
    designer_username,
    auth_user_id,
    linked_by
  )
  VALUES (
    p_designer_username,
    p_auth_user_id,
    (SELECT auth.uid())
  )
  ON CONFLICT (designer_username) DO UPDATE
  SET auth_user_id = EXCLUDED.auth_user_id,
      linked_by = EXCLUDED.linked_by;
END;
$$;

CREATE FUNCTION public.unlink_designer_user(p_designer_username text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF (SELECT auth.uid()) IS NULL
     OR NOT private.has_any_role(ARRAY['admin']::private.app_role[]) THEN
    RAISE EXCEPTION 'Only admins can unlink designer accounts'
      USING ERRCODE = '42501';
  END IF;

  DELETE FROM private.designer_users
  WHERE designer_username = p_designer_username;
END;
$$;

CREATE FUNCTION public.grant_editor(target_user_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF (SELECT auth.uid()) IS NULL
     OR NOT private.has_any_role(ARRAY['admin']::private.app_role[]) THEN
    RAISE EXCEPTION 'Only admins can grant editor access'
      USING ERRCODE = '42501';
  END IF;

  INSERT INTO private.user_roles (user_id, role, assigned_by)
  VALUES (target_user_id, 'editor', (SELECT auth.uid()))
  ON CONFLICT (user_id, role) DO NOTHING;
END;
$$;

CREATE FUNCTION public.revoke_editor(target_user_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF (SELECT auth.uid()) IS NULL
     OR NOT private.has_any_role(ARRAY['admin']::private.app_role[]) THEN
    RAISE EXCEPTION 'Only admins can revoke editor access'
      USING ERRCODE = '42501';
  END IF;

  DELETE FROM private.user_roles
  WHERE user_id = target_user_id
    AND role = 'editor';
END;
$$;

CREATE FUNCTION public.create_keyset(
  p_id text,
  p_profile text,
  p_colorway text,
  p_ic_date date,
  p_thumbnail text,
  p_details text,
  p_gb_launch date DEFAULT NULL,
  p_gb_end date DEFAULT NULL,
  p_status_override public.keyset_status DEFAULT NULL,
  p_manufacturer text DEFAULT NULL,
  p_sales_graph text DEFAULT NULL,
  p_notes text DEFAULT NULL,
  p_shipped boolean DEFAULT NULL,
  p_revision smallint DEFAULT NULL,
  p_eta date DEFAULT NULL,
  p_eta_precision public.date_precision DEFAULT NULL,
  p_ship_date date DEFAULT NULL,
  p_ship_date_precision public.date_precision DEFAULT NULL,
  p_original_eta date DEFAULT NULL,
  p_original_eta_precision public.date_precision DEFAULT NULL
)
RETURNS SETOF public.keysets_with_status
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  designer_username text;
BEGIN
  IF (SELECT auth.uid()) IS NULL THEN
    RAISE EXCEPTION 'Authentication is required to create a keyset'
      USING ERRCODE = '42501';
  END IF;

  SELECT designers.username
  INTO designer_username
  FROM public.designers
  JOIN private.designer_users
    ON designer_users.designer_username = designers.username
  WHERE designer_users.auth_user_id = (SELECT auth.uid());

  IF designer_username IS NULL THEN
    RAISE EXCEPTION 'A linked designer profile is required to create a keyset'
      USING ERRCODE = '42501';
  END IF;

  INSERT INTO public.keysets (
    id,
    profile,
    colorway,
    ic_date,
    gb_launch,
    gb_end,
    status_override,
    thumbnail,
    manufacturer,
    details,
    sales_graph,
    notes,
    shipped,
    revision,
    _eta,
    _eta_precision,
    _ship_date,
    _ship_date_precision,
    _original_eta,
    _original_eta_precision
  )
  VALUES (
    p_id,
    p_profile,
    p_colorway,
    p_ic_date,
    p_gb_launch,
    p_gb_end,
    p_status_override,
    p_thumbnail,
    p_manufacturer,
    p_details,
    p_sales_graph,
    p_notes,
    p_shipped,
    p_revision,
    p_eta,
    p_eta_precision,
    p_ship_date,
    p_ship_date_precision,
    p_original_eta,
    p_original_eta_precision
  );

  INSERT INTO public.designs (designer_name, keyset_id)
  VALUES (designer_username, p_id);

  RETURN QUERY
  SELECT keysets_with_status.*
  FROM public.keysets_with_status
  WHERE keysets_with_status.id = p_id;
END;
$$;

REVOKE ALL ON FUNCTION public.current_roles()
  FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.link_designer_user(text, uuid)
  FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.unlink_designer_user(text)
  FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.grant_editor(uuid)
  FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.revoke_editor(uuid)
  FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.create_keyset(
  text,
  text,
  text,
  date,
  text,
  text,
  date,
  date,
  public.keyset_status,
  text,
  text,
  text,
  boolean,
  smallint,
  date,
  public.date_precision,
  date,
  public.date_precision,
  date,
  public.date_precision
)
  FROM PUBLIC, anon, authenticated, service_role;

GRANT EXECUTE ON FUNCTION public.current_roles() TO authenticated;
GRANT EXECUTE ON FUNCTION public.link_designer_user(text, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.unlink_designer_user(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.grant_editor(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.revoke_editor(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.create_keyset(
  text,
  text,
  text,
  date,
  text,
  text,
  date,
  date,
  public.keyset_status,
  text,
  text,
  text,
  boolean,
  smallint,
  date,
  public.date_precision,
  date,
  public.date_precision,
  date,
  public.date_precision
)
  TO authenticated;

REVOKE ALL ON TABLE
  public.designers,
  public.designs,
  public.keysets,
  public.listings,
  public.manufacturers,
  public.profiles,
  public.vendors
  FROM anon, authenticated;
GRANT SELECT ON TABLE
  public.designers,
  public.designs,
  public.keysets,
  public.listings,
  public.manufacturers,
  public.profiles,
  public.vendors
  TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON TABLE
  public.designers,
  public.designs,
  public.keysets,
  public.listings,
  public.manufacturers,
  public.profiles,
  public.vendors
  TO authenticated;

REVOKE ALL ON TABLE public.keysets_with_status
  FROM anon, authenticated, service_role;
GRANT SELECT ON TABLE public.keysets_with_status
  TO anon, authenticated, service_role;

CREATE POLICY "Editors and admins can insert designers"
  ON public.designers FOR INSERT TO authenticated
  WITH CHECK (
    (SELECT private.has_any_role(ARRAY['admin', 'editor']::private.app_role[]))
  );
CREATE POLICY "Editors and admins can update designers"
  ON public.designers FOR UPDATE TO authenticated
  USING (
    (SELECT private.has_any_role(ARRAY['admin', 'editor']::private.app_role[]))
  )
  WITH CHECK (
    (SELECT private.has_any_role(ARRAY['admin', 'editor']::private.app_role[]))
  );
CREATE POLICY "Editors and admins can delete designers"
  ON public.designers FOR DELETE TO authenticated
  USING (
    (SELECT private.has_any_role(ARRAY['admin', 'editor']::private.app_role[]))
  );

CREATE POLICY "Editors and admins can insert designs"
  ON public.designs FOR INSERT TO authenticated
  WITH CHECK (
    (SELECT private.has_any_role(ARRAY['admin', 'editor']::private.app_role[]))
  );
CREATE POLICY "Editors and admins can update designs"
  ON public.designs FOR UPDATE TO authenticated
  USING (
    (SELECT private.has_any_role(ARRAY['admin', 'editor']::private.app_role[]))
  )
  WITH CHECK (
    (SELECT private.has_any_role(ARRAY['admin', 'editor']::private.app_role[]))
  );
CREATE POLICY "Editors and admins can delete designs"
  ON public.designs FOR DELETE TO authenticated
  USING (
    (SELECT private.has_any_role(ARRAY['admin', 'editor']::private.app_role[]))
  );

CREATE POLICY "Editors and admins can insert keysets"
  ON public.keysets FOR INSERT TO authenticated
  WITH CHECK (
    (SELECT private.has_any_role(ARRAY['admin', 'editor']::private.app_role[]))
  );
CREATE POLICY "Editors and designers can update keysets"
  ON public.keysets FOR UPDATE TO authenticated
  USING (
    (SELECT private.has_any_role(ARRAY['admin', 'editor']::private.app_role[]))
    OR (SELECT private.is_keyset_designer(id))
  )
  WITH CHECK (
    (SELECT private.has_any_role(ARRAY['admin', 'editor']::private.app_role[]))
    OR (SELECT private.is_keyset_designer(id))
  );
CREATE POLICY "Editors and designers can delete keysets"
  ON public.keysets FOR DELETE TO authenticated
  USING (
    (SELECT private.has_any_role(ARRAY['admin', 'editor']::private.app_role[]))
    OR (SELECT private.is_keyset_designer(id))
  );

CREATE POLICY "Editors and admins can insert listings"
  ON public.listings FOR INSERT TO authenticated
  WITH CHECK (
    (SELECT private.has_any_role(ARRAY['admin', 'editor']::private.app_role[]))
  );
CREATE POLICY "Editors and admins can update listings"
  ON public.listings FOR UPDATE TO authenticated
  USING (
    (SELECT private.has_any_role(ARRAY['admin', 'editor']::private.app_role[]))
  )
  WITH CHECK (
    (SELECT private.has_any_role(ARRAY['admin', 'editor']::private.app_role[]))
  );
CREATE POLICY "Editors and admins can delete listings"
  ON public.listings FOR DELETE TO authenticated
  USING (
    (SELECT private.has_any_role(ARRAY['admin', 'editor']::private.app_role[]))
  );

CREATE POLICY "Editors and admins can insert manufacturers"
  ON public.manufacturers FOR INSERT TO authenticated
  WITH CHECK (
    (SELECT private.has_any_role(ARRAY['admin', 'editor']::private.app_role[]))
  );
CREATE POLICY "Editors and admins can update manufacturers"
  ON public.manufacturers FOR UPDATE TO authenticated
  USING (
    (SELECT private.has_any_role(ARRAY['admin', 'editor']::private.app_role[]))
  )
  WITH CHECK (
    (SELECT private.has_any_role(ARRAY['admin', 'editor']::private.app_role[]))
  );
CREATE POLICY "Editors and admins can delete manufacturers"
  ON public.manufacturers FOR DELETE TO authenticated
  USING (
    (SELECT private.has_any_role(ARRAY['admin', 'editor']::private.app_role[]))
  );

CREATE POLICY "Editors and admins can insert profiles"
  ON public.profiles FOR INSERT TO authenticated
  WITH CHECK (
    (SELECT private.has_any_role(ARRAY['admin', 'editor']::private.app_role[]))
  );
CREATE POLICY "Editors and admins can update profiles"
  ON public.profiles FOR UPDATE TO authenticated
  USING (
    (SELECT private.has_any_role(ARRAY['admin', 'editor']::private.app_role[]))
  )
  WITH CHECK (
    (SELECT private.has_any_role(ARRAY['admin', 'editor']::private.app_role[]))
  );
CREATE POLICY "Editors and admins can delete profiles"
  ON public.profiles FOR DELETE TO authenticated
  USING (
    (SELECT private.has_any_role(ARRAY['admin', 'editor']::private.app_role[]))
  );

CREATE POLICY "Editors and admins can insert vendors"
  ON public.vendors FOR INSERT TO authenticated
  WITH CHECK (
    (SELECT private.has_any_role(ARRAY['admin', 'editor']::private.app_role[]))
  );
CREATE POLICY "Editors and admins can update vendors"
  ON public.vendors FOR UPDATE TO authenticated
  USING (
    (SELECT private.has_any_role(ARRAY['admin', 'editor']::private.app_role[]))
  )
  WITH CHECK (
    (SELECT private.has_any_role(ARRAY['admin', 'editor']::private.app_role[]))
  );
CREATE POLICY "Editors and admins can delete vendors"
  ON public.vendors FOR DELETE TO authenticated
  USING (
    (SELECT private.has_any_role(ARRAY['admin', 'editor']::private.app_role[]))
  );