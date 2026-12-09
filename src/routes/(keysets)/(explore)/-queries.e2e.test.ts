import { randomUUID } from "node:crypto";

import { QueryClient } from "@tanstack/react-query";

import {
  seedKeysets,
  supabaseFixtures,
  testUserFixtures,
  test as base,
  expect,
} from "#e2e/fixtures";

import { exploreKeysetsOptions } from "./-queries";

const test = base.extend(supabaseFixtures).extend(testUserFixtures);

test("Explore filters statuses and pages in the requested order", async ({
  supabase,
  supabaseAdmin,
  testUser,
  testStack,
}) => {
  const suffix = randomUUID();
  const profile = `000 Explore ${suffix}`;
  const id = (index: number) => `explore-${suffix}-${index}`;
  const ids = Array.from({ length: 54 }, (_, index) => id(index));
  testStack.defer(async () => {
    await supabaseAdmin.from("profiles").delete().eq("name", profile).throwOnError();
  });
  testStack.defer(async () => {
    await supabaseAdmin.from("keysets").delete().in("id", ids).throwOnError();
  });
  await supabaseAdmin.from("profiles").insert({ name: profile }).throwOnError();
  await seedKeysets(
    ids.map((keysetId, index) => ({
      id: keysetId,
      profile,
      colorway: String(index).padStart(3, "0"),
      ic_date: "2020-01-01",
      gb_launch: index === 50 || index === 52 ? null : "2025-01-01",
      thumbnail: "",
      details: "",
      designers: ["eskimojo"],
    })),
  );
  await supabaseAdmin
    .from("keysets")
    .update({ status_override: "future" })
    .in("id", ids.slice(0, 48))
    .throwOnError();
  await supabaseAdmin
    .from("keysets")
    .update({ status_override: "ongoing" })
    .eq("id", id(48))
    .throwOnError();
  await supabaseAdmin
    .from("keysets")
    .update({ status_override: "closed" })
    .eq("id", id(49))
    .throwOnError();
  await supabaseAdmin
    .from("keysets")
    .update({ status_override: "canceled" })
    .in("id", [id(51), id(52)])
    .throwOnError();
  await supabaseAdmin
    .from("keysets")
    .update({ status_override: "future" })
    .eq("id", id(53))
    .throwOnError();
  const client = new QueryClient();
  const sort = { sortBy: "name", sortDir: "asc" } as const;
  for (const [tab, expected] of [
    ["calendar", [...ids.slice(0, 49), id(53)]],
    ["live", [id(48)]],
    ["ic", [id(50)]],
    ["previous", [id(49), id(51), id(52)]],
    ["timeline", [...ids.slice(0, 50), id(51), id(53)]],
    ["archive", ids],
  ] as const) {
    const options = exploreKeysetsOptions(supabase, null, tab, sort, "profile");
    const result = await client.infiniteQuery({ ...options, pages: 2 });
    const entries = result.pages
      .flatMap((page) => page.entries)
      .filter(({ keyset }) => keyset.profile === profile);
    const actual = entries.map(({ keyset }) => keyset.id);
    expect(actual, tab).toEqual(expected);
    expect(
      entries.every(({ groupCount }) => groupCount === expected.length),
      tab,
    ).toBe(true);
  }

  await supabaseAdmin
    .from("user_keysets")
    .insert({ user_id: testUser.id, keyset_id: id(0), category: "hidden" })
    .throwOnError();
  const { error } = await supabase.auth.signInWithPassword(testUser);
  if (error) throw error;
  const signedInOptions = exploreKeysetsOptions(supabase, testUser.id, "archive", sort, "profile");
  const signedInResults = await client.infiniteQuery(signedInOptions);
  expect(signedInResults.pages[0]?.entries[0]?.groupCount).toBe(53);
  const visibleIds = signedInResults.pages.flatMap((page) =>
    page.entries.map(({ keyset }) => keyset.id),
  );
  expect(visibleIds).not.toContain(id(0));
  expect(visibleIds).toContain(id(1));
});
