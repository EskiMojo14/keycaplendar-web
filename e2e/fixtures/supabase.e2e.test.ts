import * as crypto from "node:crypto";

import { databaseFixtures, makeDbClient } from "./database";
import { seedKeysets } from "./keysets";
import { supabaseFixtures } from "./supabase";
import { expect, test as base } from "./test";

const test = base.extend(supabaseFixtures).extend(databaseFixtures);

test("concurrent retries create only one keyset", async ({ localDatabase, testStack }) => {
  const suffix = crypto.randomUUID();
  const user = crypto.randomUUID();
  const requestId = crypto.randomUUID();
  const profile = `Create profile ${suffix}`;
  const designer = `Create designer ${suffix}`;
  const colourway = `Create colourway ${suffix}`;
  testStack.defer(async () => {
    await localDatabase.sql`DELETE FROM public.keysets WHERE colorway = ${colourway}`;
    await localDatabase.sql`DELETE FROM public.profiles WHERE name = ${profile}`;
    await localDatabase.sql`DELETE FROM public.designers WHERE username = ${designer}`;
    await localDatabase.sql`DELETE FROM auth.users WHERE id = ${user}`;
  });
  await localDatabase.sql`INSERT INTO auth.users (id, email) VALUES (${user}, ${`${suffix}@example.com`})`;
  await localDatabase.sql`INSERT INTO private.user_roles (user_id, role) VALUES (${user}, 'editor')`;
  await localDatabase.sql`INSERT INTO public.profiles (name) VALUES (${profile})`;
  await localDatabase.sql`INSERT INTO public.designers (username) VALUES (${designer})`;

  const form = JSON.stringify({
    profile,
    colorway: colourway,
    ic_date: "2026-01-01",
    details: "https://example.com",
    thumbnail: "https://example.com/image.png",
    square_thumbnail: "https://example.com/square-image.png",
    supplemental_images: [],
    sales_images: [],
    gb_launch_precision: "day",
    designers: [designer],
    keyset_colors: [],
    listings: [],
    kit_prices: [],
  });
  await using first = await makeDbClient();
  await using second = await makeDbClient();
  await using cleanup = new AsyncDisposableStack();
  cleanup.defer(async () => {
    await first.sql`ROLLBACK`;
    await second.sql`ROLLBACK`;
  });
  await first.sql`BEGIN`;
  await second.sql`BEGIN`;
  await first.sql`SET LOCAL ROLE authenticated`;
  await second.sql`SET LOCAL ROLE authenticated`;
  await first.sql`SELECT set_config('request.jwt.claim.sub', ${user}, true)`;
  await second.sql`SELECT set_config('request.jwt.claim.sub', ${user}, true)`;
  const { rows: sessions } = await second.sql<{ pid: number }>`SELECT pg_backend_pid() AS pid`;
  const secondPid = sessions[0]?.pid;
  if (!secondPid) throw new Error("Missing database backend ID.");
  const firstResult = await first.sql<{ keyset_id: string; created: boolean }>`
    SELECT * FROM public.create_keyset_form_idempotent(${form}::jsonb, ${requestId}, ${"a".repeat(64)})
  `;
  const secondResult = second.sql<{ keyset_id: string; created: boolean }>`
    SELECT * FROM public.create_keyset_form_idempotent(${form}::jsonb, ${requestId}, ${"a".repeat(64)})
  `;
  await expect
    .poll(async () => {
      const { rows } = await localDatabase.sql<{ blocked: boolean }>`
        SELECT cardinality(pg_blocking_pids(${secondPid})) > 0 AS blocked
      `;
      return rows[0]?.blocked;
    })
    .toBe(true);
  await first.sql`COMMIT`;
  const retry = await secondResult;
  await second.sql`COMMIT`;
  expect(firstResult.rows[0]?.created).toBe(true);
  expect(retry.rows).toEqual([{ keyset_id: firstResult.rows[0]?.keyset_id, created: false }]);
  const { rows } = await localDatabase.sql<{ count: string }>`
    SELECT count(*) FROM public.keysets WHERE colorway = ${colourway}
  `;
  expect(rows[0]?.count).toBe("1");
});

test("concurrent designer deletions cannot leave a keyset without designers", async ({
  localDatabase,
  testStack,
}) => {
  const suffix = crypto.randomUUID();
  const profile = `Required profile ${suffix}`;
  const keysetId = `required-${suffix}`;
  const firstDesigner = `First designer ${suffix}`;
  const secondDesigner = `Second designer ${suffix}`;
  testStack.defer(async () => {
    await localDatabase.sql`DELETE FROM public.keysets WHERE id = ${keysetId}`;
    await localDatabase.sql`DELETE FROM public.profiles WHERE name = ${profile}`;
    await localDatabase.sql`
      DELETE FROM public.designers WHERE username IN (${firstDesigner}, ${secondDesigner})
    `;
  });
  await localDatabase.sql`INSERT INTO public.profiles (name) VALUES (${profile})`;
  await localDatabase.sql`
    INSERT INTO public.designers (username) VALUES (${firstDesigner}), (${secondDesigner})
  `;
  await seedKeysets([
    {
      id: keysetId,
      profile,
      colorway: "Collaboration",
      ic_date: "2026-01-01",
      thumbnail: "",
      details: "",
      designers: [firstDesigner, secondDesigner],
    },
  ]);

  await using first = await makeDbClient();
  await using second = await makeDbClient();
  await using cleanup = new AsyncDisposableStack();
  cleanup.defer(async () => {
    await first.sql`ROLLBACK`;
    await second.sql`ROLLBACK`;
  });
  await first.sql`BEGIN ISOLATION LEVEL REPEATABLE READ`;
  await second.sql`BEGIN ISOLATION LEVEL REPEATABLE READ`;
  const {
    rows: [secondSession],
  } = await second.sql<{ pid: number }>`
    SELECT pg_backend_pid() AS pid FROM public.designs WHERE keyset_id = ${keysetId} LIMIT 1
  `;
  if (!secondSession) throw new Error("Missing database backend ID.");
  await first.sql`DELETE FROM public.designers WHERE username = ${firstDesigner}`;
  const secondDeletion = expect(
    second.sql`DELETE FROM public.designers WHERE username = ${secondDesigner}`,
  ).rejects.toMatchObject({ code: "40001" });
  await expect
    .poll(async () => {
      const {
        rows: [session],
      } = await localDatabase.sql<{ blocked: boolean }>`
        SELECT cardinality(pg_blocking_pids(${secondSession.pid})) > 0 AS blocked
      `;
      return session?.blocked;
    })
    .toBe(true);
  await first.sql`COMMIT`;
  await secondDeletion;
  await second.sql`ROLLBACK`;
  const { rows } = await localDatabase.sql<{ designer_name: string }>`
    SELECT designer_name FROM public.designs WHERE keyset_id = ${keysetId}
  `;
  expect(rows).toEqual([{ designer_name: secondDesigner }]);
});

test("disposable database clients roll back and close after a failure", async ({
  localDatabase,
  testStack,
}) => {
  const userId = crypto.randomUUID();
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
  const suffix = crypto.randomUUID();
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
