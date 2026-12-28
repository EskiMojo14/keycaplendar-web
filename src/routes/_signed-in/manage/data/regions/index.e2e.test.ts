import * as crypto from "node:crypto";

import sharp from "sharp";

import { missingRegions } from "#/routes/_signed-in/manage/keysets/-components/form/copy";
import { missingRegionSaveError } from "#/routes/_signed-in/manage/keysets/-copy";
import { keysetImageBucket } from "#/routes/_signed-in/manage/keysets/-image-paths";
import { EditKeysetPage } from "#/routes/_signed-in/manage/keysets/edit.$id.e2e.model";
import {
  adminFixtures,
  authenticationFixtures,
  createTest,
  databaseFixtures,
  expect,
  seedKeysets,
  seedListings,
  supabaseFixtures,
  testDesigners,
} from "#e2e/fixtures";

import * as copy from "./-copy";
import { RegionsPage } from "./index.e2e.model";

const test = createTest({ regionsPage: RegionsPage, editKeysetPage: EditKeysetPage })
  .extend(authenticationFixtures)
  .extend(databaseFixtures)
  .extend(adminFixtures)
  .extend(supabaseFixtures);

test("creates and deletes regions, rejecting spacing and case variants", async ({
  regionsPage,
  supabaseAdmin,
  testStack,
}) => {
  const suffix = crypto.randomUUID();
  const name = `South Region ${suffix}`;
  testStack.defer(async () => {
    await supabaseAdmin.from("regions").delete().like("name", `%${suffix}`).throwOnError();
  });

  await regionsPage.goto();
  await regionsPage.search.fill(suffix);
  const create = await regionsPage.openCreateDialog();
  await create.name.fill(`  South   Region ${suffix} `);
  await create.submit.click();
  await expect(regionsPage.getEditButton(name)).toBeVisible();
  await expect(regionsPage.getItem(name).getByText(copy.listingCount(0))).toBeVisible();

  await regionsPage.openCreateDialog();
  await create.name.fill(`south  region ${suffix}`);
  await create.submit.click();
  await expect(create.error).toHaveText(copy.createError);
  await create.cancel.click();
  const { data } = await supabaseAdmin
    .from("regions")
    .select("name")
    .ilike("name", `%${suffix}`)
    .throwOnError();
  expect(data).toEqual([{ name }]);

  await regionsPage.deleteItem(name);
  await expect(regionsPage.getText(name)).toHaveCount(0);
});

test("renames a region in its listings, which can then use one created from the keyset editor", async ({
  editKeysetPage,
  page,
  regionsPage,
  supabaseAdmin,
  testStack,
}) => {
  const suffix = crypto.randomUUID();
  const original = `Original ${suffix}`;
  const renamed = `Renamed ${suffix}`;
  const added = `Added ${suffix}`;
  const deleted = `Deleted ${suffix}`;
  const vendor = `Vendor ${suffix}`;
  const profile = `Regions ${suffix}`;
  const keysetId = `regions-${suffix}`;
  const bucket = supabaseAdmin.storage.from(keysetImageBucket);
  const path = `${crypto.randomUUID()}.png`;
  testStack.defer(async () => {
    const { error } = await bucket.remove([path]);
    if (error) throw error;
  });
  testStack.defer(async () => {
    await supabaseAdmin.from("vendors").delete().eq("name", vendor).throwOnError();
    await supabaseAdmin.from("profiles").delete().eq("name", profile).throwOnError();
    await supabaseAdmin
      .from("regions")
      .delete()
      .in("name", [original, renamed, added, deleted])
      .throwOnError();
  });
  testStack.defer(async () => {
    await supabaseAdmin.from("keysets").delete().eq("id", keysetId).throwOnError();
  });
  const image = await sharp("test/common/fixtures/kat-lich.png").resize(480, 270).png().toBuffer();
  const { error: uploadError } = await bucket.upload(path, image, { contentType: "image/png" });
  if (uploadError) throw uploadError;
  await seedKeysets([
    {
      id: keysetId,
      profile,
      colorway: suffix,
      designers: testDesigners,
      ic_date: "2019-10-31",
      details: "https://example.com/details",
      thumbnail: bucket.getPublicUrl(path).data.publicUrl,
    },
  ]);
  await supabaseAdmin.from("vendors").insert({ name: vendor }).throwOnError();
  await supabaseAdmin.from("regions").insert({ name: deleted }).throwOnError();
  const [listingId] = await seedListings(supabaseAdmin, [
    { keyset_id: keysetId, vendor_name: vendor, regions: [original] },
  ]);

  async function listingRegions() {
    const { data } = await supabaseAdmin
      .from("listing_regions")
      .select("region_name")
      .eq("listing_id", listingId!)
      .order("region_name")
      .throwOnError();
    return data.map(({ region_name }) => region_name);
  }

  await regionsPage.goto();
  await regionsPage.search.fill(suffix);
  await expect(regionsPage.getItem(original).getByText(copy.listingCount(1))).toBeVisible();
  await expect(regionsPage.getDeleteButton(original)).toBeDisabled();
  const edit = await regionsPage.openEditDialog(original);
  await edit.name.fill(renamed);
  await edit.submit.click();
  await expect(regionsPage.getEditButton(renamed)).toBeVisible();
  expect(await listingRegions()).toEqual([renamed]);

  await editKeysetPage.gotoKeyset(keysetId);
  await editKeysetPage.createRegion.click();
  await editKeysetPage.createRegionDialog.name.fill(added);
  await editKeysetPage.createRegionDialog.submit.click();
  await expect(editKeysetPage.createRegionDialog.root).toBeHidden();
  await expect(editKeysetPage.createRegion).toBeFocused();
  await editKeysetPage.getEditListing(vendor).click();
  const { regions, submit } = editKeysetPage.editListingDialog;
  await expect(regions.combobox).toHaveValue(renamed);
  await regions.choose(added);
  await page.keyboard.press("Escape");
  await expect(regions.combobox).toHaveValue(`${renamed}, ${added}`);
  await regions.choose(deleted);
  await page.keyboard.press("Escape");
  await submit.click();

  // Another editor deletes a region that the draft uses.
  await supabaseAdmin.from("regions").delete().eq("name", deleted).throwOnError();
  await editKeysetPage.save.click();
  await expect(page.getByText(missingRegionSaveError)).toBeVisible();
  expect(await listingRegions()).toEqual([renamed]);
  await editKeysetPage.getEditListing(vendor).click();
  await expect(regions.combobox).toHaveAccessibleDescription(missingRegions([deleted]));
  await regions.choose(deleted);
  await page.keyboard.press("Escape");
  await expect(regions.combobox).toHaveValue(`${renamed}, ${added}`);
  await submit.click();
  await editKeysetPage.save.click();
  await expect.poll(listingRegions).toEqual([added, renamed]);
});
