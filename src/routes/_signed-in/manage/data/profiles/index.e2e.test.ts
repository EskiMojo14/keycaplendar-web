import { randomUUID } from "node:crypto";

import { http, HttpResponse, passthrough } from "msw";

import {
  adminFixtures,
  authenticationFixtures,
  databaseFixtures,
  expect,
  seedKeysets,
  supabaseFixtures,
  test as base,
} from "#e2e/fixtures";

const test = base
  .extend(authenticationFixtures)
  .extend(databaseFixtures)
  .extend(adminFixtures)
  .extend(supabaseFixtures);

test("searches and opens profiles beyond the API page limit", async ({ page, network }) => {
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

  await page.goto("/manage");
  await page.getByRole("link", { name: "Data", exact: true }).click();
  await page.getByRole("searchbox", { name: "Search profiles" }).fill("Profile 1000");
  await expect(page.getByText("Profile 1000", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Edit Profile 1000" }).click();
  await expect(page.getByRole("textbox", { name: "Name" })).toHaveValue("Profile 1000");
});

test("only unused profiles can be deleted", async ({ page, supabaseAdmin, testStack }) => {
  const suffix = randomUUID();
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

  await page.goto("/manage/data/profiles");
  await expect(page.getByRole("button", { name: `Delete ${usedProfile}` })).toBeDisabled();
  const unusedDelete = page.getByRole("button", { name: `Delete ${unusedProfile}` });
  await expect(unusedDelete).toBeEnabled();
  await unusedDelete.click();
  await page.getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(page.getByText(unusedProfile, { exact: true })).toBeVisible();
  await unusedDelete.click();
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(page.getByText(unusedProfile, { exact: true })).toHaveCount(0);
  await page.reload();
  await expect(page.getByText(unusedProfile, { exact: true })).toHaveCount(0);
  await expect(page.getByRole("button", { name: `Delete ${usedProfile}` })).toBeDisabled();
});

test("creates a Cherry profile and clears the form when reopened", async ({
  page,
  supabaseAdmin,
  testStack,
}) => {
  const profile = `New ${randomUUID()}`;
  testStack.defer(async () => {
    await supabaseAdmin.from("profiles").delete().eq("name", profile).throwOnError();
  });

  await page.goto("/manage/data/profiles");
  await page.getByRole("button", { name: "Create profile" }).click();
  const dialog = page.getByRole("alertdialog", { name: "Create profile" });
  await dialog.getByRole("textbox", { name: "Name" }).fill(profile);
  await dialog.getByRole("checkbox", { name: "Cherry" }).check();
  await dialog.getByRole("button", { name: "Create", exact: true }).click();
  await expect(dialog).not.toBeVisible();
  await expect(page.getByText(profile, { exact: true })).toBeVisible();

  const { data } = await supabaseAdmin
    .from("profiles")
    .select("cherry")
    .eq("name", profile)
    .single()
    .throwOnError();
  expect(data.cherry).toBe(true);

  await page.getByRole("button", { name: "Create profile" }).click();
  await expect(dialog.getByRole("textbox", { name: "Name" })).toHaveValue("");
  await expect(dialog.getByRole("checkbox", { name: "Cherry" })).not.toBeChecked();
});

test("keeps a reopened creation draft when an earlier submission finishes", async ({
  page,
  supabaseAdmin,
  testStack,
}) => {
  const profile = `Pending ${randomUUID()}`;
  const draft = `Draft ${randomUUID()}`;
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

  await page.goto("/manage");
  await page.getByRole("link", { name: "Data", exact: true }).click();
  await page.getByRole("button", { name: "Create profile" }).click();
  const dialog = page.getByRole("alertdialog", { name: "Create profile" });
  const name = dialog.getByRole("textbox", { name: "Name" });
  const cherry = dialog.getByRole("checkbox", { name: "Cherry" });
  await name.fill(profile);
  await dialog.getByRole("button", { name: "Create", exact: true }).click();
  await requestStarted.promise;

  await expect(dialog.getByRole("button", { name: "Cancel" })).toBeDisabled();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(/\/manage\/?$/);
  await page.goForward();
  await page.getByRole("button", { name: "Create profile" }).click();
  await name.fill(draft);
  await cherry.check();
  releaseRequest.resolve();
  await expect(page.getByText(profile, { exact: true })).toHaveCount(1);
  await expect(dialog).toBeVisible();
  await expect(name).toHaveValue(draft);
  await expect(cherry).toBeChecked();
});

test("shows creation errors inside the dialog and allows a retry", async ({
  page,
  supabaseAdmin,
  testStack,
}) => {
  const suffix = randomUUID();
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

  await page.goto("/manage/data/profiles");
  await page.getByRole("button", { name: "Create profile" }).click();
  const dialog = page.getByRole("alertdialog", { name: "Create profile" });
  const name = dialog.getByRole("textbox", { name: "Name" });
  await name.fill(existing);
  await dialog.getByRole("button", { name: "Create", exact: true }).click();
  await expect(dialog.getByRole("alert")).toHaveText("Failed to create profile");
  await expect(name).toHaveValue(existing);
  await name.fill(replacement);
  await dialog.getByRole("button", { name: "Create", exact: true }).click();
  await expect(dialog).not.toBeVisible();
  await expect(page.getByText(replacement, { exact: true })).toBeVisible();

  await page.getByRole("button", { name: "Create profile" }).click();
  await expect(dialog.getByRole("alert")).toBeEmpty();
});

test("edits a profile and updates its associated keysets", async ({
  page,
  supabaseAdmin,
  testStack,
}) => {
  const suffix = randomUUID();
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
  await page.getByRole("link", { name: "Manage" }).click();
  await page.getByRole("link", { name: "Data", exact: true }).click();
  await page.getByRole("button", { name: `Edit ${original}` }).click();
  const dialog = page.getByRole("alertdialog", { name: "Edit profile" });
  const name = dialog.getByRole("textbox", { name: "Name" });
  const cherry = dialog.getByRole("checkbox", { name: "Cherry" });
  await expect(name).toHaveValue(original);
  await expect(cherry).toBeChecked();
  await name.fill(renamed);
  await cherry.uncheck();
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(dialog).not.toBeVisible();
  await expect(page.getByRole("button", { name: `Edit ${renamed}` })).toBeVisible();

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

  await page.getByRole("button", { name: `Edit ${other}` }).click();
  await expect(name).toHaveValue(other);
  await expect(cherry).not.toBeChecked();
  await dialog.getByRole("button", { name: "Cancel" }).click();
  await page.getByRole("button", { name: `Edit ${renamed}` }).click();
  await expect(name).toHaveValue(renamed);
  await expect(cherry).not.toBeChecked();
  await dialog.getByRole("button", { name: "Cancel" }).click();
  await page.goBack();
  await page.goBack();
  await expect(page.getByRole("heading", { name: `${renamed} ${colorway}` })).toBeVisible();
});

test("retains edits after an update fails and allows a retry", async ({
  page,
  supabaseAdmin,
  testStack,
}) => {
  const suffix = randomUUID();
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

  await page.goto("/manage/data/profiles");
  await page.getByRole("button", { name: `Edit ${original}` }).click();
  const dialog = page.getByRole("alertdialog", { name: "Edit profile" });
  const name = dialog.getByRole("textbox", { name: "Name" });
  await name.fill(existing);
  await dialog.getByRole("checkbox", { name: "Cherry" }).check();
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(dialog.getByRole("alert")).toHaveText("Failed to update profile");
  await expect(name).toHaveValue(existing);
  await expect(dialog.getByRole("checkbox", { name: "Cherry" })).toBeChecked();
  await name.fill(renamed);
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(dialog).not.toBeVisible();
  await expect(page.getByRole("button", { name: `Edit ${renamed}` })).toBeVisible();
});

test("reports an update when the selected profile has been deleted", async ({
  page,
  supabaseAdmin,
  testStack,
}) => {
  const original = `Removed ${randomUUID()}`;
  testStack.defer(async () => {
    await supabaseAdmin.from("profiles").delete().eq("name", original).throwOnError();
  });
  await supabaseAdmin.from("profiles").insert({ name: original }).throwOnError();

  await page.goto("/manage/data/profiles");
  await page.getByRole("button", { name: `Edit ${original}` }).click();
  const dialog = page.getByRole("alertdialog", { name: "Edit profile" });
  await supabaseAdmin.from("profiles").delete().eq("name", original).throwOnError();
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(dialog.getByRole("alert")).toHaveText("Failed to update profile");
  await expect(dialog.getByRole("textbox", { name: "Name" })).toHaveValue(original);
});

test("closes the creation dialog when leaving the route through browser history", async ({
  page,
}) => {
  await page.goto("/manage");
  await page.getByRole("link", { name: "Data", exact: true }).click();
  await page.getByRole("button", { name: "Create profile" }).click();
  await expect(page.getByRole("alertdialog", { name: "Create profile" })).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(/\/manage\/?$/);
  await page.goForward();
  await expect(page).toHaveURL(/\/manage\/data\/profiles\/?$/);
  await expect(page.getByRole("heading", { name: "Profiles" })).toBeVisible();
  await expect(page.getByRole("alertdialog", { name: "Create profile" })).not.toBeVisible();
});

test("keeps the profile list and offers a retry when a refresh fails", async ({
  page,
  supabaseAdmin,
  network,
  testStack,
}) => {
  const profile = `Refresh ${randomUUID()}`;
  testStack.defer(async () => {
    await supabaseAdmin.from("profiles").delete().eq("name", profile).throwOnError();
  });
  await supabaseAdmin.from("profiles").insert({ name: profile }).throwOnError();
  await page.goto("/manage/data/profiles");
  await expect(page.getByText(profile, { exact: true })).toBeVisible();

  let fail = true;
  network.use(
    http.get("*/rest/v1/profiles", () =>
      fail ? HttpResponse.json({ message: "Unavailable" }, { status: 400 }) : passthrough(),
    ),
  );
  await page.getByRole("button", { name: `Delete ${profile}` }).click();
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(page.getByText("Could not refresh profiles.")).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText(profile, { exact: true })).toBeVisible();

  fail = false;
  await page.getByRole("button", { name: "Retry" }).click();
  await expect(page.getByText(profile, { exact: true })).toHaveCount(0);
  await expect(page.getByText("Could not refresh profiles.")).toHaveCount(0);
});

test("refreshes Explore profile options after creation and deletion", async ({
  page,
  supabaseAdmin,
  testStack,
}) => {
  const profile = `Filter ${randomUUID()}`;
  testStack.defer(async () => {
    await supabaseAdmin.from("profiles").delete().eq("name", profile).throwOnError();
  });

  await page.goto("/");
  await page.getByRole("button", { name: "Sort and filter" }).click();
  const sheet = page.getByRole("dialog", { name: "Sort and filter" });
  await sheet.getByRole("combobox", { name: "Profiles" }).click();
  await expect(page.getByRole("option", { name: "Cherry", exact: true })).toBeVisible();
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");

  await page.getByRole("link", { name: "Manage" }).click();
  await page.getByRole("link", { name: "Data", exact: true }).click();
  await page.getByRole("button", { name: "Create profile" }).click();
  const dialog = page.getByRole("alertdialog", { name: "Create profile" });
  await dialog.getByRole("textbox", { name: "Name" }).fill(profile);
  await dialog.getByRole("button", { name: "Create", exact: true }).click();
  await expect(dialog).not.toBeVisible();
  await expect(page.getByText(profile, { exact: true })).toBeVisible();

  await page.getByRole("link", { name: "Explore" }).click();
  await page.getByRole("button", { name: "Sort and filter" }).click();
  await sheet.getByRole("combobox", { name: "Profiles" }).click();
  await expect(page.getByRole("option", { name: profile, exact: true })).toBeVisible();
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");

  await page.getByRole("link", { name: "Manage" }).click();
  await page.getByRole("link", { name: "Data", exact: true }).click();
  await page.getByRole("button", { name: `Delete ${profile}` }).click();
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(page.getByText(profile, { exact: true })).toHaveCount(0);

  await page.getByRole("link", { name: "Explore" }).click();
  await page.getByRole("button", { name: "Sort and filter" }).click();
  await sheet.getByRole("combobox", { name: "Profiles" }).click();
  await expect(page.getByRole("option", { name: "Cherry", exact: true })).toBeVisible();
  await expect(page.getByRole("option", { name: profile, exact: true })).toHaveCount(0);
});
