import * as crypto from "node:crypto";

import {
  adminFixtures,
  authenticationFixtures,
  databaseFixtures,
  expect,
  seedKeysets,
  supabaseFixtures,
  test as base,
} from "#e2e/fixtures";
import { makeDbClient } from "#e2e/fixtures/database";

const test = base.extend(authenticationFixtures).extend(databaseFixtures).extend(adminFixtures);
const signedInTest = base.extend(authenticationFixtures).extend(supabaseFixtures);
const editorTest = signedInTest.extend(databaseFixtures);

signedInTest("users without a catalogue role cannot open vendor management", async ({ page }) => {
  await page.goto("/manage/data/vendors");
  await expect(page).toHaveURL("/");
});

editorTest("editors can create vendors", async ({ page, localDatabase, testUser }) => {
  const name = `Editor vendor ${crypto.randomUUID()}`;
  await using cleanup = new AsyncDisposableStack();
  cleanup.defer(async () => {
    await localDatabase.sql`DELETE FROM public.vendors WHERE name = ${name}`;
    await localDatabase.sql`DELETE FROM private.user_roles WHERE user_id = ${testUser.id} AND role = 'editor'`;
  });
  await localDatabase.sql`INSERT INTO private.user_roles (user_id, role) VALUES (${testUser.id}, 'editor')`;
  await page.goto("/manage/data/vendors");
  await page.getByRole("searchbox", { name: "Search vendors" }).fill(name);
  await page.getByRole("button", { name: "Create vendor" }).click();
  const dialog = page.getByRole("alertdialog", { name: "Create vendor" });
  await dialog.getByRole("textbox", { name: "Name" }).fill(name);
  await dialog.getByRole("button", { name: "Create", exact: true }).click();
  await expect(page.getByRole("button", { name: `Edit ${name}` })).toBeVisible();
});

test("creates, edits and deletes vendors, retaining failed drafts", async ({
  page,
  localDatabase,
}) => {
  const suffix = crypto.randomUUID();
  const original = `Vendor ${suffix}`;
  const renamed = `Renamed ${suffix}`;
  await using cleanup = new AsyncDisposableStack();
  cleanup.defer(async () => {
    await localDatabase.sql`DELETE FROM public.vendors WHERE name IN (${original}, ${renamed})`;
  });

  await page.goto("/manage");
  await page.getByRole("link", { name: "Data", exact: true }).click();
  await page
    .getByRole("navigation", { name: "Data management" })
    .getByRole("link", { name: "Vendors" })
    .click();
  await page.getByRole("searchbox", { name: "Search vendors" }).fill(suffix);
  await page.getByRole("button", { name: "Create vendor" }).click();
  const create = page.getByRole("alertdialog", { name: "Create vendor" });
  await create.getByRole("textbox", { name: "Name" }).fill(original);
  await create.getByRole("textbox", { name: "Country code" }).fill("gb");
  await create.getByRole("button", { name: "Create", exact: true }).click();
  await expect(page.getByRole("button", { name: `Edit ${original}` })).toBeVisible();
  const created = await localDatabase.sql<{
    country: string;
  }>`SELECT country FROM public.vendors WHERE name = ${original}`;
  expect(created.rows).toEqual([{ country: "GB" }]);

  await page.getByRole("button", { name: "Create vendor" }).click();
  await create.getByRole("textbox", { name: "Name" }).fill(original);
  await create.getByRole("button", { name: "Create", exact: true }).click();
  await expect(create.getByRole("alert")).toHaveText("Failed to create vendor");
  await expect(create.getByRole("textbox", { name: "Name" })).toHaveValue(original);
  await create.getByRole("button", { name: "Cancel" }).click();

  await page.getByRole("button", { name: `Edit ${original}` }).click();
  const edit = page.getByRole("alertdialog", { name: "Edit vendor" });
  await edit.getByRole("textbox", { name: "Name" }).fill(renamed);
  await edit.getByRole("textbox", { name: "Country code" }).fill("");
  await edit.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("button", { name: `Delete ${renamed}` })).toBeVisible();
  const updated = await localDatabase.sql<{
    country: string | null;
  }>`SELECT country FROM public.vendors WHERE name = ${renamed}`;
  expect(updated.rows).toEqual([{ country: null }]);
  await page.getByRole("button", { name: `Delete ${renamed}` }).click();
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(page.getByText(renamed, { exact: true })).toHaveCount(0);
});

test("renames linked vendors and deletes listings without deleting keysets", async ({
  page,
  localDatabase,
}) => {
  const suffix = crypto.randomUUID();
  const original = `Vendor ${suffix}`;
  const renamed = `Renamed ${suffix}`;
  const designer = `Designer ${suffix}`;
  const profile = `Profile ${suffix}`;
  const keysetId = `vendor-${suffix}`;
  await using cleanup = new AsyncDisposableStack();
  cleanup.defer(async () => {
    await localDatabase.sql`DELETE FROM public.keysets WHERE id = ${keysetId}`;
    await localDatabase.sql`DELETE FROM public.vendors WHERE name IN (${original}, ${renamed})`;
    await localDatabase.sql`DELETE FROM public.designers WHERE username = ${designer}`;
    await localDatabase.sql`DELETE FROM public.profiles WHERE name = ${profile}`;
  });
  await localDatabase.sql`INSERT INTO public.profiles (name) VALUES (${profile})`;
  await localDatabase.sql`INSERT INTO public.designers (username) VALUES (${designer})`;
  await localDatabase.sql`INSERT INTO public.vendors (name, country) VALUES (${original}, 'GB')`;
  await seedKeysets([
    {
      id: keysetId,
      profile,
      colorway: "Example",
      ic_date: "2026-01-01",
      thumbnail: "",
      details: "",
      designers: [designer],
    },
  ]);
  const listing = await localDatabase.sql<{ listing_id: number }>`
    INSERT INTO public.listings (keyset_id, vendor_name) VALUES (${keysetId}, ${original}) RETURNING listing_id
  `;
  const listingId = listing.rows[0]?.listing_id;
  if (listingId === undefined) throw new Error("Listing was not created");
  await localDatabase.sql`INSERT INTO public.kit_prices (keyset_id, listing_id, name, amount, currency) VALUES (${keysetId}, ${listingId}, 'Base', 139.99, 'USD')`;
  await localDatabase.sql`INSERT INTO public.catalog_review_issues (listing_id, reason) VALUES (${listingId}, 'Review listing')`;
  await localDatabase.sql`INSERT INTO public.catalog_review_issues (vendor_name, reason) VALUES (${original}, 'Review vendor')`;

  await page.goto("/manage/data/vendors");
  await page.getByRole("searchbox", { name: "Search vendors" }).fill(suffix);
  const vendorRow = page
    .getByRole("listitem")
    .filter({ has: page.getByRole("button", { name: `Edit ${original}` }) });
  await expect(vendorRow.getByText("🇬🇧 1 listing")).toBeVisible();
  await page.getByRole("button", { name: `Edit ${original}` }).click();
  const edit = page.getByRole("alertdialog", { name: "Edit vendor" });
  await edit.getByRole("textbox", { name: "Name" }).fill(renamed);
  await edit.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("button", { name: `Delete ${renamed}` })).toBeEnabled();
  const linked = await localDatabase.sql<{
    vendor_name: string;
  }>`SELECT vendor_name FROM public.listings WHERE listing_id = ${listingId}`;
  expect(linked.rows).toEqual([{ vendor_name: renamed }]);

  await page.getByRole("button", { name: `Delete ${renamed}` }).click();
  await expect(
    page.getByText(/their listings, associated kit prices, and catalogue review issues/),
  ).toBeVisible();
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(page.getByRole("button", { name: `Delete ${renamed}` })).toHaveCount(0);
  const remainingKeyset =
    await localDatabase.sql`SELECT id FROM public.keysets WHERE id = ${keysetId}`;
  const remainingListing =
    await localDatabase.sql`SELECT listing_id FROM public.listings WHERE listing_id = ${listingId}`;
  const remainingIssues =
    await localDatabase.sql`SELECT id FROM public.catalog_review_issues WHERE listing_id = ${listingId} OR vendor_name = ${renamed}`;
  const remainingPrices =
    await localDatabase.sql`SELECT id FROM public.kit_prices WHERE listing_id = ${listingId}`;
  expect(remainingKeyset.rowCount).toBe(1);
  expect(remainingListing.rowCount).toBe(0);
  expect(remainingIssues.rowCount).toBe(0);
  expect(remainingPrices.rowCount).toBe(0);
});

test("retries a vendor rename after a real editor-version deadlock", async ({
  page,
  localDatabase,
}) => {
  const suffix = crypto.randomUUID();
  const original = `Vendor ${suffix}`;
  const renamed = `Renamed ${suffix}`;
  const designer = `Designer ${suffix}`;
  const profile = `Profile ${suffix}`;
  const keysetId = `deadlock-${suffix}`;
  await using cleanup = new AsyncDisposableStack();
  cleanup.defer(async () => {
    await localDatabase.sql`DELETE FROM public.keysets WHERE id = ${keysetId}`;
    await localDatabase.sql`DELETE FROM public.vendors WHERE name IN (${original}, ${renamed})`;
    await localDatabase.sql`DELETE FROM public.designers WHERE username = ${designer}`;
    await localDatabase.sql`DELETE FROM public.profiles WHERE name = ${profile}`;
  });
  await localDatabase.sql`INSERT INTO public.profiles (name) VALUES (${profile})`;
  await localDatabase.sql`INSERT INTO public.designers (username) VALUES (${designer})`;
  await localDatabase.sql`INSERT INTO public.vendors (name, country) VALUES (${original}, 'GB')`;
  await seedKeysets([
    {
      id: keysetId,
      profile,
      colorway: "Example",
      ic_date: "2026-01-01",
      thumbnail: "",
      details: "",
      designers: [designer],
    },
  ]);
  await localDatabase.sql`INSERT INTO public.listings (keyset_id, vendor_name) VALUES (${keysetId}, ${original})`;

  await page.goto("/manage/data/vendors");
  await page.getByRole("searchbox", { name: "Search vendors" }).fill(suffix);
  await page.getByRole("button", { name: `Edit ${original}` }).click();
  const edit = page.getByRole("alertdialog", { name: "Edit vendor" });
  await edit.getByRole("textbox", { name: "Name" }).fill(renamed);
  const errors: Array<Promise<unknown>> = [];
  page.on("response", (response) => {
    if (response.url().includes("/rest/v1/vendors") && response.status() === 500) {
      errors.push(response.json());
    }
  });

  await using editor = await makeDbClient();
  await using transaction = new AsyncDisposableStack();
  transaction.defer(async () => {
    await editor.sql`ROLLBACK`;
  });
  await editor.sql`BEGIN`;
  await editor.sql`SET LOCAL deadlock_timeout = '5s'`;
  const { rows } = await editor.sql<{ pid: number }>`SELECT pg_backend_pid() AS pid`;
  const pid = rows[0]?.pid;
  if (!pid) throw new Error("Missing database backend ID");
  await editor.sql`SELECT id FROM public.keysets WHERE id = ${keysetId} FOR UPDATE`;
  await edit.getByRole("button", { name: "Save" }).click();
  await expect
    .poll(async () => {
      const { rows: blocked } = await localDatabase.sql<{ waiting: boolean }>`
        SELECT EXISTS (
          SELECT 1 FROM pg_stat_activity WHERE ${pid} = ANY (pg_blocking_pids(pid))
        ) AS waiting
      `;
      return blocked[0]?.waiting;
    })
    .toBe(true);
  await editor.sql`UPDATE public.listings SET vendor_name = ${original} WHERE keyset_id = ${keysetId}`;
  await editor.sql`COMMIT`;
  await expect(page.getByRole("button", { name: `Delete ${renamed}` })).toBeVisible();
  expect(await errors[0]).toEqual(expect.objectContaining({ code: "40P01" }));
  const linked = await localDatabase.sql<{ vendor_name: string }>`
    SELECT vendor_name FROM public.listings WHERE keyset_id = ${keysetId}
  `;
  expect(linked.rows).toEqual([{ vendor_name: renamed }]);
});
