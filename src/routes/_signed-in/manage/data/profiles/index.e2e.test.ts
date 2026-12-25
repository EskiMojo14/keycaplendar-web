import * as crypto from "node:crypto";

import { http, HttpResponse, passthrough } from "msw";

import { ManagePage } from "#/routes/_signed-in/manage/index.e2e.model";
import { NavigationBar } from "#/shared/components/navigation-rail/index.e2e.model";
import { Snackbar } from "#/shared/components/snackbar/index.e2e.model";
import { AutocompleteField } from "#/shared/components/text-field/autocomplete-field/index.e2e.model";
import {
  adminFixtures,
  authenticationFixtures,
  createTest,
  databaseFixtures,
  expect,
  seedKeysets,
  seedOwnKeyset,
  supabaseFixtures,
} from "#e2e/fixtures";

import { ProfilesPage } from "./index.e2e.model";

const test = createTest({
  managePage: ManagePage,
  navigationBar: NavigationBar,
  profilesPage: ProfilesPage,
  snackbar: Snackbar,
})
  .extend(authenticationFixtures)
  .extend(databaseFixtures)
  .extend(adminFixtures)
  .extend(supabaseFixtures);

test("searches and opens profiles beyond the API page limit", async ({
  network,
  profilesPage,
  managePage,
}) => {
  const profiles = Array.from({ length: 1001 }, (_, index) => ({
    name: `Profile ${String(index).padStart(4, "0")}`,
    created_at: "2026-01-01T00:00:00Z",
    cherry: false,
    keysets: [{ count: 0 }],
  }));
  network.use(
    http.get("*/rest/v1/profiles", ({ request }) => {
      const url = new URL(request.url);
      const offset = Number(url.searchParams.get("offset") ?? 0);
      const limit = Number(url.searchParams.get("limit") ?? 1000);
      return HttpResponse.json(profiles.slice(offset, offset + limit));
    }),
  );

  await managePage.goto();
  await managePage.dataLink.click();
  await profilesPage.search.fill("Profile 1000");
  await expect(profilesPage.getText("Profile 1000")).toBeVisible();
  const edit = await profilesPage.openEditDialog("Profile 1000");
  await expect(edit.name).toHaveValue("Profile 1000");
});

test("form options load before the form is opened", async ({ page, managePage }) => {
  await managePage.goto();
  const manufacturers = page.waitForResponse("**/rest/v1/manufacturers?*");
  const materials = page.waitForResponse("**/rest/v1/materials?*");
  await managePage.dataLink.click();
  await manufacturers;
  await materials;
});

test("only unused profiles can be deleted", async ({
  page,
  supabaseAdmin,
  testStack,
  profilesPage,
}) => {
  const suffix = crypto.randomUUID();
  const usedProfile = `Used ${suffix}`;
  const unusedProfile = `Unused ${suffix}`;
  const designer = `Designer ${suffix}`;
  const keysetId = `profile-${suffix}`;
  testStack.defer(async () => {
    await supabaseAdmin.from("keysets").delete().eq("id", keysetId).throwOnError();
    await supabaseAdmin
      .from("profiles")
      .delete()
      .in("name", [usedProfile, unusedProfile])
      .throwOnError();
    await supabaseAdmin.from("designers").delete().eq("username", designer).throwOnError();
  });
  await supabaseAdmin
    .from("profiles")
    .insert([{ name: usedProfile }, { name: unusedProfile }])
    .throwOnError();
  await supabaseAdmin.from("designers").insert({ username: designer }).throwOnError();
  await seedKeysets([
    {
      id: keysetId,
      profile: usedProfile,
      colorway: "Example",
      ic_date: "2026-01-01",
      thumbnail: "",
      details: "",
      designers: [designer],
    },
  ]);

  await profilesPage.goto();
  await profilesPage.search.fill(suffix);
  await expect(profilesPage.getDeleteButton(usedProfile)).toBeDisabled();
  const unusedDelete = profilesPage.getDeleteButton(unusedProfile);
  await expect(unusedDelete).toBeEnabled();
  const confirm = profilesPage.getDeleteDialog(unusedProfile);
  await unusedDelete.click();
  await confirm.cancel.click();
  await expect(profilesPage.getText(unusedProfile)).toBeVisible();
  await unusedDelete.click();
  await confirm.submit.click();
  await expect(profilesPage.getText(unusedProfile)).toHaveCount(0);
  await page.reload();
  await expect(profilesPage.getText(unusedProfile)).toHaveCount(0);
  await expect(profilesPage.getDeleteButton(usedProfile)).toBeDisabled();
});

test("creates a Cherry profile and clears the form when reopened", async ({
  supabaseAdmin,
  testStack,
  profilesPage,
}) => {
  const suffix = crypto.randomUUID();
  const profile = `New ${suffix}`;
  testStack.defer(async () => {
    await supabaseAdmin.from("profiles").delete().eq("name", profile).throwOnError();
  });

  await profilesPage.goto();
  await profilesPage.search.fill(suffix);
  const dialog = await profilesPage.openCreateDialog();
  await dialog.name.fill(profile);
  await dialog.cherry.check();
  await dialog.submit.click();
  await expect(dialog.root).not.toBeVisible();
  await expect(profilesPage.getText(profile)).toBeVisible();

  const { data } = await supabaseAdmin
    .from("profiles")
    .select("cherry, default_manufacturer, default_material, default_sculpt")
    .eq("name", profile)
    .single()
    .throwOnError();
  expect(data).toEqual({
    cherry: true,
    default_manufacturer: null,
    default_material: null,
    default_sculpt: null,
  });

  await profilesPage.createButton.click();
  await expect(dialog.name).toHaveValue("");
  await expect(dialog.cherry).not.toBeChecked();
});

test("saves and clears profile defaults", async ({
  page,
  supabaseAdmin,
  testStack,
  profilesPage,
}) => {
  const suffix = crypto.randomUUID();
  const profile = `Defaults ${suffix}`;
  const manufacturer = `Maker ${suffix}`;
  const material = `Material ${suffix}`;
  testStack.defer(async () => {
    await supabaseAdmin.from("profiles").delete().eq("name", profile).throwOnError();
    await supabaseAdmin.from("manufacturers").delete().eq("name", manufacturer).throwOnError();
    await supabaseAdmin.from("materials").delete().eq("name", material).throwOnError();
  });
  await supabaseAdmin.from("manufacturers").insert({ name: manufacturer }).throwOnError();
  await supabaseAdmin.from("materials").insert({ name: material }).throwOnError();

  await profilesPage.goto();
  await profilesPage.search.fill(suffix);
  const create = await profilesPage.openCreateDialog();
  await create.name.fill(profile);
  await create.manufacturer.choose(manufacturer);
  await create.material.choose(material);
  await create.sculpt.fill("0-1-2-3-4-5");
  await create.submit.click();
  await expect(create.root).not.toBeVisible();
  const { data: created } = await supabaseAdmin
    .from("profiles")
    .select("default_manufacturer, default_material, default_sculpt")
    .eq("name", profile)
    .single()
    .throwOnError();
  expect(created).toEqual({
    default_manufacturer: manufacturer,
    default_material: material,
    default_sculpt: "0-1-2-3-4-5",
  });

  await supabaseAdmin
    .from("profiles")
    .update({ default_sculpt: "R-1-R2" })
    .eq("name", profile)
    .throwOnError();
  await page.reload();
  const edit = await profilesPage.openEditDialog(profile);
  await expect(edit.sculpt).toHaveValue("R-1-R2");
  await edit.submit.click();
  await expect(edit.root).not.toBeVisible();
  const { data: unchanged } = await supabaseAdmin
    .from("profiles")
    .select("default_sculpt")
    .eq("name", profile)
    .single()
    .throwOnError();
  expect(unchanged.default_sculpt).toBe("R-1-R2");

  await profilesPage.getEditButton(profile).click();
  await edit.manufacturer.combobox.clear();
  await page.keyboard.press("Tab");
  await edit.material.combobox.clear();
  await page.keyboard.press("Tab");
  await edit.sculpt.fill(" ");
  await edit.submit.click();
  await expect(edit.root).not.toBeVisible();
  const { data: cleared } = await supabaseAdmin
    .from("profiles")
    .select("default_manufacturer, default_material, default_sculpt")
    .eq("name", profile)
    .single()
    .throwOnError();
  expect(cleared).toEqual({
    default_manufacturer: null,
    default_material: null,
    default_sculpt: null,
  });
});

test("keeps a reopened creation draft when an earlier submission finishes", async ({
  page,
  supabaseAdmin,
  testStack,
  profilesPage,
  managePage,
}) => {
  const suffix = crypto.randomUUID();
  const profile = `Pending ${suffix}`;
  const draft = `Draft ${crypto.randomUUID()}`;
  const requestStarted = Promise.withResolvers<void>();
  const releaseRequest = Promise.withResolvers<void>();
  testStack.defer(async () => {
    await supabaseAdmin.from("profiles").delete().eq("name", profile).throwOnError();
  });
  testStack.defer(() => releaseRequest.resolve());
  await page.route("**/rest/v1/profiles*", async (route) => {
    if (route.request().method() === "POST") {
      requestStarted.resolve();
      await releaseRequest.promise;
    }
    await route.continue();
  });

  await managePage.goto();
  await managePage.dataLink.click();
  await profilesPage.search.fill(suffix);
  const dialog = await profilesPage.openCreateDialog();
  const name = dialog.name;
  const cherry = dialog.cherry;
  await name.fill(profile);
  await dialog.submit.click();
  await requestStarted.promise;

  await expect(dialog.cancel).toBeDisabled();
  await page.keyboard.press("Escape");
  await expect(dialog.root).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(/\/manage\/?$/);
  await page.goForward();
  await profilesPage.createButton.click();
  await name.fill(draft);
  await cherry.check();
  releaseRequest.resolve();
  await expect(profilesPage.getText(profile)).toHaveCount(1);
  await expect(dialog.root).toBeVisible();
  await expect(name).toHaveValue(draft);
  await expect(cherry).toBeChecked();
});

test("shows creation errors inside the dialog and allows a retry", async ({
  supabaseAdmin,
  testStack,
  profilesPage,
}) => {
  const suffix = crypto.randomUUID();
  const existing = `Existing ${suffix}`;
  const replacement = `Replacement ${suffix}`;
  testStack.defer(async () => {
    await supabaseAdmin
      .from("profiles")
      .delete()
      .in("name", [existing, replacement])
      .throwOnError();
  });
  await supabaseAdmin.from("profiles").insert({ name: existing }).throwOnError();

  await profilesPage.goto();
  await profilesPage.search.fill(suffix);
  const dialog = await profilesPage.openCreateDialog();
  const name = dialog.name;
  await name.fill(existing);
  await dialog.submit.click();
  await expect(dialog.error).toHaveText("Failed to create profile");
  await expect(name).toHaveValue(existing);
  await name.fill(replacement);
  await dialog.submit.click();
  await expect(dialog.root).not.toBeVisible();
  await expect(profilesPage.getText(replacement)).toBeVisible();

  await profilesPage.createButton.click();
  await expect(dialog.error).toBeEmpty();
});

test("edits a profile and updates its associated keysets", async ({
  page,
  supabaseAdmin,
  testStack,
  profilesPage,
  managePage,
  navigationBar,
}) => {
  const suffix = crypto.randomUUID();
  const original = `Original ${suffix}`;
  const renamed = `Renamed ${suffix}`;
  const other = `Other ${suffix}`;
  const designer = `Designer ${suffix}`;
  const keysetId = `profile-update-${suffix}`;
  const colorway = `Example${suffix.replaceAll("-", "")}`;
  testStack.defer(async () => {
    await supabaseAdmin.from("keysets").delete().eq("id", keysetId).throwOnError();
    await supabaseAdmin
      .from("profiles")
      .delete()
      .in("name", [original, renamed, other])
      .throwOnError();
    await supabaseAdmin.from("designers").delete().eq("username", designer).throwOnError();
  });
  await supabaseAdmin
    .from("profiles")
    .insert([
      { name: original, cherry: true },
      { name: other, cherry: false },
    ])
    .throwOnError();
  await supabaseAdmin.from("designers").insert({ username: designer }).throwOnError();
  await seedKeysets([
    {
      id: keysetId,
      profile: original,
      colorway,
      ic_date: "2026-01-01",
      thumbnail: "",
      details: "",
      designers: [designer],
    },
  ]);

  await page.goto(`/search?query=${colorway}`);
  await expect(page.getByRole("heading", { name: `${original} ${colorway}` })).toBeVisible();
  await navigationBar.getLink("Manage").click();
  await managePage.dataLink.click();
  await profilesPage.search.fill(suffix);
  const dialog = await profilesPage.openEditDialog(original);
  const name = dialog.name;
  const cherry = dialog.cherry;
  await expect(name).toHaveValue(original);
  await expect(cherry).toBeChecked();
  await name.fill(renamed);
  await cherry.uncheck();
  await dialog.submit.click();
  await expect(dialog.root).not.toBeVisible();
  await expect(profilesPage.getEditButton(renamed)).toBeVisible();

  const { data: keyset } = await supabaseAdmin
    .from("keysets")
    .select("profile")
    .eq("id", keysetId)
    .single()
    .throwOnError();
  const { data: profile } = await supabaseAdmin
    .from("profiles")
    .select("cherry")
    .eq("name", keyset.profile)
    .single()
    .throwOnError();
  expect({ profile: keyset.profile, cherry: profile.cherry }).toEqual({
    profile: renamed,
    cherry: false,
  });

  await profilesPage.getEditButton(other).click();
  await expect(name).toHaveValue(other);
  await expect(cherry).not.toBeChecked();
  await dialog.cancel.click();
  await profilesPage.getEditButton(renamed).click();
  await expect(name).toHaveValue(renamed);
  await expect(cherry).not.toBeChecked();
  await dialog.cancel.click();
  await page.goBack();
  await page.goBack();
  await expect(page.getByRole("heading", { name: `${renamed} ${colorway}` })).toBeVisible();
});

test("retains edits after an update fails and allows a retry", async ({
  supabaseAdmin,
  testStack,
  profilesPage,
}) => {
  const suffix = crypto.randomUUID();
  const original = `Original ${suffix}`;
  const existing = `Existing ${suffix}`;
  const renamed = `Renamed ${suffix}`;
  testStack.defer(async () => {
    await supabaseAdmin
      .from("profiles")
      .delete()
      .in("name", [original, existing, renamed])
      .throwOnError();
  });
  await supabaseAdmin
    .from("profiles")
    .insert([{ name: original }, { name: existing }])
    .throwOnError();

  await profilesPage.goto();
  await profilesPage.search.fill(suffix);
  const dialog = await profilesPage.openEditDialog(original);
  const name = dialog.name;
  await name.fill(existing);
  await dialog.cherry.check();
  await dialog.submit.click();
  await expect(dialog.error).toHaveText("Failed to update profile");
  await expect(name).toHaveValue(existing);
  await expect(dialog.cherry).toBeChecked();
  await name.fill(renamed);
  await dialog.submit.click();
  await expect(dialog.root).not.toBeVisible();
  await expect(profilesPage.getEditButton(renamed)).toBeVisible();
});

test("reports an update when the selected profile has been deleted", async ({
  supabaseAdmin,
  testStack,
  profilesPage,
}) => {
  const suffix = crypto.randomUUID();
  const original = `Removed ${suffix}`;
  testStack.defer(async () => {
    await supabaseAdmin.from("profiles").delete().eq("name", original).throwOnError();
  });
  await supabaseAdmin.from("profiles").insert({ name: original }).throwOnError();

  await profilesPage.goto();
  await profilesPage.search.fill(suffix);
  const dialog = await profilesPage.openEditDialog(original);
  await supabaseAdmin.from("profiles").delete().eq("name", original).throwOnError();
  await dialog.submit.click();
  await expect(dialog.error).toHaveText("Failed to update profile");
  await expect(dialog.name).toHaveValue(original);
});

test("closes the creation dialog when leaving the route through browser history", async ({
  page,
  profilesPage,
  managePage,
}) => {
  await managePage.goto();
  await managePage.dataLink.click();
  await profilesPage.createButton.click();
  await expect(profilesPage.createDialog.root).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(/\/manage\/?$/);
  await page.goForward();
  await expect(page).toHaveURL(/\/manage\/data\/profiles\/?$/);
  await expect(page.getByRole("heading", { name: "Profiles" })).toBeVisible();
  await expect(profilesPage.createDialog.root).not.toBeVisible();
});

test("keeps the profile list and offers a retry when a refresh fails", async ({
  supabaseAdmin,
  network,
  testStack,
  profilesPage,
  snackbar,
}) => {
  const suffix = crypto.randomUUID();
  const profile = `Refresh ${suffix}`;
  testStack.defer(async () => {
    await supabaseAdmin.from("profiles").delete().eq("name", profile).throwOnError();
  });
  await supabaseAdmin.from("profiles").insert({ name: profile }).throwOnError();
  await profilesPage.goto();
  await profilesPage.search.fill(suffix);
  await expect(profilesPage.getText(profile)).toBeVisible();

  let fail = true;
  network.use(
    http.get("*/rest/v1/profiles", () =>
      fail ? HttpResponse.json({ message: "Unavailable" }, { status: 400 }) : passthrough(),
    ),
  );
  await profilesPage.deleteItem(profile);
  await expect(snackbar.getMessage("Could not refresh profiles.")).toBeVisible({ timeout: 15_000 });
  await expect(profilesPage.getText(profile)).toBeVisible();

  fail = false;
  await snackbar.getAction("Retry").click();
  await expect(profilesPage.getText(profile)).toHaveCount(0);
  await expect(snackbar.getMessage("Could not refresh profiles.")).toHaveCount(0);
});

test("refreshes Explore profile options after creation and deletion", async ({
  page,
  supabaseAdmin,
  testStack,
  profilesPage,
  managePage,
  navigationBar,
}) => {
  const suffix = crypto.randomUUID();
  const profile = `Filter ${suffix}`;
  const keysetId = `filter-profile-${crypto.randomUUID()}`;
  const designer = `Filter designer ${crypto.randomUUID()}`;
  // A profile with a set of its own shows that the options have loaded.
  const { profile: loadedProfile } = await seedOwnKeyset({ admin: supabaseAdmin, testStack });
  testStack.defer(async () => {
    await supabaseAdmin.from("keysets").delete().eq("id", keysetId).throwOnError();
    await supabaseAdmin.from("profiles").delete().eq("name", profile).throwOnError();
    await supabaseAdmin.from("designers").delete().eq("username", designer).throwOnError();
  });

  await page.goto("/");
  await page.getByRole("button", { name: "Sort and filter" }).click();
  const sheet = page.getByRole("dialog", { name: "Sort and filter" });
  const profileFilter = new AutocompleteField(sheet.getByRole("combobox", { name: "Profiles" }));
  await profileFilter.search(loadedProfile);
  await expect(profileFilter.getOption(loadedProfile)).toBeVisible();
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");

  await navigationBar.getLink("Manage").click();
  await managePage.dataLink.click();
  await profilesPage.search.fill(suffix);
  const dialog = await profilesPage.openCreateDialog();
  await dialog.name.fill(profile);
  await dialog.submit.click();
  await expect(dialog.root).not.toBeVisible();
  await expect(profilesPage.getText(profile)).toBeVisible();
  await supabaseAdmin.from("designers").insert({ username: designer }).throwOnError();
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

  await navigationBar.getLink("Explore").click();
  await page.getByRole("button", { name: "Sort and filter" }).click();
  await profileFilter.search(profile);
  await expect(profileFilter.getOption(profile)).toBeVisible();
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");

  await navigationBar.getLink("Manage").click();
  await managePage.dataLink.click();
  await supabaseAdmin.from("keysets").delete().eq("id", keysetId).throwOnError();
  await profilesPage.search.fill(suffix);
  await profilesPage.deleteItem(profile);
  await expect(profilesPage.getText(profile)).toHaveCount(0);

  await navigationBar.getLink("Explore").click();
  await page.getByRole("button", { name: "Sort and filter" }).click();
  await profileFilter.search(loadedProfile);
  await expect(profileFilter.getOption(loadedProfile)).toBeVisible();
  await profileFilter.search(profile);
  await expect(profileFilter.getOption(profile)).toHaveCount(0);
});
