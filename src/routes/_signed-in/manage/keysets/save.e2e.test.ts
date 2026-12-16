import * as crypto from "node:crypto";

import {
  authenticationFixtures,
  databaseFixtures,
  expect,
  supabaseFixtures,
  test as base,
} from "#e2e/fixtures";
import { katLich } from "#test/common/fixtures/keysets";

const test = base.extend(authenticationFixtures).extend(databaseFixtures).extend(supabaseFixtures);

test("creates a keyset with an uploaded image and retains that image on edit", async ({
  page,
  localDatabase,
  testUser,
  testStack,
  supabaseAdmin,
  request,
}) => {
  const suffix = crypto.randomUUID();
  const colourway = `New ${suffix}`;
  const editedColourway = `Edited ${suffix}`;
  const bucket = supabaseAdmin.storage.from("keyset-images");
  testStack.defer(async () => {
    const { data: keysets } = await supabaseAdmin
      .from("keysets")
      .delete()
      .in("colorway", [colourway, editedColourway])
      .select("thumbnail")
      .throwOnError();
    const paths = keysets
      .map(({ thumbnail }) => new URL(thumbnail).pathname.split("/").at(-1))
      .filter((path) => path !== undefined);
    if (!paths.length) return;
    const { error } = await bucket.remove(paths);
    if (error) throw error;
  });
  await localDatabase.sql`INSERT INTO private.user_roles (user_id, role) VALUES (${testUser.id}, 'editor')`;
  testStack.defer(async () => {
    await localDatabase.sql`DELETE FROM private.user_roles WHERE user_id = ${testUser.id} AND role = 'editor'`;
  });

  await page.goto("/manage/keysets/create");
  await page.getByRole("combobox", { name: "Profile" }).click();
  await page.getByRole("option", { name: katLich.profile, exact: true }).click();
  await page.getByRole("textbox", { name: "Colourway" }).fill(colourway);
  await page.getByRole("combobox", { name: "Designers" }).click();
  await page.getByRole("option", { name: katLich.designers[0], exact: true }).click();
  await page.keyboard.press("Escape");
  const icDate = page.getByRole("textbox", { name: "IC date" });
  await icDate.pressSequentially("31/10/2019");
  await icDate.press("Tab");
  await page.getByRole("textbox", { name: "Details link" }).fill("https://example.com/details");
  await page
    .getByRole("button", { name: "Keyset image", exact: true })
    .setInputFiles("test/common/fixtures/kat-lich.png");
  const save = page
    .getByRole("toolbar", { name: "Edit history" })
    .getByRole("button", { name: "Save keyset" });
  await save.click();
  await expect(
    page.getByRole("heading", { name: `${katLich.profile} ${colourway}`, level: 1 }),
  ).toBeVisible();

  const { data: created } = await supabaseAdmin
    .from("keysets")
    .select("id, thumbnail, seed_color")
    .eq("colorway", colourway)
    .single()
    .throwOnError();
  expect(new URL(created.thumbnail).pathname).toMatch(
    /\/object\/public\/keyset-images\/[^/]+\.png$/,
  );
  expect(created.seed_color).toMatch(/^#[a-f0-9]{6}$/);
  const image = await request.get(created.thumbnail);
  expect(image.ok()).toBe(true);
  expect(image.headers()["content-type"]).toBe("image/png");

  await page.getByRole("link", { name: "Edit keyset" }).click();
  await page.getByRole("textbox", { name: "Colourway" }).fill(editedColourway);
  await save.click();
  const editedHeading = page.getByRole("heading", {
    name: `${katLich.profile} ${editedColourway}`,
    level: 1,
  });
  await expect(editedHeading).toBeVisible();
  await page.reload();
  await expect(editedHeading).toBeVisible();
  const { data: edited } = await supabaseAdmin
    .from("keysets")
    .select("thumbnail, seed_color")
    .eq("id", created.id)
    .single()
    .throwOnError();
  expect(edited.thumbnail).toBe(created.thumbnail);
  expect(edited.seed_color).toBe(created.seed_color);

  await page.getByRole("link", { name: "Edit keyset" }).click();
  const colourwayInput = page.getByRole("textbox", { name: "Colourway" });
  await colourwayInput.fill(`Unsaved ${suffix}`);
  await supabaseAdmin
    .from("keysets")
    .update({ notes: "Another editor’s changes" })
    .eq("id", created.id)
    .throwOnError();
  await save.click();
  await expect(page.getByText(/This keyset changed since you opened it/)).toBeVisible();
  await expect(colourwayInput).toHaveValue(`Unsaved ${suffix}`);
  const { data: current } = await supabaseAdmin
    .from("keysets")
    .select("colorway, notes")
    .eq("id", created.id)
    .single()
    .throwOnError();
  expect(current.colorway).toBe(editedColourway);
  expect(current.notes).toBe("Another editor’s changes");
});
