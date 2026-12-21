import { DatabaseError } from "pg";

import type { DatabaseClient } from "./database";

/**
 * A banned admin that cannot sign in, so disposable test admins are never the
 * last admin and can be removed without bypassing last-admin protection. The
 * admin user list hides this ID locally.
 */
export const localTestAdmin = {
  id: "b6288c4c-f49d-4c54-8666-290b8451a3e2",
  email: "e2e-admin@example.invalid",
} as const;

/**
 * Adds the local test admin unless it exists already. Returns whether it was
 * added, so only the run that added it removes it.
 */
export async function addLocalTestAdmin(client: DatabaseClient) {
  const { id, email } = localTestAdmin;
  await client.sql`BEGIN`;
  try {
    const inserted = await client.sql`
      INSERT INTO auth.users (id, email, banned_until)
      VALUES (${id}, ${email}, '9999-12-31 23:59:59+00')
      ON CONFLICT (id) DO NOTHING
      RETURNING id
    `;
    const placeholder = await client.sql`
      SELECT 1 FROM auth.users
      WHERE id = ${id}
        AND email = ${email}
        AND email_confirmed_at IS NULL
        AND encrypted_password IS NULL
        AND NOT EXISTS (SELECT 1 FROM auth.identities WHERE user_id = ${id})
        AND NOT EXISTS (SELECT 1 FROM auth.sessions WHERE user_id = ${id})
    `;
    if (!placeholder.rowCount) {
      throw new Error("The local test admin conflicts with an existing user.");
    }
    await client.sql`
      INSERT INTO private.user_roles (user_id, role)
      VALUES (${id}, 'admin')
      ON CONFLICT (user_id, role) DO NOTHING
    `;
    await client.sql`COMMIT`;
    return inserted.rowCount === 1;
  } catch (error) {
    await client.sql`ROLLBACK`;
    throw error;
  }
}

/**
 * Removes the local test admin, unless it is the last admin: last-admin
 * protection keeps it then, which is harmless locally.
 */
export async function removeLocalTestAdmin(client: DatabaseClient) {
  try {
    await client.sql`DELETE FROM auth.users WHERE id = ${localTestAdmin.id}`;
  } catch (error) {
    if (!(error instanceof DatabaseError && error.code === lastAdminErrorCode)) throw error;
  }
}

/** The error code `private.prevent_last_admin_removal` raises. */
const lastAdminErrorCode = "23001";
