import { randomUUID } from "node:crypto";

import { databaseFixtures, makeDbClient } from "./database";
import { supabaseFixtures } from "./supabase";
import { expect, test as base } from "./test";

const test = base.extend(supabaseFixtures).extend(databaseFixtures);

test("disposable database clients roll back and close after a failure", async ({
  localDatabase,
  testStack,
}) => {
  const userId = randomUUID();
  const email = `disposable-'${userId}@example.com`;
  testStack.defer(async () => {
    await localDatabase.sql`DELETE FROM auth.users WHERE id = ${userId}`;
  });
  let backendId = 0;
  await expect(
    (async () => {
      await using client = await makeDbClient();
      await using cleanup = new AsyncDisposableStack();
      await client.sql`BEGIN`;
      cleanup.defer(async () => {
        await client.sql`ROLLBACK`;
      });
      const { rows } = await client.sql<{ pid: number }>`SELECT pg_backend_pid() AS pid`;
      backendId = rows[0]?.pid ?? 0;
      if (!backendId) throw new Error("Missing database backend ID.");
      await client.sql`INSERT INTO auth.users (id, email) VALUES (${userId}, ${email})`;
      const inserted = await client.sql`SELECT 1 FROM auth.users WHERE email = ${email}`;
      expect(inserted.rowCount).toBe(1);
      throw new Error("Test failure");
    })(),
  ).rejects.toThrow("Test failure");

  const users = await localDatabase.sql`SELECT 1 FROM auth.users WHERE id = ${userId}`;
  expect(users.rowCount).toBe(0);
  const sessions = await localDatabase.sql`SELECT 1 FROM pg_stat_activity WHERE pid = ${backendId}`;
  expect(sessions.rowCount).toBe(0);
});

test("the public client can read but cannot write catalogue records", async ({
  supabase,
  supabaseAdmin,
  testStack,
}) => {
  const suffix = randomUUID();
  const adminProfile = `admin-${suffix}`;
  const publicProfile = `public-${suffix}`;

  testStack.defer(async () => {
    await supabaseAdmin
      .from("profiles")
      .delete()
      .in("name", [adminProfile, publicProfile])
      .throwOnError();
  });
  await supabaseAdmin.from("profiles").insert({ name: adminProfile }).throwOnError();
  const { data, error } = await supabase
    .from("profiles")
    .select("name")
    .eq("name", adminProfile)
    .single();
  if (error) throw error;
  expect(data.name).toBe(adminProfile);

  const { error: insertError } = await supabase.from("profiles").insert({ name: publicProfile });
  expect(insertError).not.toBeNull();
});
