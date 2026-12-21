import * as util from "node:util";

import { connectDatabase } from "./fixtures/database";
import { getLocalSupabase } from "./fixtures/local-supabase";

interface LocalAuthUser {
  id: string;
}

async function promoteLocalAdmin(email: string): Promise<void> {
  await using database = await connectDatabase(getLocalSupabase().databaseUrl);
  const { rows } = await database.sql<LocalAuthUser>`
    SELECT id FROM auth.users WHERE lower(email) = lower(${email})
  `;
  const [user] = rows;

  if (!user) {
    throw new Error(`No local Auth user found for ${email}. Sign in locally first.`);
  }

  const result = await database.sql`
    INSERT INTO private.user_roles (user_id, role)
    VALUES (${user.id}, 'admin')
    ON CONFLICT (user_id, role) DO NOTHING
    RETURNING user_id
  `;
  const message = result.rowCount === 1 ? "Granted admin access to" : "Already admin:";
  console.log(`${message} ${email} in local Supabase.`);
}

const { values } = util.parseArgs({
  options: { email: { type: "string" } },
  strict: true,
});
const email = values.email?.trim();
if (!email) {
  throw new Error("Usage: vpr supabase:promote-local-admin --email <local-auth-email>");
}

await promoteLocalAdmin(email);
