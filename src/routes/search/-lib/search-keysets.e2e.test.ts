import { randomUUID } from "node:crypto";

import { createClient } from "@supabase/supabase-js";

import { createTest, expect } from "#e2e/fixtures";
import { getLocalSupabase } from "#e2e/fixtures/local-supabase";
import type { Database } from "#types/supabase.gen";

const test = createTest({});

test("searches keysets and related designers and colours through the Data API", async () => {
  const suffix = randomUUID();
  const firstId = `search-first-${suffix}`;
  const secondId = `search-second-${suffix}`;
  const profile = `Search profile ${suffix}`;
  const designer = `Search designer (*) ${suffix}`;
  const manufacturer = `Search manufacturer ${suffix}`;
  const colorSystem = `Search system ${suffix}`;
  const colorCode = `Search colour (*) ${suffix}`;
  const colorway = `Peach%_*,")\\${suffix}`;
  const local = getLocalSupabase();
  const supabase = createClient<Database>(local.url, local.publishableKey);
  const admin = createClient<Database>(local.url, local.serviceRoleKey);

  try {
    await admin.from("profiles").insert({ name: profile }).throwOnError();
    await admin.from("manufacturers").insert({ name: manufacturer }).throwOnError();
    await admin.from("designers").insert({ username: designer }).throwOnError();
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
      .insert({ designer_name: designer, keyset_id: firstId })
      .throwOnError();
    await admin
      .from("keyset_colors")
      .insert({ system_name: colorSystem, color_code: colorCode, keyset_id: firstId })
      .throwOnError();

    async function matchingIds(query: string) {
      const { data, error } = await supabase
        .rpc("search_keysets", { p_query: query })
        .in("id", [firstId, secondId]);
      if (error) throw error;
      return data.map((keyset) => keyset.id).toSorted();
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
    const { data: emptySearch, error } = await supabase
      .rpc("search_keysets", { p_query: " " })
      .limit(10);
    if (error) throw error;
    expect(emptySearch).toEqual([]);
    const { data: emptyRpcSearch, error: emptyRpcError } = await supabase.rpc("search_keysets", {
      p_query: "\t\n",
    });
    if (emptyRpcError) throw emptyRpcError;
    expect(emptyRpcSearch).toEqual([]);
  } finally {
    await admin.from("keysets").delete().in("id", [firstId, secondId]).throwOnError();
    await admin.from("designers").delete().eq("username", designer).throwOnError();
    await admin.from("manufacturers").delete().eq("name", manufacturer).throwOnError();
    await admin.from("profiles").delete().eq("name", profile).throwOnError();
    await admin.from("color_systems").delete().eq("name", colorSystem).throwOnError();
  }
});

test("ranks name matches ahead of related matches before limiting results", async () => {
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
  const local = getLocalSupabase();
  const supabase = createClient<Database>(local.url, local.publishableKey);
  const admin = createClient<Database>(local.url, local.serviceRoleKey);

  try {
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

    const { data, error } = await supabase
      .rpc("search_keysets", { p_query: search.toUpperCase() })
      .in("id", Object.values(ids))
      .limit(3);
    if (error) throw error;
    expect(data.map((keyset) => keyset.id)).toEqual([ids.exact, ids.prefix, ids.substring]);

    const { data: allMatches, error: allMatchesError } = await supabase
      .rpc("search_keysets", { p_query: search })
      .in("id", Object.values(ids));
    if (allMatchesError) throw allMatchesError;
    expect(allMatches.map((keyset) => keyset.id)).toEqual([
      ids.exact,
      ids.prefix,
      ids.substring,
      ids.related,
    ]);

    const { data: fullName, error: fullNameError } = await supabase
      .rpc("search_keysets", { p_query: `${profile} ${search}` })
      .in("id", Object.values(ids));
    if (fullNameError) throw fullNameError;
    expect(fullName.map((keyset) => keyset.id)).toEqual([ids.exact, ids.prefix, ids.substring]);
  } finally {
    await admin.from("keysets").delete().in("id", Object.values(ids)).throwOnError();
    await admin.from("designers").delete().eq("username", designer).throwOnError();
    await admin.from("profiles").delete().eq("name", profile).throwOnError();
  }
});
