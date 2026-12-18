import * as crypto from "node:crypto";

import { ManagePage } from "#/routes/_signed-in/manage/index.e2e.model";
import {
  adminFixtures,
  authenticationFixtures,
  createTest,
  databaseFixtures,
  expect,
  seedKeysets,
  supabaseFixtures,
} from "#e2e/fixtures";
import { makeDbClient } from "#e2e/fixtures/database";

import { VendorsPage } from "./index.e2e.model";

const base = createTest({ managePage: ManagePage, vendorsPage: VendorsPage });
const test = base.extend(authenticationFixtures).extend(databaseFixtures).extend(adminFixtures);
const signedInTest = base.extend(authenticationFixtures).extend(supabaseFixtures);
const editorTest = signedInTest.extend(databaseFixtures);

signedInTest(
  "users without a catalogue role cannot open vendor management",
  async ({ page, vendorsPage }) => {
    await vendorsPage.goto({ expectTitle: false });
    await expect(page).toHaveURL("/");
  },
);

editorTest("editors can create vendors", async ({ localDatabase, testUser, vendorsPage }) => {
  const name = `Editor vendor ${crypto.randomUUID()}`;
  await using cleanup = new AsyncDisposableStack();
  cleanup.defer(async () => {
    await localDatabase.sql`DELETE FROM public.vendors WHERE name = ${name}`;
    await localDatabase.sql`DELETE FROM private.user_roles WHERE user_id = ${testUser.id} AND role = 'editor'`;
  });
  await localDatabase.sql`INSERT INTO private.user_roles (user_id, role) VALUES (${testUser.id}, 'editor')`;
  await vendorsPage.goto();
  await vendorsPage.search.fill(name);
  await vendorsPage.createItem(name);
});

test("creates, edits and deletes vendors, retaining failed drafts", async ({
  localDatabase,
  vendorsPage,
  managePage,
}) => {
  const suffix = crypto.randomUUID();
  const original = `Vendor ${suffix}`;
  const renamed = `Renamed ${suffix}`;
  await using cleanup = new AsyncDisposableStack();
  cleanup.defer(async () => {
    await localDatabase.sql`DELETE FROM public.vendors WHERE name IN (${original}, ${renamed})`;
  });

  await managePage.goto();
  await managePage.dataLink.click();
  await vendorsPage.tab.select();
  await vendorsPage.search.fill(suffix);
  const create = await vendorsPage.openCreateDialog();
  await create.name.fill(original);
  await create.country.fill("gb");
  await create.submit.click();
  await expect(vendorsPage.getEditButton(original)).toBeVisible();
  const created = await localDatabase.sql<{
    country: string;
  }>`SELECT country FROM public.vendors WHERE name = ${original}`;
  expect(created.rows).toEqual([{ country: "GB" }]);

  await vendorsPage.createButton.click();
  await create.name.fill(original);
  await create.submit.click();
  await expect(create.error).toHaveText("Failed to create vendor");
  await expect(create.name).toHaveValue(original);
  await create.cancel.click();

  const edit = await vendorsPage.openEditDialog(original);
  await edit.name.fill(renamed);
  await edit.country.fill("");
  await edit.submit.click();
  await expect(vendorsPage.getDeleteButton(renamed)).toBeVisible();
  const updated = await localDatabase.sql<{
    country: string | null;
  }>`SELECT country FROM public.vendors WHERE name = ${renamed}`;
  expect(updated.rows).toEqual([{ country: null }]);
  await vendorsPage.deleteItem(renamed);
  await expect(vendorsPage.getText(renamed)).toHaveCount(0);
});

test("renames linked vendors and deletes listings without deleting keysets", async ({
  localDatabase,
  vendorsPage,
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

  await vendorsPage.goto();
  await vendorsPage.search.fill(suffix);
  await expect(vendorsPage.getItem(original).getByText("🇬🇧 1 listing")).toBeVisible();
  const edit = await vendorsPage.openEditDialog(original);
  await edit.name.fill(renamed);
  await edit.submit.click();
  await expect(vendorsPage.getDeleteButton(renamed)).toBeEnabled();
  const linked = await localDatabase.sql<{
    vendor_name: string;
  }>`SELECT vendor_name FROM public.listings WHERE listing_id = ${listingId}`;
  expect(linked.rows).toEqual([{ vendor_name: renamed }]);

  await vendorsPage.getDeleteButton(renamed).click();
  const confirm = vendorsPage.getDeleteDialog(renamed);
  await expect(
    confirm.root.getByText(/their listings, associated kit prices, and catalogue review issues/),
  ).toBeVisible();
  await confirm.submit.click();
  await expect(vendorsPage.getDeleteButton(renamed)).toHaveCount(0);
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
  vendorsPage,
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

  await vendorsPage.goto();
  await vendorsPage.search.fill(suffix);
  const edit = await vendorsPage.openEditDialog(original);
  await edit.name.fill(renamed);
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
  await edit.submit.click();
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
  await expect(vendorsPage.getDeleteButton(renamed)).toBeVisible();
  expect(await errors[0]).toEqual(expect.objectContaining({ code: "40P01" }));
  const linked = await localDatabase.sql<{ vendor_name: string }>`
    SELECT vendor_name FROM public.listings WHERE keyset_id = ${keysetId}
  `;
  expect(linked.rows).toEqual([{ vendor_name: renamed }]);
});
