import {
  keysetImageBucket,
  keysetImageCacheControl,
} from "#/routes/_signed-in/manage/keysets/-image-paths";
import { batchQuery } from "#/shared/lib/supabase/pagination";
import { promiseAllKeyed } from "#/utils";
import type { DatabaseClient } from "#e2e/fixtures/database";
import type { AppSupabaseClient, TablesInsert } from "#types/supabase";

import type { KeysetColour } from "./notes/colours";
import type { CurrentKeyset, KeysetWrite } from "./plan";
import type { HeldSavedSet } from "./saved-sets";
import { combineIssues, type ProfileDefaults, type ReviewIssue } from "./transform";

export interface CurrentState {
  keysets: Map<string, CurrentKeyset>;
  profiles: Set<string>;
  profileDefaults: Map<string, ProfileDefaults>;
  materials: Set<string>;
  designers: Set<string>;
  vendors: Set<string>;
  regions: Set<string>;
  /** Colour codes by system. */
  colours: Map<string, Set<string>>;
  /** Keysets recorded as imported by an earlier run. */
  importedIds: Set<string>;
  accountEmails: Set<string>;
}

export async function readImportedIds(db: DatabaseClient) {
  const { rows } = await db.sql<{ keyset_id: string }>`
    SELECT keyset_id FROM private.legacy_keysets
  `;
  return new Set(rows.map((row) => row.keyset_id));
}

/** Reads the parts of the catalogue the import compares against. */
export async function readCurrentState(
  supabase: AppSupabaseClient,
  db: DatabaseClient,
  signal: AbortSignal,
): Promise<CurrentState> {
  const {
    keysets,
    profiles,
    materials,
    designers,
    vendors,
    regions,
    colourSystems,
    colours,
    importedIds,
    importedSalesImages,
    accounts,
  } = await promiseAllKeyed({
    keysets: batchQuery(
      supabase
        .from("keysets")
        .select(
          `id, created_at, updated_at, short_id, profile, colorway, revision, status_override,
          ic_date, gb_launch,
          gb_launch_precision, gb_end, thumbnail, square_thumbnail, seed_color, details,
          notes, shipped, ship_date, ship_date_precision, eta,
          eta_precision, sculpt, material,
          designs(designer_name),
          keyset_colors(system_name, color_code),
          kit_prices(listing_id, name, amount, currency),
          listings(listing_id, vendor_name, url, gb_end, ship_date, ship_date_precision, eta,
            eta_precision, ...listing_regions(regions:region_name)),
          sales_images(id, url, third_party)`,
        )
        .order("id"),
      signal,
    ),
    profiles: batchQuery(
      supabase
        .from("profiles")
        .select("name, default_manufacturer, default_material")
        .order("name"),
      signal,
    ),
    materials: batchQuery(supabase.from("materials").select("name").order("name"), signal),
    designers: batchQuery(supabase.from("designers").select("username").order("username"), signal),
    vendors: batchQuery(supabase.from("vendors").select("name").order("name"), signal),
    regions: batchQuery(supabase.from("regions").select("name").order("name"), signal),
    colourSystems: batchQuery(supabase.from("color_systems").select("name").order("name"), signal),
    colours: batchQuery(
      supabase.from("colors").select("system_name, code").order("system_name").order("code"),
      signal,
    ),
    importedIds: readImportedIds(db),
    importedSalesImages: db.sql<{ keyset_id: string; sales_image_id: string }>`
      SELECT keyset_id, sales_image_id::text
      FROM private.legacy_keysets
      WHERE sales_image_id IS NOT NULL
    `,
    accounts: db.sql<{ email: string }>`
      SELECT DISTINCT lower(email) AS email FROM auth.users WHERE email IS NOT NULL
    `,
  });

  const importedSalesImageIds = new Map(
    importedSalesImages.rows.map((row) => [row.keyset_id, Number(row.sales_image_id)]),
  );
  return {
    keysets: new Map(
      keysets.map(({ designs, keyset_colors, kit_prices, listings, ...keyset }) => {
        return [
          keyset.id,
          {
            ...keyset,
            sales_image_id: importedSalesImageIds.get(keyset.id) ?? null,
            // Matches the format of legacy timestamps, so unchanged ones compare equal.
            created_at: new Date(keyset.created_at).toISOString(),
            updated_at: new Date(keyset.updated_at).toISOString(),
            designers: designs.map((design) => design.designer_name),
            listings: listings.map((listing) => ({
              ...listing,
              regions: listing.regions.toSorted(),
            })),
            colours: keyset_colors,
            prices: kit_prices.map(({ amount, ...price }) => ({
              ...price,
              amount: String(amount),
            })),
          },
        ];
      }),
    ),
    profiles: new Set(profiles.map((profile) => profile.name)),
    profileDefaults: new Map(
      profiles.map((profile) => [
        profile.name,
        { manufacturer: profile.default_manufacturer, material: profile.default_material },
      ]),
    ),
    materials: new Set(materials.map((material) => material.name)),
    designers: new Set(designers.map((designer) => designer.username)),
    vendors: new Set(vendors.map((vendor) => vendor.name)),
    regions: new Set(regions.map((region) => region.name)),
    colours: colourCatalogue({
      systems: colourSystems.map((system) => system.name),
      colours: colours.map((colour) => ({ system: colour.system_name, code: colour.code })),
    }),
    importedIds,
    accountEmails: new Set(accounts.rows.map((row) => row.email)),
  };
}

/**
 * Colour codes by system. Every system is included, even one without codes
 * yet, such as RAL, so notes can add its first codes.
 */
export function colourCatalogue({
  systems,
  colours,
}: {
  systems: Iterable<string>;
  colours: Iterable<{ system: string; code: string }>;
}) {
  const catalogue = new Map(Array.from(systems, (system) => [system, new Set<string>()]));
  for (const { system, code } of colours) {
    const codes = catalogue.get(system) ?? new Set<string>();
    catalogue.set(system, codes.add(code));
  }
  return catalogue;
}

const insertBatchSize = 500;

async function insertInBatches<T>(
  rows: ReadonlyArray<T>,
  insert: (batch: Array<T>) => PromiseLike<unknown>,
) {
  for (let start = 0; start < rows.length; start += insertBatchSize) {
    await insert(rows.slice(start, start + insertBatchSize));
  }
}

export async function createNames(
  supabase: AppSupabaseClient,
  {
    profiles,
    designers,
    vendors,
    colours,
  }: {
    profiles: Array<string>;
    designers: Array<string>;
    vendors: Array<string>;
    colours: Array<KeysetColour>;
  },
) {
  await insertInBatches(profiles, (batch) =>
    supabase
      .from("profiles")
      .upsert(
        batch.map((name) => ({ name })),
        { onConflict: "name", ignoreDuplicates: true },
      )
      .throwOnError(),
  );
  await insertInBatches(designers, (batch) =>
    supabase
      .from("designers")
      .upsert(
        batch.map((username) => ({ username })),
        { onConflict: "username", ignoreDuplicates: true },
      )
      .throwOnError(),
  );
  await insertInBatches(vendors, (batch) =>
    supabase
      .from("vendors")
      .upsert(
        batch.map((name) => ({ name })),
        { onConflict: "name", ignoreDuplicates: true },
      )
      .throwOnError(),
  );
  await insertInBatches(colours, (batch) =>
    supabase
      .from("colors")
      .upsert(
        batch.map((colour) => ({ system_name: colour.system_name, code: colour.color_code })),
        { onConflict: "system_name,code", ignoreDuplicates: true },
      )
      .throwOnError(),
  );
}

async function inTransaction(db: DatabaseClient, work: () => Promise<void>) {
  await db.sql`BEGIN`;
  try {
    await work();
    await db.sql`COMMIT`;
  } catch (error) {
    await db.sql`ROLLBACK`;
    throw error;
  }
}

/** Makes a listing's regions match those given. */
async function writeListingRegions(
  db: DatabaseClient,
  listingId: number,
  regions: ReadonlyArray<string>,
) {
  await db.sql`
    DELETE FROM public.listing_regions
    WHERE listing_id = ${listingId} AND region_name <> ALL(${regions}::text[])
  `;
  await db.sql`
    INSERT INTO public.listing_regions (listing_id, region_name)
    SELECT ${listingId}::bigint, unnest(${regions}::text[])
    ON CONFLICT DO NOTHING
  `;
}

/**
 * Makes the sales image that holds a keyset's legacy one match it, and records which it is. Other
 * sales images are left alone. An image that is replaced keeps its place, and a new one goes after
 * the others.
 */
async function writeSalesGraph(
  db: DatabaseClient,
  {
    keysetId,
    salesImageId,
    url,
    thirdParty,
  }: {
    keysetId: string;
    /** The stored image to replace, or `null` to add one. */
    salesImageId: number | null;
    url: string | null;
    thirdParty: boolean;
  },
) {
  if (url === null) {
    await db.sql`
      DELETE FROM public.sales_images
      WHERE id = ${salesImageId}::bigint AND keyset_id = ${keysetId}
    `;
    return;
  }
  const updated = await db.sql<{ id: string }>`
    UPDATE public.sales_images
    SET url = ${url}, third_party = ${thirdParty}
    WHERE id = ${salesImageId}::bigint AND keyset_id = ${keysetId}
    RETURNING id
  `;
  // An editor may have deleted the image since it was read.
  const { rows } = updated.rows.length
    ? updated
    : await db.sql<{ id: string }>`
        INSERT INTO public.sales_images (keyset_id, position, url, third_party)
        SELECT ${keysetId}::text, coalesce(max(position) + 1, 0), ${url}::text, ${thirdParty}::boolean
        FROM public.sales_images
        WHERE keyset_id = ${keysetId}
        RETURNING id
      `;
  await db.sql`
    UPDATE private.legacy_keysets
    SET sales_image_id = ${rows[0]!.id}::bigint
    WHERE keyset_id = ${keysetId}
  `;
}

/**
 * Writes a keyset with its designers, listings and new colours in one
 * transaction, since a keyset must have a designer when each transaction
 * commits.
 */
export async function writeKeyset(db: DatabaseClient, write: KeysetWrite) {
  const { keysetId: id, columns: c, designers, listings } = write;
  await inTransaction(db, async () => {
    await db.sql`
      INSERT INTO public.keysets (
        id, created_at, profile, colorway, revision, status_override, ic_date, gb_launch,
        gb_launch_precision, gb_end, thumbnail, square_thumbnail, seed_color, details,
        notes, shipped, short_id, ship_date, ship_date_precision,
        eta, eta_precision, sculpt, material
      )
      VALUES (
        ${id}, ${c.created_at}::timestamptz, ${c.profile}, ${c.colorway}, ${c.revision},
        ${c.status_override}::public.keyset_status, ${c.ic_date}::date, ${c.gb_launch}::date,
        ${c.gb_launch_precision}::public.date_precision, ${c.gb_end}::date, ${c.thumbnail},
        ${c.square_thumbnail}, ${write.seedColor}, ${c.details},
        ${c.notes}, ${c.shipped}, ${c.short_id}, ${c.ship_date}::date,
        ${c.ship_date_precision}::public.date_precision, ${c.eta}::date,
        ${c.eta_precision}::public.date_precision, ${c.sculpt}, ${write.material}
      )
      ON CONFLICT (id) DO UPDATE SET
        created_at = EXCLUDED.created_at,
        profile = EXCLUDED.profile,
        colorway = EXCLUDED.colorway,
        revision = EXCLUDED.revision,
        status_override = EXCLUDED.status_override,
        ic_date = EXCLUDED.ic_date,
        gb_launch = EXCLUDED.gb_launch,
        gb_launch_precision = EXCLUDED.gb_launch_precision,
        gb_end = EXCLUDED.gb_end,
        thumbnail = EXCLUDED.thumbnail,
        square_thumbnail = EXCLUDED.square_thumbnail,
        seed_color = EXCLUDED.seed_color,
        details = EXCLUDED.details,
        notes = EXCLUDED.notes,
        shipped = EXCLUDED.shipped,
        short_id = EXCLUDED.short_id,
        ship_date = EXCLUDED.ship_date,
        ship_date_precision = EXCLUDED.ship_date_precision,
        eta = EXCLUDED.eta,
        eta_precision = EXCLUDED.eta_precision,
        sculpt = EXCLUDED.sculpt,
        material = COALESCE(EXCLUDED.material, keysets.material)
    `;

    await db.sql`
      INSERT INTO public.designs (designer_name, keyset_id)
      SELECT designer_name, ${id}::text FROM unnest(${designers}::text[]) AS designer_name
      ON CONFLICT DO NOTHING
    `;
    await db.sql`
      DELETE FROM public.designs
      WHERE keyset_id = ${id} AND NOT (designer_name = ANY(${designers}::text[]))
    `;

    await db.sql`
      DELETE FROM public.listings
      WHERE keyset_id = ${id} AND listing_id = ANY(${listings.delete}::bigint[])
    `;
    for (const listing of listings.update) {
      await db.sql`
        UPDATE public.listings
        SET vendor_name = ${listing.vendor_name}, url = ${listing.url},
          gb_end = ${listing.gb_end}::date, ship_date = ${listing.ship_date}::date,
          ship_date_precision = ${listing.ship_date_precision}::public.date_precision,
          eta = ${listing.eta}::date, eta_precision = ${listing.eta_precision}::public.date_precision
        WHERE listing_id = ${listing.listing_id} AND keyset_id = ${id}
      `;
      await writeListingRegions(db, listing.listing_id, listing.regions);
    }
    const listingIds = [...listings.ids];
    for (const listing of listings.insert) {
      const { rows } = await db.sql<{ listing_id: number }>`
        INSERT INTO public.listings (
          keyset_id, vendor_name, url, gb_end, ship_date, ship_date_precision, eta,
          eta_precision
        )
        VALUES (
          ${id}, ${listing.vendor_name}, ${listing.url},
          ${listing.gb_end}::date, ${listing.ship_date}::date,
          ${listing.ship_date_precision}::public.date_precision, ${listing.eta}::date,
          ${listing.eta_precision}::public.date_precision
        )
        RETURNING listing_id
      `;
      const listingId = rows[0]!.listing_id;
      await writeListingRegions(db, listingId, listing.regions);
      listingIds[listingIds.indexOf(null)] = listingId;
    }

    await db.sql`
      INSERT INTO public.keyset_colors (keyset_id, system_name, color_code)
      SELECT ${id}::text, colour.system_name, colour.color_code
      FROM unnest(
        ${write.colours.map((colour) => colour.system_name)}::text[],
        ${write.colours.map((colour) => colour.color_code)}::text[]
      ) AS colour(system_name, color_code)
      ON CONFLICT DO NOTHING
    `;

    await db.sql`
      INSERT INTO public.kit_prices (keyset_id, listing_id, name, amount, currency)
      SELECT ${id}::text, price.listing_id, price.name, price.amount, price.currency
      FROM unnest(
        ${write.prices.map((price) => (price.listing === null ? null : listingIds[price.listing]))}::bigint[],
        ${write.prices.map((price) => price.name)}::text[],
        ${write.prices.map((price) => price.amount)}::numeric[],
        ${write.prices.map((price) => price.currency)}::text[]
      ) AS price(listing_id, name, amount, currency)
      ON CONFLICT (keyset_id, listing_id, name, currency) DO UPDATE SET amount = EXCLUDED.amount
    `;

    await db.sql`
      INSERT INTO private.legacy_keysets (keyset_id)
      VALUES (${id})
      ON CONFLICT (keyset_id) DO NOTHING
    `;
    await writeSalesGraph(db, {
      keysetId: id,
      salesImageId: write.salesImage?.id ?? null,
      url: c.sales_graph,
      thirdParty: c.sales_graph_third_party ?? false,
    });

    // The writes above set the update time to now, and a trigger ignores direct
    // changes to it, so the legacy time is written last with triggers off.
    await db.sql`SET LOCAL session_replication_role = replica`;
    await db.sql`
      UPDATE public.keysets SET updated_at = ${c.updated_at}::timestamptz WHERE id = ${id}
    `;
    await db.sql`SET LOCAL session_replication_role = origin`;
  });
}

const deleteBatchSize = 100;

/** Deletes the given profiles that no keyset uses, returning those deleted. */
export async function deleteEmptyProfiles(db: DatabaseClient, names: ReadonlyArray<string>) {
  const { rows } = await db.sql<{ name: string }>`
    DELETE FROM public.profiles AS profile
    WHERE name = ANY(${names}::text[])
      AND NOT EXISTS (SELECT 1 FROM public.keysets WHERE keysets.profile = profile.name)
    RETURNING name
  `;
  return rows.map((row) => row.name).toSorted();
}

/** Deletes the given vendors that no listing uses, returning those deleted. */
export async function deleteUnusedVendors(db: DatabaseClient, names: ReadonlyArray<string>) {
  const { rows } = await db.sql<{ name: string }>`
    DELETE FROM public.vendors AS vendor
    WHERE name = ANY(${names}::text[])
      AND NOT EXISTS (SELECT 1 FROM public.listings WHERE listings.vendor_name = vendor.name)
    RETURNING name
  `;
  return rows.map((row) => row.name).toSorted();
}

export async function deleteKeysets(supabase: AppSupabaseClient, ids: ReadonlyArray<string>) {
  for (let start = 0; start < ids.length; start += deleteBatchSize) {
    await supabase
      .from("keysets")
      .delete()
      .in("id", ids.slice(start, start + deleteBatchSize))
      .throwOnError();
  }
}

type IssueSubject = "keyset_id" | "vendor_name" | "designer_name";

/** The prefix of every reason the import raises, which tells its issues apart from others. */
export const importIssuePrefix = "legacy_";

export interface StoredIssue {
  id: number;
  subject: string;
  reason: string;
}

/**
 * Picks the import's stored issues that a checked subject no longer has.
 * Issues with other reasons, and those of unchecked subjects, are kept.
 */
export function staleIssueIds({
  stored,
  raised,
  checked,
}: {
  stored: ReadonlyArray<StoredIssue>;
  /** Reasons raised by subject. */
  raised: ReadonlyMap<string, ReadonlyArray<ReviewIssue>>;
  /** Subjects the run checked, or `undefined` for every subject. */
  checked: ReadonlySet<string> | undefined;
}) {
  return stored
    .filter(
      (issue) =>
        issue.reason.startsWith(importIssuePrefix) &&
        (checked?.has(issue.subject) ?? true) &&
        !raised.get(issue.subject)?.some((raisedIssue) => raisedIssue.reason === issue.reason),
    )
    .map((issue) => issue.id);
}

/**
 * Makes the import's review issues match those this run raises. Issues with
 * the same subject and reason are combined, and an existing issue gets the new
 * details. The import's issues that a checked subject no longer has are
 * deleted, since their cause is fixed; resolving an issue also deletes it, so
 * a later run raises it again if its cause is still there.
 */
export async function syncIssues(
  supabase: AppSupabaseClient,
  {
    subject,
    issues,
    checked,
    signal,
  }: {
    subject: IssueSubject;
    issues: ReadonlyMap<string, ReadonlyArray<ReviewIssue>>;
    /** Subjects the run checked, or `undefined` for every subject. */
    checked?: ReadonlySet<string>;
    signal: AbortSignal;
  },
) {
  const rows = await batchQuery(
    supabase
      .from("catalog_review_issues")
      .select("id, keyset_id, vendor_name, designer_name, reason")
      .not(subject, "is", null)
      .order("id"),
    signal,
  );
  const stale = staleIssueIds({
    stored: rows.flatMap((row) => {
      const id = row[subject];
      return id === null ? [] : [{ id: row.id, subject: id, reason: row.reason }];
    }),
    raised: issues,
    checked,
  });
  for (let start = 0; start < stale.length; start += deleteBatchSize) {
    await supabase
      .from("catalog_review_issues")
      .delete()
      .in("id", stale.slice(start, start + deleteBatchSize))
      .throwOnError();
  }
  const inserts = [...issues].flatMap(([id, subjectIssues]) =>
    combineIssues(subjectIssues).map((issue): TablesInsert<"catalog_review_issues"> => ({
      [subject]: id,
      ...issue,
    })),
  );
  await insertInBatches(inserts, (batch) =>
    supabase
      .from("catalog_review_issues")
      .upsert(batch, { onConflict: `${subject},reason` })
      .throwOnError(),
  );
  return { raised: inserts.length, deleted: stale.length };
}

/**
 * Makes the held legacy saved sets match the legacy data. Rows already held,
 * including those an account has claimed, are kept, so each saved set reaches
 * an account once; see `private.legacy_user_keysets`. Unclaimed rows whose
 * address has an account are added again, which delivers them.
 */
export async function replaceHeldSavedSets(db: DatabaseClient, rows: ReadonlyArray<HeldSavedSet>) {
  const emails = rows.map((row) => row.email);
  const keysetIds = rows.map((row) => row.keysetId);
  const categories = rows.map((row) => row.category);
  await inTransaction(db, async () => {
    // Someone signing up claims the rows they can see, so make sign-ups wait. Otherwise one that
    // overlaps the import misses its rows, and the import doesn't see the account either.
    await db.sql`LOCK TABLE private.legacy_user_keysets IN SHARE ROW EXCLUSIVE MODE`;
    await db.sql`
      DELETE FROM private.legacy_user_keysets AS held
      WHERE (
        held.claimed_at IS NULL
        AND EXISTS (SELECT 1 FROM auth.users AS account WHERE lower(account.email) = held.email)
      ) OR NOT EXISTS (
        SELECT 1 FROM unnest(
          ${emails}::text[],
          ${keysetIds}::text[],
          ${categories}::private.legacy_user_keyset_category[]
        ) AS source(email, keyset_id, category)
        WHERE source.email = held.email
          AND source.keyset_id = held.keyset_id
          AND source.category = held.category
      )
    `;
    await db.sql`
      INSERT INTO private.legacy_user_keysets (email, keyset_id, category)
      SELECT * FROM unnest(
        ${emails}::text[],
        ${keysetIds}::text[],
        ${categories}::private.legacy_user_keyset_category[]
      )
      ON CONFLICT DO NOTHING
    `;
  });
}

export function keysetImagesRoot(supabase: AppSupabaseClient) {
  return supabase.storage.from(keysetImageBucket).getPublicUrl("").data.publicUrl;
}

/** Reads a stored image. */
export async function downloadImage(supabase: AppSupabaseClient, path: string) {
  const { data, error } = await supabase.storage.from(keysetImageBucket).download(path);
  if (error) throw error;
  return data;
}

/** Stores an image copy, replacing an earlier upload of the same copy. */
export async function uploadImage(
  supabase: AppSupabaseClient,
  path: string,
  bytes: Buffer,
  contentType: string,
) {
  const bucket = supabase.storage.from(keysetImageBucket);
  const { error } = await bucket.upload(path, bytes, {
    contentType,
    cacheControl: keysetImageCacheControl,
    upsert: true,
  });
  if (error) throw error;
  return bucket.getPublicUrl(path).data.publicUrl;
}

/**
 * Removes import-owned image copies that no keyset uses any more. The keyset
 * form keeps stored URLs as they are, so a copy may also be in use as another
 * kind of image.
 */
export async function removeUnusedImages({
  supabase,
  db,
  paths,
}: {
  supabase: AppSupabaseClient;
  db: DatabaseClient;
  /** Storage paths by URL. */
  paths: ReadonlyMap<string, string>;
}) {
  const { rows } = await db.sql<{ url: string }>`
    SELECT image.url
    FROM unnest(${[...paths.keys()]}::text[]) AS image(url)
    WHERE EXISTS (
      SELECT 1
      FROM public.keysets
      WHERE image.url IN (thumbnail, square_thumbnail) OR image.url = ANY (supplemental_images)
    ) OR EXISTS (SELECT 1 FROM public.sales_images WHERE sales_images.url = image.url)
  `;
  const used = new Set(rows.map((row) => row.url));
  const unused = [...paths].filter(([url]) => !used.has(url)).map(([, path]) => path);
  for (let start = 0; start < unused.length; start += deleteBatchSize) {
    const { error } = await supabase.storage
      .from(keysetImageBucket)
      .remove(unused.slice(start, start + deleteBatchSize));
    if (error) throw error;
  }
  return unused.length;
}
