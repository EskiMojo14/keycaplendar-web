import * as crypto from "node:crypto";

import { QueryClient } from "@tanstack/react-query";

import type { KeysetGridEntry } from "#/routes/(keysets)/-components/keyset-group";
import { keysetSearchOptions } from "#/routes/(keysets)/search/-queries";
import { savedSetsOptions } from "#/routes/_signed-in/my-sets/-queries";
import {
  test as base,
  expect,
  seedKeysets,
  supabaseFixtures,
  testDesigners,
  testUserFixtures,
} from "#e2e/fixtures";

const test = base.extend(supabaseFixtures).extend(testUserFixtures);

test("vendor grouping deduplicates listings and sorts by the first vendor before paging", async ({
  supabase,
  supabaseAdmin: admin,
  testUser,
  testStack,
}) => {
  const suffix = crypto.randomUUID();
  const profile = `Vendors ${suffix}`;
  const north = `alpha Keys ${suffix}`;
  const south = `Zulu Keys ${suffix}`;
  const ids = Array.from({ length: 6 }, (_, index) => `vendor-${suffix}-${index}`);
  const [shared, southOnly, northOnly, unlisted, secondSouth, secondNorth] = ids;
  if (!shared || !southOnly || !northOnly || !unlisted || !secondSouth || !secondNorth) {
    throw new Error("Vendor keyset fixtures are required.");
  }
  testStack.defer(async () => {
    await admin.from("profiles").delete().eq("name", profile).throwOnError();
    await admin.from("vendors").delete().in("name", [north, south]).throwOnError();
  });
  testStack.defer(async () => {
    await admin.from("keysets").delete().in("id", ids).throwOnError();
  });
  await admin.from("profiles").insert({ name: profile }).throwOnError();
  await admin
    .from("vendors")
    .insert([
      { name: north, country: "GB" },
      { name: south, country: "GB" },
    ])
    .throwOnError();
  await seedKeysets(
    ids.map((id, index) => ({
      id,
      profile,
      colorway: String(index),
      ic_date: "2020-01-01",
      thumbnail: "",
      details: "",
      designers: testDesigners,
    })),
  );
  await admin
    .from("listings")
    .insert([
      { keyset_id: shared, vendor_name: north },
      { keyset_id: shared, vendor_name: south },
      { keyset_id: shared, vendor_name: north },
      { keyset_id: southOnly, vendor_name: south },
      { keyset_id: northOnly, vendor_name: north },
      { keyset_id: secondSouth, vendor_name: south },
      { keyset_id: secondNorth, vendor_name: north },
    ])
    .throwOnError();
  const client = new QueryClient();
  testStack.defer(() => client.clear());
  for (const sortDir of ["asc", "desc"] as const) {
    const options = keysetSearchOptions({
      supabase,
      accountId: null,
      searchTerm: profile,
      sort: { sortBy: "vendor", sortDir },
      groupBy: "vendor",
      pageSize: 2,
    });
    const first = await client.infiniteQuery(options);
    expect(first.pages[0]?.entries).toHaveLength(2);
    expect(first.pages[0]?.entries.map(({ groupCount }) => groupCount)).toEqual([3, 3]);
    const result = await client.infiniteQuery({ ...options, pages: 4 });
    const entries = result.pages.flatMap((page) => page.entries);
    expect(entries).toHaveLength(7);
    expect(entries.map(({ groupCount }) => groupCount)).toEqual([3, 3, 3, 3, 3, 3, 1]);
    expect(entries.slice(0, 2)).toEqual(first.pages[0]?.entries);
    expect(groupRuns(entries)).toEqual(
      sortDir === "asc" ? [north, south, "No vendor"] : [south, north, "No vendor"],
    );
    expect(entries.filter(({ keyset }) => keyset.id === shared).map(({ group }) => group)).toEqual(
      sortDir === "asc" ? [north, south] : [south, north],
    );
    const sharedVendors = entries.find(({ keyset }) => keyset.id === shared)?.keyset.vendors;
    expect(new Set(sharedVendors)).toEqual(new Set([north, south]));
    expect(result.pages.at(-1)?.next).toBeUndefined();
    const ungrouped = await client.infiniteQuery({
      ...keysetSearchOptions({
        supabase,
        accountId: null,
        searchTerm: profile,
        sort: { sortBy: "vendor", sortDir },
        groupBy: "none",
        pageSize: 2,
      }),
      pages: 3,
    });
    expect(ungrouped.pages.flatMap((page) => page.entries.map(({ keyset }) => keyset.id))).toEqual(
      sortDir === "asc"
        ? [shared, northOnly, secondNorth, southOnly, secondSouth, unlisted]
        : [southOnly, secondSouth, shared, northOnly, secondNorth, unlisted],
    );
  }

  await admin
    .from("user_keysets")
    .insert([
      { user_id: testUser.id, keyset_id: shared, category: "hidden" },
      { user_id: testUser.id, keyset_id: shared, category: "favorites" },
    ])
    .throwOnError();
  const { error } = await supabase.auth.signInWithPassword(testUser);
  if (error) throw error;
  const visible = await client.infiniteQuery({
    ...keysetSearchOptions({
      supabase,
      accountId: testUser.id,
      searchTerm: profile,
      sort: { sortBy: "vendor", sortDir: "asc" },
      groupBy: "vendor",
      pageSize: 2,
    }),
    pages: 3,
  });
  const visibleEntries = visible.pages.flatMap((page) => page.entries);
  expect(visibleEntries.map(({ groupCount }) => groupCount)).toEqual([2, 2, 2, 2, 1]);
  expect(visibleEntries.some(({ keyset }) => keyset.id === shared)).toBe(false);
  const saved = await client.infiniteQuery(
    savedSetsOptions({
      supabase,
      accountId: testUser.id,
      category: "favorites",
      sort: { sortBy: "vendor", sortDir: "asc" },
      groupBy: "vendor",
    }),
  );
  expect(
    saved.pages[0]?.entries.map(({ keyset, group, groupCount }) => ({
      id: keyset.id,
      group,
      groupCount,
    })),
  ).toEqual([
    { id: shared, group: north, groupCount: 1 },
    { id: shared, group: south, groupCount: 1 },
  ]);
});

function groupRuns(entries: Array<KeysetGridEntry>) {
  return entries
    .filter((entry, index) => entry.group !== entries[index - 1]?.group)
    .map(({ group }) => group);
}

test("grouped pagination completes each group before starting the next", async ({
  supabase,
  supabaseAdmin: admin,
  testUser,
  testStack,
}) => {
  const suffix = crypto.randomUUID();
  const search = `Grouping ${suffix}`;
  const profiles = [`${search} A`, `${search} B`];
  const designers = [`Alice ${suffix}`, `Zoe ${suffix}`];
  const [alice, zoe] = designers;
  if (!alice || !zoe) throw new Error("Designer fixtures are required.");
  const ids = Array.from({ length: 54 }, (_, index) => `group-${suffix}-${index}`);
  const firstId = ids[0];
  const undatedId = ids[12];
  const staleUndatedId = ids[2];
  const quarterId = ids[4];
  const februaryId = ids[8];
  const monthId = ids[16];
  if (!firstId || !undatedId || !staleUndatedId || !quarterId || !februaryId || !monthId) {
    throw new Error("Keyset fixtures are required.");
  }
  testStack.defer(async () => {
    await admin.from("profiles").delete().in("name", profiles).throwOnError();
    await admin.from("designers").delete().in("username", designers).throwOnError();
  });
  testStack.defer(async () => {
    await admin.from("keysets").delete().in("id", ids).throwOnError();
  });
  await admin
    .from("profiles")
    .insert(profiles.map((name) => ({ name })))
    .throwOnError();
  await admin
    .from("designers")
    .insert(designers.map((username) => ({ username })))
    .throwOnError();
  await seedKeysets(
    ids.map((id, index) => ({
      id,
      profile: `${search} ${index % 2 === 0 ? "A" : "B"}`,
      colorway: String(index).padStart(3, "0"),
      ic_date: index % 4 < 2 ? "1000-01-01" : "1001-02-01",
      gb_launch: index % 4 < 2 ? "1000-01-01" : "1001-02-01",
      thumbnail: "",
      details: "",
      designers: index === 0 ? [alice, zoe] : [index < 50 ? alice : zoe],
    })),
  );
  const client = new QueryClient();
  testStack.defer(() => client.clear());
  for (const [groupBy, firstGroupCount] of [
    ["profile", 27],
    ["designer", 50],
    ["gb_launch", 28],
    ["ic_date", 28],
  ] as const) {
    const sort = { sortBy: "ic_date", sortDir: "asc" } as const;
    const options = keysetSearchOptions({
      supabase,
      accountId: null,
      searchTerm: search,
      sort,
      groupBy,
    });
    const first = await client.infiniteQuery(options);
    expect(first.pages[0]?.entries, groupBy).toHaveLength(24);
    expect(first.pages[0]?.entries[0]?.groupCount, groupBy).toBe(firstGroupCount);
    const result = await client.infiniteQuery({ ...options, pages: 3 });
    const entries = result.pages.flatMap((page) => page.entries);
    const runs = groupRuns(entries);
    expect(runs, groupBy).toHaveLength(2);
    expect(new Set(runs).size, groupBy).toBe(2);
    expect(entries.slice(0, 24), groupBy).toEqual(first.pages[0]?.entries);
    expect(
      new Set(entries.map(({ group, keyset }) => JSON.stringify([group, keyset.id]))).size,
    ).toBe(entries.length);
    for (const group of runs) {
      const members = entries.filter((entry) => entry.group === group);
      expect(members.every(({ groupCount }) => groupCount === members.length)).toBe(true);
      const dates = members.map(({ keyset }) => keyset.ic_date);
      expect(dates, `${groupBy}: ${group}`).toEqual(dates.toSorted());
    }
    expect(new Set(entries.map(({ keyset }) => keyset.id)), groupBy).toEqual(new Set(ids));
    if (groupBy === "designer") {
      expect(runs).toEqual([alice, zoe]);
      expect(entries).toHaveLength(55);
      const collaborations = entries.filter(({ keyset }) => keyset.id === firstId);
      expect(collaborations.map(({ group }) => group)).toEqual([alice, zoe]);
      expect(collaborations.every(({ keyset }) => keyset.designers.length === 2)).toBe(true);
    } else {
      expect(entries).toHaveLength(54);
    }
    const descendingOptions = keysetSearchOptions({
      supabase,
      accountId: null,
      searchTerm: search,
      sort: { sortBy: "ic_date", sortDir: "desc" },
      groupBy,
    });
    const descending = await client.infiniteQuery({ ...descendingOptions, pages: 3 });
    expect(groupRuns(descending.pages.flatMap((page) => page.entries)), groupBy).toEqual(
      runs.toReversed(),
    );
  }

  const ranked = await supabase
    .rpc("search_keysets", { p_query: search })
    .select("id")
    .throwOnError();
  const relevance = await client.infiniteQuery({
    ...keysetSearchOptions({
      supabase,
      accountId: null,
      searchTerm: search,
      sort: { sortBy: "relevance", sortDir: "asc" },
      groupBy: "none",
    }),
    pages: 3,
  });
  expect(relevance.pages.flatMap((page) => page.entries.map(({ keyset }) => keyset.id))).toEqual(
    ranked.data.map(({ id }) => id),
  );

  await admin
    .from("keysets")
    .update({ gb_launch_precision: "year" })
    .eq("id", firstId)
    .throwOnError();
  await admin
    .from("keysets")
    .update({ gb_launch_precision: "quarter" })
    .eq("id", quarterId)
    .throwOnError();
  await admin
    .from("keysets")
    .update({ gb_launch_precision: "month" })
    .eq("id", monthId)
    .throwOnError();
  await admin
    .from("keysets")
    .update({ gb_launch: "1000-02-01" })
    .eq("id", februaryId)
    .throwOnError();
  await admin.from("keysets").update({ gb_launch: null }).eq("id", undatedId).throwOnError();
  await admin
    .from("keysets")
    .update({ gb_launch: null, gb_launch_precision: "quarter" })
    .eq("id", staleUndatedId)
    .throwOnError();
  const ascendingPrecisions = await client.infiniteQuery({
    ...keysetSearchOptions({
      supabase,
      accountId: null,
      searchTerm: search,
      sort: { sortBy: "gb_launch", sortDir: "asc" },
      groupBy: "gb_launch",
    }),
    pages: 3,
  });
  const ascendingEntries = ascendingPrecisions.pages.flatMap((page) => page.entries);
  expect(groupRuns(ascendingEntries)).toEqual([
    "January 1000",
    "February 1000",
    "Q1 1000",
    "1000",
    "February 1001",
    "No date",
  ]);
  const descendingPrecisions = await client.infiniteQuery({
    ...keysetSearchOptions({
      supabase,
      accountId: null,
      searchTerm: search,
      sort: { sortBy: "gb_launch", sortDir: "desc" },
      groupBy: "gb_launch",
    }),
    pages: 3,
  });
  const descendingEntries = descendingPrecisions.pages.flatMap((page) => page.entries);
  expect(groupRuns(descendingEntries)).toEqual([
    "February 1001",
    "February 1000",
    "January 1000",
    "Q1 1000",
    "1000",
    "No date",
  ]);
  for (const entries of [ascendingEntries, descendingEntries]) {
    expect(entries.findLast(({ group }) => group === "January 1000")?.keyset.id).toBe(monthId);
  }
  const undatedByName = await client.infiniteQuery({
    ...keysetSearchOptions({
      supabase,
      accountId: null,
      searchTerm: search,
      sort: { sortBy: "name", sortDir: "asc" },
      groupBy: "gb_launch",
    }),
    pages: 3,
  });
  expect(
    undatedByName.pages
      .flatMap((page) => page.entries)
      .filter(({ group }) => group === "No date")
      .map(({ keyset }) => keyset.id),
  ).toEqual([staleUndatedId, undatedId]);
  const ungrouped = await client.infiniteQuery({
    ...keysetSearchOptions({
      supabase,
      accountId: null,
      searchTerm: search,
      sort: { sortBy: "gb_launch", sortDir: "asc" },
      groupBy: "none",
    }),
    pages: 3,
  });
  const launchOrder = ungrouped.pages
    .flatMap((page) => page.entries.map(({ keyset }) => keyset.id))
    .filter((id) => [firstId, quarterId, februaryId, monthId].includes(id));
  expect(launchOrder).toEqual([monthId, februaryId, quarterId, firstId]);

  await admin
    .from("user_keysets")
    .insert(ids.map((keyset_id) => ({ user_id: testUser.id, keyset_id, category: "hidden" })))
    .throwOnError();
  const { error } = await supabase.auth.signInWithPassword(testUser);
  if (error) throw error;
  const hidden = await client.infiniteQuery({
    ...savedSetsOptions({
      supabase,
      accountId: testUser.id,
      category: "hidden",
      sort: { sortBy: "name", sortDir: "asc" },
      groupBy: "designer",
    }),
    pages: 3,
  });
  const hiddenEntries = hidden.pages.flatMap((page) => page.entries);
  expect(hiddenEntries).toHaveLength(55);
  expect(groupRuns(hiddenEntries)).toEqual([alice, zoe]);
  const excluded = await client.infiniteQuery(
    keysetSearchOptions({
      supabase,
      accountId: testUser.id,
      searchTerm: search,
      sort: { sortBy: "name", sortDir: "asc" },
      groupBy: "designer",
    }),
  );
  expect(excluded.pages[0]?.entries).toEqual([]);
  await supabase.auth.signOut();
  client.clear();
  const anonymous = await client.infiniteQuery({
    ...keysetSearchOptions({
      supabase,
      accountId: null,
      searchTerm: search,
      sort: { sortBy: "name", sortDir: "asc" },
      groupBy: "none",
    }),
    pages: 3,
  });
  expect(anonymous.pages.flatMap((page) => page.entries)).toHaveLength(54);
  const denied = await supabase.rpc("keyset_results", { p_category: "hidden" });
  expect(denied.error?.code).toBe("42501");
});
