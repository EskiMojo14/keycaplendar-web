import type { TablesInsert } from "#types/supabase";

import { makeDbClient } from "./database";

type SeedKeyset = Pick<
  TablesInsert<"keysets">,
  | "profile"
  | "colorway"
  | "ic_date"
  | "thumbnail"
  | "details"
  | "gb_launch"
  | "seed_color"
  | "manufacturer"
  | "material"
> & { id: string; designers: ReadonlyArray<string> };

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
    INSERT INTO public.keysets (
      id, profile, colorway, ic_date, thumbnail, details, gb_launch, seed_color, manufacturer,
      material
    )
    SELECT id, profile, colorway, ic_date, thumbnail, details, gb_launch, seed_color, manufacturer,
      material
    FROM jsonb_to_recordset(${rows}::jsonb) AS fixture(
      id text, profile text, colorway text, ic_date date, thumbnail text,
      details text, gb_launch date, seed_color text, manufacturer text, material text
    )
  `;
  await client.sql`
    INSERT INTO public.designs (keyset_id, designer_name)
    SELECT fixture->>'id', designer
    FROM jsonb_array_elements(${rows}::jsonb) AS fixture,
      LATERAL jsonb_array_elements_text(fixture->'designers') AS designer
  `;
  await client.sql`COMMIT`;
}
