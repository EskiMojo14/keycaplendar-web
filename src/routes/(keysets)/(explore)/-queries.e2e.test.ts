import * as crypto from "node:crypto";

import { QueryClient } from "@tanstack/react-query";

import { keysetResultsOptions } from "#/routes/(keysets)/-result-queries";
import { AutocompleteField } from "#/shared/components/text-field/autocomplete-field/index.e2e.model";
import {
  test as base,
  expect,
  seedKeysets,
  seedListings,
  supabaseFixtures,
  testDesigners,
  testUserFixtures,
} from "#e2e/fixtures";

import { catalogueColourOptions, catalogueFilterOptions, exploreKeysetsOptions } from "./-queries";

const test = base.extend(supabaseFixtures).extend(testUserFixtures);

test("filter options only include catalogue values linked to a set", async ({
  page,
  supabase,
  supabaseAdmin,
  testStack,
}) => {
  const suffix = crypto.randomUUID();
  const profiles = [`Used profile ${suffix}`, `Unused profile ${suffix}`];
  const designers = [`Used designer ${suffix}`, `Unused designer ${suffix}`];
  const vendors = [`Used vendor ${suffix}`, `Unused vendor ${suffix}`];
  const regions = [`Used region ${suffix}`, `Unused region ${suffix}`];
  const systems = [`Used system ${suffix}`, `Unused system ${suffix}`];
  const ids = [`filter-options-a-${suffix}`, `filter-options-b-${suffix}`];
  const [profile, unusedProfile] = profiles;
  const [designer, unusedDesigner] = designers;
  const [vendor, unusedVendor] = vendors;
  const [region, unusedRegion] = regions;
  const [system, unusedSystem] = systems;
  if (
    !profile ||
    !unusedProfile ||
    !designer ||
    !unusedDesigner ||
    !vendor ||
    !unusedVendor ||
    !region ||
    !unusedRegion ||
    !system ||
    !unusedSystem
  ) {
    throw new Error("Missing filter option fixtures.");
  }
  testStack.defer(async () => {
    await supabaseAdmin.from("profiles").delete().in("name", profiles).throwOnError();
    await supabaseAdmin.from("designers").delete().in("username", designers).throwOnError();
    await supabaseAdmin.from("vendors").delete().in("name", vendors).throwOnError();
    await supabaseAdmin.from("regions").delete().in("name", regions).throwOnError();
    await supabaseAdmin.from("color_systems").delete().in("name", systems).throwOnError();
  });
  testStack.defer(async () => {
    await supabaseAdmin.from("keysets").delete().in("id", ids).throwOnError();
  });
  await supabaseAdmin
    .from("profiles")
    .insert(profiles.map((name) => ({ name })))
    .throwOnError();
  await supabaseAdmin
    .from("designers")
    .insert(designers.map((username) => ({ username })))
    .throwOnError();
  await supabaseAdmin
    .from("vendors")
    .insert(vendors.map((name) => ({ name })))
    .throwOnError();
  await supabaseAdmin
    .from("regions")
    .insert(regions.map((name) => ({ name })))
    .throwOnError();
  await supabaseAdmin
    .from("color_systems")
    .insert(systems.map((name) => ({ name })))
    .throwOnError();
  await supabaseAdmin
    .from("colors")
    .insert([
      { system_name: system, code: "Used", hex: "#123456" },
      { system_name: system, code: "Blue", hex: "#2196f3" },
      { system_name: system, code: "Red", hex: "#f44336" },
      { system_name: system, code: "Unused" },
      { system_name: unusedSystem, code: "Used" },
    ])
    .throwOnError();
  await seedKeysets(
    ids.map((id) => ({
      id,
      profile,
      colorway: "Example",
      ic_date: "2020-01-01",
      thumbnail: "",
      details: "",
      designers: [designer],
    })),
  );
  await supabaseAdmin
    .from("keyset_colors")
    .insert(
      ids.flatMap((keyset_id) =>
        ["Used", "Blue", "Red"].map((color_code) => ({
          keyset_id,
          system_name: system,
          color_code,
        })),
      ),
    )
    .throwOnError();
  await seedListings(supabaseAdmin, [
    { keyset_id: ids[0]!, vendor_name: vendor, regions: [region] },
    { keyset_id: ids[1]!, vendor_name: vendor, regions: [region] },
  ]);

  const client = new QueryClient();
  testStack.defer(() => client.clear());
  const colours = await client.query(catalogueColourOptions(supabase));
  const colourValue = JSON.stringify([system, "Used"]);
  expect(colours.filter((option) => option.value === colourValue)).toEqual([
    { value: colourValue, label: "Used", group: system, hex: "#123456" },
  ]);
  expect(colours.map(({ value }) => value)).not.toContain(JSON.stringify([system, "Unused"]));
  // Each system lists its colours in rainbow order rather than alphabetically.
  expect(colours.filter(({ group }) => group === system).map(({ label }) => label)).toEqual([
    "Red",
    "Blue",
    "Used",
  ]);
  expect(colours.map(({ value }) => value)).not.toContain(JSON.stringify([unusedSystem, "Used"]));

  for (const [kind, used, unused] of [
    ["profiles", profile, unusedProfile],
    ["designers", designer, unusedDesigner],
    ["vendors", vendor, unusedVendor],
    ["regions", region, unusedRegion],
  ] as const) {
    const options = await client.query(catalogueFilterOptions(supabase, kind));
    expect(options.filter(({ value }) => value === used)).toHaveLength(1);
    expect(options.map(({ value }) => value)).not.toContain(unused);
  }

  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/archive");
    await page.getByRole("button", { name: "Sort and filter" }).click();
    const sheet = page.getByRole("dialog", { name: "Sort and filter" });
    const colourField = new AutocompleteField(sheet.getByRole("combobox", { name: "Colours" }));
    // Typing narrows the list to the "Used" and "Unused" colours of every system.
    await colourField.search("used");
    const group = colourField.getGroup(system);
    expect(await colourField.scrollToOption(group)).toBe(true);
    await expect(group.getByRole("option", { name: "Used", exact: true })).toBeVisible();
    await expect(group.getByRole("option", { name: "Unused", exact: true })).toHaveCount(0);
    expect(await colourField.scrollToOption(colourField.getGroup(unusedSystem))).toBe(false);
    await page.keyboard.press("Escape");
  }
});

test("colour filters match exact systems before counting and pagination", async ({
  supabase,
  supabaseAdmin,
  testStack,
}) => {
  const suffix = crypto.randomUUID();
  const profile = `Colour filter ${suffix}`;
  const firstSystem = `First ${suffix}`;
  const secondSystem = `Second ${suffix}`;
  const ids = Array.from({ length: 4 }, (_, index) => `colour-filter-${suffix}-${index}`);
  testStack.defer(async () => {
    await supabaseAdmin.from("profiles").delete().eq("name", profile).throwOnError();
  });
  testStack.defer(async () => {
    await supabaseAdmin
      .from("color_systems")
      .delete()
      .in("name", [firstSystem, secondSystem])
      .throwOnError();
  });
  testStack.defer(async () => {
    await supabaseAdmin.from("keysets").delete().in("id", ids).throwOnError();
  });
  await supabaseAdmin.from("profiles").insert({ name: profile }).throwOnError();
  await supabaseAdmin
    .from("color_systems")
    .insert([{ name: firstSystem }, { name: secondSystem }])
    .throwOnError();
  await supabaseAdmin
    .from("colors")
    .insert([
      { system_name: firstSystem, code: "Red" },
      { system_name: secondSystem, code: "Red" },
      { system_name: secondSystem, code: "Blue" },
    ])
    .throwOnError();
  await seedKeysets(
    ids.map((id, index) => ({
      id,
      profile,
      colorway: `Example ${index}`,
      ic_date: "2020-01-01",
      thumbnail: "",
      details: "",
      designers: testDesigners,
    })),
  );
  await supabaseAdmin
    .from("keyset_colors")
    .insert([
      { keyset_id: ids[0]!, system_name: firstSystem, color_code: "Red" },
      { keyset_id: ids[0]!, system_name: secondSystem, color_code: "Blue" },
      { keyset_id: ids[1]!, system_name: firstSystem, color_code: "Red" },
      { keyset_id: ids[2]!, system_name: secondSystem, color_code: "Red" },
      { keyset_id: ids[2]!, system_name: secondSystem, color_code: "Blue" },
    ])
    .throwOnError();
  const firstRed = JSON.stringify([firstSystem, "Red"]);
  const secondBlue = JSON.stringify([secondSystem, "Blue"]);
  const secondRed = JSON.stringify([secondSystem, "Red"]);
  const client = new QueryClient();
  const selection = {
    sort: { sortBy: "name", sortDir: "asc" },
    groupBy: "profile",
    tab: "archive",
    profiles: [profile],
  } as const;
  const some = await client.infiniteQuery({
    ...keysetResultsOptions(
      supabase,
      ["colour-test", null],
      {
        ...selection,
        colours: [firstRed, secondBlue],
      },
      2,
    ),
    pages: 2,
  });
  const someEntries = some.pages.flatMap((page) => page.entries);
  expect(someEntries.map(({ keyset }) => keyset.id)).toEqual(ids.slice(0, 3));
  expect(someEntries.every(({ groupCount }) => groupCount === 3)).toBe(true);

  const every = await client.infiniteQuery(
    keysetResultsOptions(supabase, ["colour-test", null], {
      ...selection,
      colours: [firstRed, secondBlue],
      colourMatch: "every",
    }),
  );
  expect(every.pages[0]?.entries.map(({ keyset }) => keyset.id)).toEqual([ids[0]]);
  // Sets without recorded colours are kept.
  const excluded = await client.infiniteQuery(
    keysetResultsOptions(supabase, ["colour-test", null], {
      ...selection,
      colours: [firstRed],
      colourMatch: "exclude",
    }),
  );
  expect(excluded.pages[0]?.entries.map(({ keyset }) => keyset.id)).toEqual([ids[2], ids[3]]);
  expect(excluded.pages[0]?.entries.every(({ groupCount }) => groupCount === 2)).toBe(true);
  const exact = await client.infiniteQuery(
    keysetResultsOptions(supabase, ["colour-test", null], {
      ...selection,
      colours: [secondRed],
    }),
  );
  expect(exact.pages[0]?.entries.map(({ keyset }) => keyset.id)).toEqual([ids[2]]);
  const cleared = await client.infiniteQuery(
    keysetResultsOptions(supabase, ["colour-test", null], {
      ...selection,
      colours: [],
      colourMatch: "every",
    }),
  );
  expect(cleared.pages[0]?.entries.map(({ keyset }) => keyset.id)).toEqual(ids);
});

test("Explore filters statuses and pages in the requested order", async ({
  supabase,
  supabaseAdmin,
  testUser,
  testStack,
}) => {
  const suffix = crypto.randomUUID();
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
      designers: testDesigners,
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
    const options = exploreKeysetsOptions({
      supabase,
      accountId: null,
      tab,
      sort,
      groupBy: "profile",
    });
    const result = await client.infiniteQuery({ ...options, pages: 3 });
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
  const signedInOptions = exploreKeysetsOptions({
    supabase,
    accountId: testUser.id,
    tab: "archive",
    sort,
    groupBy: "profile",
  });
  const signedInResults = await client.infiniteQuery(signedInOptions);
  expect(signedInResults.pages[0]?.entries[0]?.groupCount).toBe(53);
  const visibleIds = signedInResults.pages.flatMap((page) =>
    page.entries.map(({ keyset }) => keyset.id),
  );
  expect(visibleIds).not.toContain(id(0));
  expect(visibleIds).toContain(id(1));
});

test("saved filters combine categories before pagination and respect account and hidden sets", async ({
  supabase,
  supabaseAdmin,
  testUser,
  testStack,
}) => {
  const suffix = crypto.randomUUID();
  const profile = `Saved filter ${suffix}`;
  const ids = Array.from({ length: 5 }, (_, index) => `saved-filter-${suffix}-${index}`);
  const other = await supabaseAdmin.auth.admin.createUser({
    email: `saved-filter-${suffix}@example.com`,
    password: crypto.randomUUID(),
    email_confirm: true,
  });
  if (other.error) throw other.error;
  const otherId = other.data.user.id;
  testStack.defer(async () => {
    const { error } = await supabaseAdmin.auth.admin.deleteUser(otherId);
    if (error) throw error;
  });
  testStack.defer(async () => {
    await supabaseAdmin.from("profiles").delete().eq("name", profile).throwOnError();
  });
  testStack.defer(async () => {
    await supabaseAdmin.from("keysets").delete().in("id", ids).throwOnError();
  });
  await supabaseAdmin.from("profiles").insert({ name: profile }).throwOnError();
  await seedKeysets(
    ids.map((id, index) => ({
      id,
      profile,
      colorway: `Example ${index}`,
      ic_date: "2020-01-01",
      thumbnail: "",
      details: "",
      designers: testDesigners,
    })),
  );
  await supabaseAdmin
    .from("user_keysets")
    .insert([
      { user_id: testUser.id, keyset_id: ids[0]!, category: "favorites" },
      { user_id: testUser.id, keyset_id: ids[1]!, category: "bought" },
      { user_id: testUser.id, keyset_id: ids[2]!, category: "favorites" },
      { user_id: testUser.id, keyset_id: ids[2]!, category: "bought" },
      { user_id: testUser.id, keyset_id: ids[3]!, category: "favorites" },
      { user_id: testUser.id, keyset_id: ids[3]!, category: "hidden" },
      { user_id: otherId, keyset_id: ids[4]!, category: "favorites" },
    ])
    .throwOnError();

  const anonymous = await supabase.rpc("keyset_results", { p_saved_categories: ["favorites"] });
  expect(anonymous.error?.code).toBe("42501");
  const signIn = await supabase.auth.signInWithPassword(testUser);
  if (signIn.error) throw signIn.error;
  const client = new QueryClient();
  testStack.defer(() => client.clear());
  const selection = {
    tab: "archive",
    sort: { sortBy: "name", sortDir: "asc" },
    groupBy: "profile",
    profiles: [profile],
  } as const;
  const favourites = keysetResultsOptions(
    supabase,
    ["saved-filter", testUser.id],
    { ...selection, savedCategories: ["favorites"] },
    1,
  );
  const bought = keysetResultsOptions(
    supabase,
    ["saved-filter", testUser.id],
    { ...selection, savedCategories: ["bought"] },
    1,
  );
  const both = keysetResultsOptions(
    supabase,
    ["saved-filter", testUser.id],
    { ...selection, savedCategories: ["favorites", "bought"] },
    1,
  );
  const favouriteResult = await client.infiniteQuery({ ...favourites, pages: 4 });
  const boughtResult = await client.infiniteQuery({ ...bought, pages: 4 });
  const combined = await client.infiniteQuery({ ...both, pages: 4 });
  expect(
    favouriteResult.pages.flatMap((page) => page.entries.map(({ keyset }) => keyset.id)),
  ).toEqual([ids[0], ids[2]]);
  expect(boughtResult.pages.flatMap((page) => page.entries.map(({ keyset }) => keyset.id))).toEqual(
    [ids[1], ids[2]],
  );
  expect(combined.pages.flatMap((page) => page.entries.map(({ keyset }) => keyset.id))).toEqual([
    ids[0],
    ids[1],
    ids[2],
  ]);
  expect(
    combined.pages.flatMap((page) => page.entries).map(({ groupCount }) => groupCount),
  ).toEqual([3, 3, 3]);
  expect(combined.pages[0]?.next).toBe(1);
  expect(combined.pages.at(-1)?.next).toBeUndefined();
});

test("profile filters apply before group counts and pagination", async ({
  supabase,
  supabaseAdmin,
  testStack,
}) => {
  const suffix = crypto.randomUUID();
  const profileA = `Filter A ${suffix}`;
  const profileB = `Filter B ${suffix}`;
  const profiles = [profileA, profileB];
  const ids = [`filter-0-${suffix}`, `filter-1-${suffix}`];
  testStack.defer(async () => {
    await supabaseAdmin.from("profiles").delete().in("name", profiles).throwOnError();
  });
  testStack.defer(async () => {
    await supabaseAdmin.from("keysets").delete().in("id", ids).throwOnError();
  });
  await supabaseAdmin
    .from("profiles")
    .insert(profiles.map((name) => ({ name })))
    .throwOnError();
  await seedKeysets(
    profiles.map((profile, index) => ({
      id: `filter-${index}-${suffix}`,
      profile,
      colorway: "Example",
      ic_date: "2020-01-01",
      gb_launch: "2025-01-01",
      thumbnail: "",
      details: "",
      designers: testDesigners,
    })),
  );
  const client = new QueryClient();
  const sort = { sortBy: "name", sortDir: "asc" } as const;
  const selected = exploreKeysetsOptions({
    supabase,
    accountId: null,
    tab: "archive",
    sort,
    groupBy: "designer",
    profiles: [profileA],
  });
  const selectedResult = await client.infiniteQuery(selected);
  const matching = selectedResult.pages.flatMap((page) => page.entries);
  expect(matching.map(({ keyset }) => keyset.id)).toEqual([`filter-0-${suffix}`]);
  expect(matching[0]?.groupCount).toBe(1);
  const none = exploreKeysetsOptions({
    supabase,
    accountId: null,
    tab: "archive",
    sort,
    groupBy: "designer",
    profiles: [],
  });
  const empty = await client.infiniteQuery(none);
  expect(empty.pages[0]?.entries).toEqual([]);
});

test("designer filters apply before group counts and expose all catalogue options", async ({
  supabase,
  supabaseAdmin,
  testStack,
}) => {
  const suffix = crypto.randomUUID();
  const profile = `Designer filter ${suffix}`;
  const selectedDesigner = `designer-filter-${suffix}-a`;
  const otherDesigner = `designer-filter-${suffix}-b`;
  const designers = [selectedDesigner, otherDesigner];
  const firstId = `designer-filter-${suffix}-first`;
  const sharedId = `designer-filter-${suffix}-shared`;
  const otherId = `designer-filter-${suffix}-other`;
  const ids = [firstId, sharedId, otherId];
  testStack.defer(async () => {
    await supabaseAdmin.from("keysets").delete().in("id", ids).throwOnError();
    await supabaseAdmin.from("designers").delete().in("username", designers).throwOnError();
    await supabaseAdmin.from("profiles").delete().eq("name", profile).throwOnError();
  });
  await supabaseAdmin.from("profiles").insert({ name: profile }).throwOnError();
  await supabaseAdmin
    .from("designers")
    .insert(designers.map((username) => ({ username })))
    .throwOnError();
  await seedKeysets([
    {
      id: firstId,
      profile,
      colorway: "First",
      ic_date: "2020-01-01",
      thumbnail: "",
      details: "",
      designers: [selectedDesigner],
    },
    {
      id: sharedId,
      profile,
      colorway: "Shared",
      ic_date: "2020-01-01",
      thumbnail: "",
      details: "",
      designers: [selectedDesigner, otherDesigner],
    },
    {
      id: otherId,
      profile,
      colorway: "Other",
      ic_date: "2020-01-01",
      thumbnail: "",
      details: "",
      designers: [otherDesigner],
    },
  ]);
  const client = new QueryClient();
  testStack.defer(() => client.clear());
  const sort = { sortBy: "name", sortDir: "asc" } as const;
  const options = exploreKeysetsOptions({
    supabase,
    accountId: null,
    tab: "archive",
    sort,
    groupBy: "designer",
    profiles: [profile],
    designers: [selectedDesigner],
  });
  const result = await client.infiniteQuery(options);
  expect(
    result.pages.flatMap((page) =>
      page.entries.map(({ keyset, group, groupCount }) => ({ id: keyset.id, group, groupCount })),
    ),
  ).toEqual([
    { id: firstId, group: selectedDesigner, groupCount: 2 },
    { id: sharedId, group: selectedDesigner, groupCount: 2 },
  ]);

  const excluded = exploreKeysetsOptions({
    supabase,
    accountId: null,
    tab: "archive",
    sort,
    groupBy: "designer",
    profiles: [profile],
    designers: [selectedDesigner],
    excludeDesigners: true,
  });
  const excludedResult = await client.infiniteQuery(excluded);
  expect(
    excludedResult.pages.flatMap((page) =>
      page.entries.map(({ keyset, group, groupCount }) => ({ id: keyset.id, group, groupCount })),
    ),
  ).toEqual([
    { id: otherId, group: otherDesigner, groupCount: 2 },
    { id: sharedId, group: otherDesigner, groupCount: 2 },
  ]);
  const excludedSets = await client.infiniteQuery(
    keysetResultsOptions(
      supabase,
      ["designer-exclusion", null],
      {
        tab: "archive",
        sort,
        groupBy: "profile",
        profiles: [profile],
        designers: [selectedDesigner],
        excludeDesigners: true,
      },
      10,
    ),
  );
  expect(
    excludedSets.pages.flatMap((page) =>
      page.entries.map(({ keyset, groupCount }) => ({ id: keyset.id, groupCount })),
    ),
  ).toEqual([{ id: otherId, groupCount: 1 }]);

  const excludedAll = await client.infiniteQuery(
    exploreKeysetsOptions({
      supabase,
      accountId: null,
      tab: "archive",
      sort,
      groupBy: "designer",
      profiles: [profile],
      designers: [],
      excludeDesigners: true,
    }),
  );
  expect(excludedAll.pages[0]?.entries).toEqual([]);

  const { data: designerOptions, error } = await supabase.rpc("catalogue_designers");
  if (error) throw error;
  expect(designerOptions).toEqual(expect.arrayContaining(designers));
});

test("Any Cherry follows profile tags before grouping and pagination", async ({
  supabase,
  supabaseAdmin,
  testStack,
}) => {
  const suffix = crypto.randomUUID();
  const profiles = [`Cherry A ${suffix}`, `Cherry B ${suffix}`, `Other ${suffix}`];
  const ids = profiles.map((_, index) => `cherry-filter-${suffix}-${index}`);
  const [first, second] = profiles;
  if (!first || !second) throw new Error("Missing Cherry profile fixtures.");
  testStack.defer(async () => {
    await supabaseAdmin.from("profiles").delete().in("name", profiles).throwOnError();
  });
  testStack.defer(async () => {
    await supabaseAdmin.from("keysets").delete().in("id", ids).throwOnError();
  });
  await supabaseAdmin
    .from("profiles")
    .insert(profiles.map((name, index) => ({ name, cherry: index === 0 })))
    .throwOnError();
  await seedKeysets(
    profiles.map((profile, index) => ({
      id: ids[index]!,
      profile,
      colorway: "Example",
      ic_date: "2020-01-01",
      thumbnail: "",
      details: "",
      designers: testDesigners,
    })),
  );
  const client = new QueryClient();
  testStack.defer(() => client.clear());
  const selection = {
    tab: "archive",
    sort: { sortBy: "name", sortDir: "asc" },
    groupBy: "designer",
    profiles,
    cherry: true,
  } as const;
  const options = keysetResultsOptions(supabase, ["cherry-test", null], selection, 1);
  const initial = await client.infiniteQuery({ ...options, pages: 3 });
  expect(
    initial.pages
      .flatMap((page) => page.entries)
      .map(({ keyset, groupCount }) => ({
        id: keyset.id,
        groupCount,
      })),
  ).toEqual([{ id: ids[0], groupCount: 1 }]);

  await supabaseAdmin.from("profiles").update({ cherry: true }).eq("name", second).throwOnError();
  client.removeQueries({ queryKey: options.queryKey });
  const updated = await client.infiniteQuery({ ...options, pages: 3 });
  expect(
    updated.pages
      .flatMap((page) => page.entries)
      .map(({ keyset, groupCount }) => ({
        id: keyset.id,
        groupCount,
      })),
  ).toEqual([
    { id: ids[0], groupCount: 2 },
    { id: ids[1], groupCount: 2 },
  ]);
  expect(updated.pages[0]?.next).toBe(1);
  expect(updated.pages.at(-1)?.next).toBeUndefined();

  const others = await client.infiniteQuery(
    keysetResultsOptions(supabase, ["cherry-test", null], { ...selection, cherry: false }),
  );
  expect(
    others.pages
      .flatMap((page) => page.entries)
      .map(({ keyset, groupCount }) => ({ id: keyset.id, groupCount })),
  ).toEqual([{ id: ids[2], groupCount: 1 }]);
});

test("excluded profiles are left out before counts", async ({
  supabase,
  supabaseAdmin,
  testStack,
}) => {
  const suffix = crypto.randomUUID();
  const designer = `Profile exclusion ${suffix}`;
  const profiles = [`Excluded ${suffix}`, `Kept ${suffix}`];
  const ids = profiles.map((_, index) => `profile-exclusion-${suffix}-${index}`);
  testStack.defer(async () => {
    await supabaseAdmin.from("designers").delete().eq("username", designer).throwOnError();
  });
  testStack.defer(async () => {
    await supabaseAdmin.from("profiles").delete().in("name", profiles).throwOnError();
  });
  testStack.defer(async () => {
    await supabaseAdmin.from("keysets").delete().in("id", ids).throwOnError();
  });
  await seedKeysets(
    profiles.map((profile, index) => ({
      id: ids[index]!,
      profile,
      colorway: "Example",
      ic_date: "2020-01-01",
      thumbnail: "",
      details: "",
      designers: [designer],
    })),
  );
  const client = new QueryClient();
  testStack.defer(() => client.clear());
  const loadExcluding = async (excluded: ReadonlyArray<string> | undefined) => {
    const { pages } = await client.infiniteQuery(
      keysetResultsOptions(supabase, ["profile-exclusion", null], {
        tab: "archive",
        sort: { sortBy: "name", sortDir: "asc" },
        groupBy: "designer",
        designers: [designer],
        profiles: excluded,
        excludeProfiles: true,
      }),
    );
    return pages
      .flatMap((page) => page.entries)
      .map(({ keyset, groupCount }) => ({ id: keyset.id, groupCount }));
  };

  expect(await loadExcluding(undefined)).toEqual([
    { id: ids[0], groupCount: 2 },
    { id: ids[1], groupCount: 2 },
  ]);
  expect(await loadExcluding(profiles.slice(0, 1))).toEqual([{ id: ids[1], groupCount: 1 }]);
  expect(await loadExcluding([])).toEqual([]);
});

test("shipping filters include unknown status as unshipped before counts and pagination", async ({
  supabase,
  supabaseAdmin,
  testStack,
}) => {
  const suffix = crypto.randomUUID();
  const profile = `Shipping ${suffix}`;
  const ids = Array.from({ length: 4 }, (_, index) => `shipping-${suffix}-${index}`);
  testStack.defer(async () => {
    await supabaseAdmin.from("profiles").delete().eq("name", profile).throwOnError();
  });
  testStack.defer(async () => {
    await supabaseAdmin.from("keysets").delete().in("id", ids).throwOnError();
  });
  await supabaseAdmin.from("profiles").insert({ name: profile }).throwOnError();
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
  await supabaseAdmin.from("keysets").update({ shipped: true }).eq("id", ids[0]!).throwOnError();
  await supabaseAdmin.from("keysets").update({ shipped: false }).eq("id", ids[1]!).throwOnError();
  await supabaseAdmin
    .from("keysets")
    .update({ shipped: null })
    .in("id", ids.slice(2))
    .throwOnError();
  const client = new QueryClient();
  testStack.defer(() => client.clear());
  const selection = {
    tab: "archive",
    sort: { sortBy: "name", sortDir: "asc" },
    groupBy: "profile",
    profiles: [profile],
  } as const;
  const unshipped = keysetResultsOptions(
    supabase,
    ["shipping-test", null],
    { ...selection, shipped: false },
    1,
  );
  const result = await client.infiniteQuery({ ...unshipped, pages: 4 });
  expect(
    result.pages
      .flatMap((page) => page.entries)
      .map(({ keyset, groupCount }) => ({
        id: keyset.id,
        groupCount,
      })),
  ).toEqual(ids.slice(1).map((id) => ({ id, groupCount: 3 })));
  expect(result.pages.at(-1)?.next).toBeUndefined();
  const shipped = keysetResultsOptions(
    supabase,
    ["shipping-test", null],
    { ...selection, shipped: true },
    1,
  );
  const shippedResult = await client.infiniteQuery(shipped);
  expect(
    shippedResult.pages[0]?.entries.map(({ keyset, groupCount }) => ({
      id: keyset.id,
      groupCount,
    })),
  ).toEqual([{ id: ids[0], groupCount: 1 }]);
  const all = keysetResultsOptions(supabase, ["shipping-test", null], selection, 10);
  const allResult = await client.infiniteQuery(all);
  expect(allResult.pages[0]?.entries.map(({ keyset }) => keyset.id)).toEqual(ids);
});

test("listing filters match one listing and count matching vendor occurrences before paging", async ({
  supabase,
  supabaseAdmin: admin,
  testStack,
}) => {
  const suffix = crypto.randomUUID();
  const profile = `Listing filters ${suffix}`;
  const north = `North ${suffix}`;
  const south = `South ${suffix}`;
  const europe = `Europe ${suffix}`;
  const asia = `Asia ${suffix}`;
  const ids = Array.from({ length: 4 }, (_, index) => `listing-filter-${suffix}-${index}`);
  const [shared, second, split, unlisted] = ids;
  if (!shared || !second || !split || !unlisted) throw new Error("Missing listing fixtures.");
  testStack.defer(async () => {
    await admin.from("profiles").delete().eq("name", profile).throwOnError();
    await admin.from("vendors").delete().in("name", [north, south]).throwOnError();
    await admin.from("regions").delete().in("name", [europe, asia]).throwOnError();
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
  await seedListings(admin, [
    { keyset_id: shared, vendor_name: north, regions: [europe, asia] },
    { keyset_id: shared, vendor_name: south, regions: [asia] },
    { keyset_id: second, vendor_name: north, regions: [europe] },
    { keyset_id: split, vendor_name: north, regions: [asia] },
    { keyset_id: split, vendor_name: south, regions: [europe] },
  ]);

  const client = new QueryClient();
  testStack.defer(() => client.clear());
  const selection = {
    tab: "archive",
    sort: { sortBy: "name", sortDir: "asc" },
    groupBy: "vendor",
    profiles: [profile],
    regions: [europe],
    vendors: [north],
  } as const;
  const options = keysetResultsOptions(supabase, ["listing-test", null], selection, 1);
  const result = await client.infiniteQuery({ ...options, pages: 3 });
  expect(
    result.pages
      .flatMap((page) => page.entries)
      .map(({ keyset, group, groupCount }) => ({
        id: keyset.id,
        group,
        groupCount,
      })),
  ).toEqual([
    { id: shared, group: north, groupCount: 2 },
    { id: second, group: north, groupCount: 2 },
  ]);
  expect(result.pages[0]?.next).toBe(1);
  expect(result.pages.at(-1)?.next).toBeUndefined();

  const regionOnly = await client.infiniteQuery({
    ...keysetResultsOptions(
      supabase,
      ["listing-test", null],
      {
        ...selection,
        vendors: undefined,
        regions: [europe, asia],
      },
      10,
    ),
  });
  expect(
    regionOnly.pages
      .flatMap((page) => page.entries)
      .filter(({ keyset }) => keyset.id === shared)
      .map(({ group }) => group),
  ).toEqual([north, south]);
  const europeOnly = await client.infiniteQuery(
    keysetResultsOptions(
      supabase,
      ["listing-test", null],
      {
        ...selection,
        vendors: undefined,
      },
      10,
    ),
  );
  expect(
    europeOnly.pages
      .flatMap((page) => page.entries)
      .filter(({ keyset }) => keyset.id === shared)
      .map(({ group }) => group),
  ).toEqual([north]);
  const unfiltered = await client.infiniteQuery(
    keysetResultsOptions(
      supabase,
      ["listing-test", null],
      {
        ...selection,
        groupBy: "none",
        vendors: undefined,
        regions: undefined,
      },
      10,
    ),
  );
  expect(unfiltered.pages[0]?.entries.map(({ keyset }) => keyset.id)).toEqual(ids);
  const unfilteredExcluded = await client.infiniteQuery(
    keysetResultsOptions(
      supabase,
      ["listing-test", null],
      {
        ...selection,
        groupBy: "none",
        vendors: undefined,
        regions: undefined,
        excludeRegions: true,
        excludeVendors: true,
      },
      10,
    ),
  );
  expect(unfilteredExcluded.pages[0]?.entries.map(({ keyset }) => keyset.id)).toEqual(ids);

  const excludedVendors = await client.infiniteQuery(
    keysetResultsOptions(
      supabase,
      ["listing-test", null],
      {
        ...selection,
        regions: undefined,
        excludeVendors: true,
      },
      10,
    ),
  );
  expect(
    excludedVendors.pages
      .flatMap((page) => page.entries)
      .map(({ keyset, group, groupCount }) => ({ id: keyset.id, group, groupCount })),
  ).toEqual([
    { id: shared, group: south, groupCount: 2 },
    { id: split, group: south, groupCount: 2 },
  ]);

  const excludedRegions = await client.infiniteQuery(
    keysetResultsOptions(
      supabase,
      ["listing-test", null],
      {
        ...selection,
        vendors: undefined,
        excludeRegions: true,
      },
      10,
    ),
  );
  expect(
    excludedRegions.pages
      .flatMap((page) => page.entries)
      .map(({ keyset, group, groupCount }) => ({ id: keyset.id, group, groupCount })),
  ).toEqual([
    { id: split, group: north, groupCount: 1 },
    { id: shared, group: south, groupCount: 1 },
  ]);

  const excludedListings = await client.infiniteQuery(
    keysetResultsOptions(
      supabase,
      ["listing-test", null],
      {
        ...selection,
        excludeRegions: true,
        excludeVendors: true,
      },
      10,
    ),
  );
  expect(
    excludedListings.pages
      .flatMap((page) => page.entries)
      .map(({ keyset, group, groupCount }) => ({ id: keyset.id, group, groupCount })),
  ).toEqual([{ id: shared, group: south, groupCount: 1 }]);

  for (const empty of [{ regions: [] }, { vendors: [] }]) {
    const none = await client.infiniteQuery(
      keysetResultsOptions(
        supabase,
        ["listing-test", null],
        {
          ...selection,
          ...empty,
        },
        10,
      ),
    );
    expect(none.pages[0]?.entries).toEqual([]);
  }
  for (const empty of [
    { regions: [], excludeRegions: true },
    { vendors: [], excludeVendors: true },
  ]) {
    const none = await client.infiniteQuery(
      keysetResultsOptions(
        supabase,
        ["listing-test", null],
        {
          ...selection,
          ...empty,
        },
        10,
      ),
    );
    expect(none.pages[0]?.entries).toEqual([]);
  }
});
