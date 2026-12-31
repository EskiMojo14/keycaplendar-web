import * as crypto from "node:crypto";

import type { AppSupabaseClient, TablesInsert } from "#types/supabase";

import { makeDbClient } from "./database";

type SeedKeyset = Pick<
  TablesInsert<"keysets">,
  | "profile"
  | "colorway"
  | "ic_date"
  | "thumbnail"
  | "details"
  | "gb_launch"
  | "gb_end"
  | "seed_color"
  | "manufacturer"
  | "material"
  | "created_at"
  | "updated_at"
> & {
  id: string;
  /** The thumbnail when omitted. */
  square_thumbnail?: string;
  designers: ReadonlyArray<string>;
};

/** A designer for sets whose designer a test does not care about. */
export const testDesigners: ReadonlyArray<string> = ["e2e-designer"];

/**
 * Inserts keysets and their designs, adding any designers, profiles,
 * manufacturers, and materials they use that the database lacks. Those
 * reference records stay, since concurrent tests may share them; they only
 * appear in the catalogue when a set uses them.
 */
export async function seedKeysets(keysets: ReadonlyArray<SeedKeyset>) {
  for (const keyset of keysets) {
    if (!keyset.designers.length) {
      throw new Error(`Keyset fixture ${keyset.id} must have at least one designer.`);
    }
  }
  const rows = JSON.stringify(keysets);
  await using client = await makeDbClient();
  await using cleanup = new AsyncDisposableStack();
  await client.sql`BEGIN`;
  cleanup.defer(async () => {
    await client.sql`ROLLBACK`;
  });
  await client.sql`
    INSERT INTO public.designers (username)
    SELECT DISTINCT designer
    FROM jsonb_array_elements(${rows}::jsonb) AS fixture,
      LATERAL jsonb_array_elements_text(fixture->'designers') AS designer
    ON CONFLICT DO NOTHING
  `;
  await client.sql`
    INSERT INTO public.manufacturers (name)
    SELECT DISTINCT fixture->>'manufacturer'
    FROM jsonb_array_elements(${rows}::jsonb) AS fixture
    WHERE fixture->>'manufacturer' IS NOT NULL
    ON CONFLICT DO NOTHING
  `;
  await client.sql`
    INSERT INTO public.materials (name)
    SELECT DISTINCT fixture->>'material'
    FROM jsonb_array_elements(${rows}::jsonb) AS fixture
    WHERE fixture->>'material' IS NOT NULL
    ON CONFLICT DO NOTHING
  `;
  await client.sql`
    INSERT INTO public.profiles (name)
    SELECT DISTINCT fixture->>'profile'
    FROM jsonb_array_elements(${rows}::jsonb) AS fixture
    ON CONFLICT DO NOTHING
  `;
  await client.sql`
    INSERT INTO public.keysets (
      id, profile, colorway, ic_date, thumbnail, square_thumbnail, details, gb_launch, gb_end, seed_color,
      manufacturer, material, created_at
    )
    SELECT id, profile, colorway, ic_date, thumbnail, coalesce(square_thumbnail, thumbnail), details, gb_launch, gb_end, seed_color,
      manufacturer, material, coalesce(created_at, now())
    FROM jsonb_to_recordset(${rows}::jsonb) AS fixture(
      id text, profile text, colorway text, ic_date date, thumbnail text, square_thumbnail text,
      details text, gb_launch date, gb_end date, seed_color text, manufacturer text, material text,
      created_at timestamptz
    )
  `;
  await client.sql`
    INSERT INTO public.designs (keyset_id, designer_name)
    SELECT fixture->>'id', designer
    FROM jsonb_array_elements(${rows}::jsonb) AS fixture,
      LATERAL jsonb_array_elements_text(fixture->'designers') AS designer
  `;
  // Adding designers sets the update time to now, and a trigger ignores direct
  // changes to it, so chosen times are written last with triggers off.
  await client.sql`SET LOCAL session_replication_role = replica`;
  await client.sql`
    UPDATE public.keysets SET updated_at = fixture.updated_at
    FROM jsonb_to_recordset(${rows}::jsonb) AS fixture(id text, updated_at timestamptz)
    WHERE keysets.id = fixture.id AND fixture.updated_at IS NOT NULL
  `;
  await client.sql`SET LOCAL session_replication_role = origin`;
  await client.sql`COMMIT`;
}

type SeedListing = Pick<TablesInsert<"listings">, "keyset_id" | "vendor_name"> & {
  regions?: ReadonlyArray<string>;
};

/**
 * Inserts listings, returning their IDs in order, and adds any regions they use
 * that the database lacks. A test deletes regions it names uniquely itself,
 * once their listings are gone.
 */
export async function seedListings(admin: AppSupabaseClient, listings: ReadonlyArray<SeedListing>) {
  const names = new Set(listings.flatMap(({ regions = [] }) => regions));
  await admin
    .from("regions")
    .upsert(
      Array.from(names, (name) => ({ name })),
      { onConflict: "name", ignoreDuplicates: true },
    )
    .throwOnError();
  const ids: Array<number> = [];
  for (const { regions = [], ...listing } of listings) {
    const { data } = await admin
      .from("listings")
      .insert(listing)
      .select("listing_id")
      .single()
      .throwOnError();
    await admin
      .from("listing_regions")
      .insert(regions.map((region_name) => ({ listing_id: data.listing_id, region_name })))
      .throwOnError();
    ids.push(data.listing_id);
  }
  return ids;
}

/**
 * Seeds a keyset under its own profile, so its name, searches, and values do
 * not depend on other tests' data, and removes both after the test.
 */
export async function seedOwnKeyset({
  admin,
  testStack,
  profile = `Own ${crypto.randomUUID()}`,
  cherry = false,
  colorway = `Set ${crypto.randomUUID()}`,
  designers = testDesigners,
  icDate = "2024-07-10",
  gbLaunch,
  seedColour = null,
}: {
  admin: AppSupabaseClient;
  testStack: AsyncDisposableStack;
  profile?: string;
  cherry?: boolean;
  colorway?: string;
  designers?: ReadonlyArray<string>;
  icDate?: string;
  gbLaunch?: string;
  seedColour?: string | null;
}) {
  const id = `own-${crypto.randomUUID()}`;
  const details = `https://example.test/${id}`;
  const thumbnail = `https://example.test/${id}.png`;
  testStack.defer(async () => {
    await admin.from("profiles").delete().eq("name", profile).throwOnError();
  });
  testStack.defer(async () => {
    await admin.from("keysets").delete().eq("id", id).throwOnError();
  });
  await admin.from("profiles").insert({ name: profile, cherry }).throwOnError();
  await seedKeysets([
    {
      id,
      profile,
      colorway,
      ic_date: icDate,
      gb_launch: gbLaunch,
      thumbnail,
      details,
      seed_color: seedColour,
      designers,
    },
  ]);
  return { id, profile, colorway, designers, details, thumbnail, name: `${profile} ${colorway}` };
}
