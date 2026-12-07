import { randomUUID } from "node:crypto";

import { keysetsQuery, searchKeysetsQuery, type Keyset } from "#/shared/lib/keysets";
import { expect, supabaseFixtures, test as base } from "#e2e/fixtures";

const test = base.extend(supabaseFixtures);

test("searches keysets and related designers and colours through the Data API", async ({
  supabase,
  supabaseAdmin: admin,
  testStack,
}) => {
  const suffix = randomUUID();
  const firstId = `search-first-${suffix}`;
  const secondId = `search-second-${suffix}`;
  const profile = `Search profile ${suffix}`;
  const designer = `Search designer (*) ${suffix}`;
  const collaborator = `Collaborator ${suffix}`;
  const manufacturer = `Search manufacturer ${suffix}`;
  const colorSystem = `Search system ${suffix}`;
  const colorCode = `Search colour (*) ${suffix}`;
  const colorway = `Peach%_*,")\\${suffix}`;
  testStack.defer(async () => {
    await admin.from("profiles").delete().eq("name", profile).throwOnError();
  });
  testStack.defer(async () => {
    await admin.from("manufacturers").delete().eq("name", manufacturer).throwOnError();
  });
  testStack.defer(async () => {
    await admin.from("designers").delete().in("username", [designer, collaborator]).throwOnError();
  });
  testStack.defer(async () => {
    await admin.from("color_systems").delete().eq("name", colorSystem).throwOnError();
  });
  testStack.defer(async () => {
    await admin.from("keysets").delete().in("id", [firstId, secondId]).throwOnError();
  });
  await admin.from("profiles").insert({ name: profile }).throwOnError();
  await admin.from("manufacturers").insert({ name: manufacturer }).throwOnError();
  await admin
    .from("designers")
    .insert([{ username: designer }, { username: collaborator }])
    .throwOnError();
  await admin.from("color_systems").insert({ name: colorSystem }).throwOnError();
  await admin.from("colors").insert({ system_name: colorSystem, code: colorCode }).throwOnError();
  await admin
    .from("keysets")
    .insert([
      {
        id: firstId,
        profile,
        colorway,
        manufacturer,
        ic_date: "2026-01-01",
        thumbnail: "thumbnail",
        details: "",
      },
      {
        id: secondId,
        profile,
        colorway: `PeachXYZ${suffix}`,
        ic_date: "2026-01-01",
        thumbnail: "thumbnail",
        details: "",
      },
    ])
    .throwOnError();
  await admin
    .from("designs")
    .insert([
      { designer_name: designer, keyset_id: firstId },
      { designer_name: collaborator, keyset_id: firstId },
    ])
    .throwOnError();
  await admin
    .from("keyset_colors")
    .insert({ system_name: colorSystem, color_code: colorCode, keyset_id: firstId })
    .throwOnError();

  async function matchingIds(query: string) {
    const { data, error } = await searchKeysetsQuery(supabase, query).in("id", [firstId, secondId]);
    if (error) throw error;
    return data.map((keyset) => keyset.id).toSorted();
  }

  const { data: catalogue } = await keysetsQuery(supabase)
    .in("id", [firstId, secondId])
    .throwOnError();
  const { data: searchResults } = await searchKeysetsQuery(supabase, profile)
    .in("id", [firstId, secondId])
    .throwOnError();
  const resultSets: Array<Array<Keyset>> = [catalogue, searchResults];
  for (const keysets of resultSets) {
    expect(keysets).toHaveLength(2);
    expect(keysets.find(({ id }) => id === firstId)?.designers).toEqual(
      expect.arrayContaining([designer, collaborator]),
    );
    expect(keysets.find(({ id }) => id === firstId)?.designers).toHaveLength(2);
    expect(keysets.find(({ id }) => id === secondId)?.designers).toEqual([]);
  }

  expect(await matchingIds(profile.toLowerCase())).toEqual([firstId, secondId]);
  expect(await matchingIds(manufacturer)).toEqual([firstId]);
  expect(await matchingIds(designer)).toEqual([firstId]);
  expect(await matchingIds(colorCode)).toEqual([firstId]);
  expect(await matchingIds(`${profile} ${colorway}`)).toEqual([firstId]);
  expect(await matchingIds("Peach%")).toEqual([firstId]);
  expect.soft(await matchingIds("Peach%_")).toEqual([firstId]);
  expect.soft(await matchingIds("Peach%_*")).toEqual([firstId]);
  expect.soft(await matchingIds('*,")')).toEqual([firstId]);
  expect.soft(await matchingIds(`\\${suffix}`)).toEqual([firstId]);
  expect.soft(await matchingIds(colorway)).toEqual([firstId]);
  expect(await matchingIds(" ")).toEqual([]);
  const { data: emptySearch, error } = await searchKeysetsQuery(supabase, " ").limit(10);
  if (error) throw error;
  expect(emptySearch).toEqual([]);
  const { data: emptyRpcSearch, error: emptyRpcError } = await supabase.rpc("search_keysets", {
    p_query: "\t\n",
  });
  if (emptyRpcError) throw emptyRpcError;
  expect(emptyRpcSearch).toEqual([]);
});

test("ranks name matches ahead of related matches before limiting results", async ({
  supabase,
  supabaseAdmin: admin,
  testStack,
}) => {
  const suffix = randomUUID();
  const search = `rank-${suffix}`;
  const profile = `Ranking profile ${suffix}`;
  const designer = `Designer ${search}`;
  const ids = {
    exact: `exact-${suffix}`,
    prefix: `prefix-${suffix}`,
    substring: `substring-${suffix}`,
    related: `related-${suffix}`,
  };
  testStack.defer(async () => {
    await admin.from("profiles").delete().eq("name", profile).throwOnError();
  });

  testStack.defer(async () => {
    await admin.from("designers").delete().eq("username", designer).throwOnError();
  });
  testStack.defer(async () => {
    await admin.from("keysets").delete().in("id", Object.values(ids)).throwOnError();
  });
  await admin.from("profiles").insert({ name: profile }).throwOnError();
  await admin.from("designers").insert({ username: designer }).throwOnError();
  await admin
    .from("keysets")
    .insert([
      {
        id: ids.related,
        profile,
        colorway: "Other",
        ic_date: "2026-01-01",
        thumbnail: "",
        details: "",
      },
      {
        id: ids.substring,
        profile,
        colorway: `Before ${search}`,
        ic_date: "2026-01-01",
        thumbnail: "",
        details: "",
      },
      {
        id: ids.prefix,
        profile,
        colorway: `${search} after`,
        ic_date: "2026-01-01",
        thumbnail: "",
        details: "",
      },
      {
        id: ids.exact,
        profile,
        colorway: search,
        ic_date: "2026-01-01",
        thumbnail: "",
        details: "",
      },
    ])
    .throwOnError();
  await admin
    .from("designs")
    .insert({ designer_name: designer, keyset_id: ids.related })
    .throwOnError();

  const { data, error } = await searchKeysetsQuery(supabase, search.toUpperCase())
    .in("id", Object.values(ids))
    .limit(3);
  if (error) throw error;
  expect(data.map((keyset) => keyset.id)).toEqual([ids.exact, ids.prefix, ids.substring]);

  const { data: allMatches, error: allMatchesError } = await searchKeysetsQuery(
    supabase,
    search,
  ).in("id", Object.values(ids));
  if (allMatchesError) throw allMatchesError;
  expect(allMatches.map((keyset) => keyset.id)).toEqual([
    ids.exact,
    ids.prefix,
    ids.substring,
    ids.related,
  ]);
  expect(allMatches.find(({ id }) => id === ids.related)?.designers).toEqual([designer]);

  const { data: fullName, error: fullNameError } = await searchKeysetsQuery(
    supabase,
    `${profile} ${search}`,
  ).in("id", Object.values(ids));
  if (fullNameError) throw fullNameError;
  expect(fullName.map((keyset) => keyset.id)).toEqual([ids.exact, ids.prefix, ids.substring]);
});

test("finds misspelled names after literal matches without broadening short searches", async ({
  supabase,
  supabaseAdmin: admin,
  testStack,
}) => {
  const suffix = randomUUID();
  const profile = `Fuzzy ${suffix.slice(0, 8)}`;
  const exactId = `fuzzy-exact-${suffix}`;
  const typoId = `fuzzy-typo-${suffix}`;
  const unrelatedId = `fuzzy-unrelated-${suffix}`;
  const ids = [exactId, typoId, unrelatedId];
  testStack.defer(async () => {
    await admin.from("profiles").delete().eq("name", profile).throwOnError();
  });
  testStack.defer(async () => {
    await admin.from("keysets").delete().in("id", ids).throwOnError();
  });
  await admin.from("profiles").insert({ name: profile }).throwOnError();
  await admin
    .from("keysets")
    .insert([
      {
        id: exactId,
        profile,
        colorway: "Botancal",
        ic_date: "2026-01-01",
        thumbnail: "",
        details: "",
      },
      {
        id: typoId,
        profile,
        colorway: "Botanical",
        ic_date: "2026-01-01",
        thumbnail: "",
        details: "",
      },
      {
        id: unrelatedId,
        profile,
        colorway: "Sunflower",
        ic_date: "2026-01-01",
        thumbnail: "",
        details: "",
      },
    ])
    .throwOnError();

  const { data: matches, error } = await searchKeysetsQuery(supabase, "Botancal")
    .in("id", ids)
    .limit(2);
  if (error) throw error;
  expect(matches.map(({ id }) => id)).toEqual([exactId, typoId]);

  const { data: fullNameMatches, error: fullNameError } = await searchKeysetsQuery(
    supabase,
    `${profile} Botancal`,
  ).in("id", ids);
  if (fullNameError) throw fullNameError;
  expect(fullNameMatches.map(({ id }) => id)).toEqual([exactId, typoId]);

  const { data: shortMatches, error: shortError } = await searchKeysetsQuery(supabase, "sun").in(
    "id",
    ids,
  );
  if (shortError) throw shortError;
  expect(shortMatches.map(({ id }) => id)).toEqual([unrelatedId]);
});
