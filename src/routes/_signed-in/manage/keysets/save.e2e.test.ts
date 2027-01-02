import * as crypto from "node:crypto";

import { http, HttpResponse, passthrough } from "msw";
import sharp from "sharp";

import { ExplorePage } from "#/routes/(keysets)/(explore)/{-$tab}.e2e.model";
import { KeysetDetailPages } from "#/routes/(keysets)/keysets/$id.{-$displayName}.e2e.model";
import { AutocompleteField } from "#/shared/components/text-field/autocomplete-field/index.e2e.model";
import {
  authenticationFixtures,
  createTest,
  databaseFixtures,
  expect,
  seedKeysets,
  seedOwnKeyset,
  supabaseFixtures,
  testDesigners,
} from "#e2e/fixtures";

import { keysetImageBucket } from "./-image-paths";
import { EditKeysetPage } from "./edit.$id.e2e.model";

const test = createTest({
  editKeysetPage: EditKeysetPage,
  explorePage: ExplorePage,
  keysetDetailPages: KeysetDetailPages,
})
  .extend(authenticationFixtures)
  .extend(databaseFixtures)
  .extend(supabaseFixtures);

/** The path of a stored keyset image within its bucket. */
function storedPath(url: string) {
  return new URL(url).pathname.split(`/object/public/${keysetImageBucket}/`)[1];
}

test("the keyset form recovers when an option list fails to load once", async ({
  network,
  explorePage,
  editKeysetPage,
  localDatabase,
  testUser,
  testStack,
}) => {
  await localDatabase.sql`INSERT INTO private.user_roles (user_id, role) VALUES (${testUser.id}, 'editor')`;
  testStack.defer(async () => {
    await localDatabase.sql`DELETE FROM private.user_roles WHERE user_id = ${testUser.id} AND role = 'editor'`;
  });
  let requests = 0;
  network.use(
    http.get("*/rest/v1/materials", ({ request }) => {
      // Explore's filters read the same table once the page is idle, without the usage counts.
      const select = new URL(request.url).searchParams.get("select");
      if (!select?.includes("keysets(count)")) return passthrough();
      requests += 1;
      return requests === 1
        ? HttpResponse.json({ message: "Unavailable" }, { status: 500 })
        : passthrough();
    }),
  );

  await explorePage.goto();
  await explorePage.addKeysetLink.click();
  await expect(editKeysetPage.colourway).toBeVisible();
  expect(requests).toBe(2);
});

test(
  "a date can be chosen from the calendar beside its field",
  { tag: "@cross-browser" },
  async ({ editKeysetPage, localDatabase, testUser, testStack, supabaseAdmin }) => {
    await localDatabase.sql`INSERT INTO private.user_roles (user_id, role) VALUES (${testUser.id}, 'editor')`;
    testStack.defer(async () => {
      await localDatabase.sql`DELETE FROM private.user_roles WHERE user_id = ${testUser.id} AND role = 'editor'`;
    });
    const keyset = await seedOwnKeyset({ admin: supabaseAdmin, testStack, icDate: "2024-07-10" });
    await editKeysetPage.gotoKeyset(keyset.id);

    const { icDate } = editKeysetPage;
    await icDate.calendarButton.click();
    await icDate.getDay("2024-07-24").click();
    await expect(icDate.calendar).toBeHidden();
    await expect(icDate.input).toHaveValue("24/07/2024");
  },
);

test("creates a keyset with an uploaded image and retains that image on edit", async ({
  page,
  explorePage,
  editKeysetPage,
  localDatabase,
  testUser,
  testStack,
  supabaseAdmin,
  request,
}) => {
  test.slow();
  const suffix = crypto.randomUUID();
  const profile = `Save ${suffix}`;
  const designer = `Designer ${suffix}`;
  // Registered first, so it runs after the keysets that use them are deleted.
  testStack.defer(async () => {
    await supabaseAdmin.from("profiles").delete().eq("name", profile).throwOnError();
    await supabaseAdmin.from("designers").delete().eq("username", designer).throwOnError();
  });
  await supabaseAdmin.from("profiles").insert({ name: profile }).throwOnError();
  await supabaseAdmin.from("designers").insert({ username: designer }).throwOnError();
  const colourway = `New ${suffix}`;
  const editedColourway = `Edited ${suffix}`;
  const bucket = supabaseAdmin.storage.from(keysetImageBucket);
  testStack.defer(async () => {
    const { data: keysets } = await supabaseAdmin
      .from("keysets")
      .delete()
      .in("colorway", [colourway, editedColourway])
      .select("thumbnail, square_thumbnail, sales_images(url), supplemental_images")
      .throwOnError();
    const paths = keysets
      .flatMap(({ thumbnail, square_thumbnail, sales_images, supplemental_images }) => [
        thumbnail,
        square_thumbnail,
        ...sales_images.map((image) => image.url),
        ...(supplemental_images ?? []),
      ])
      .map(storedPath)
      .filter((path) => path !== undefined);
    if (!paths.length) return;
    const { error } = await bucket.remove(paths);
    if (error) throw error;
  });
  await localDatabase.sql`INSERT INTO private.user_roles (user_id, role) VALUES (${testUser.id}, 'editor')`;
  testStack.defer(async () => {
    await localDatabase.sql`DELETE FROM private.user_roles WHERE user_id = ${testUser.id} AND role = 'editor'`;
  });

  await explorePage.goto();
  // The form's options start loading as soon as its link is hovered.
  const formOptions = page.waitForResponse("**/rest/v1/materials?*");
  await explorePage.addKeysetLink.hover();
  await formOptions;
  await explorePage.addKeysetLink.click();
  await new AutocompleteField(page.getByRole("combobox", { name: "Profile" })).choose(profile);
  await page.getByRole("textbox", { name: "Colourway" }).fill(colourway);
  await page.getByRole("textbox", { name: "Sculpt" }).fill("R-1 / R2--R3");
  const designers = new AutocompleteField(page.getByRole("combobox", { name: "Designers" }));
  await designers.choose(designer);
  await page.keyboard.press("Escape");
  const icDate = page.getByRole("textbox", { name: "IC date" });
  await icDate.pressSequentially("31/10/2019");
  await icDate.press("Tab");
  await page.getByRole("textbox", { name: "Details link" }).fill("https://example.com/details");
  const imageInput = page.getByRole("button", { name: "Keyset image", exact: true });
  const save = page
    .getByRole("toolbar", { name: "Edit history" })
    .getByRole("button", { name: "Save keyset" });
  const smallImage = await sharp("test/common/fixtures/kat-lich.png").resize(120, 67).toBuffer();
  await imageInput.setInputFiles({
    name: "small.png",
    mimeType: "image/png",
    buffer: smallImage,
  });
  await save.click();
  await expect(imageInput).toHaveAccessibleDescription(/Use an image at least 480 × 270 pixels\./);
  await expect(page.getByRole("button", { name: "Retry", exact: true })).toHaveCount(0);
  await expect(page.getByRole("textbox", { name: "Colourway" })).toHaveValue(colourway);
  await imageInput.setInputFiles({
    name: "unsupported.svg",
    mimeType: "image/svg+xml",
    buffer: Buffer.from("Not an image"),
  });
  await save.click();
  await expect(imageInput).toHaveAccessibleDescription(/Use a valid PNG, JPEG, WebP, GIF, or AVIF/);
  await expect(page.getByRole("button", { name: "Retry", exact: true })).toHaveCount(0);
  const largeImage = await sharp("test/common/fixtures/kat-lich.png")
    .resize(960, 960)
    .png()
    .toBuffer();
  const thirdPartyImage = await sharp("test/common/fixtures/kat-lich.png")
    .resize(640, 360)
    .png()
    .toBuffer();
  const largeUpload = { name: "large.png", mimeType: "image/png", buffer: largeImage };
  await imageInput.setInputFiles(largeUpload);
  await expect(imageInput).not.toHaveAccessibleDescription(
    /Use an image at least 480 × 270 pixels\./,
  );
  await editKeysetPage.addSalesImage.click();
  await editKeysetPage.addSalesImageDialog.file.setInputFiles(largeUpload);
  await editKeysetPage.addSalesImageDialog.submit.click();
  await expect(editKeysetPage.addSalesImageDialog.root).toBeHidden();
  await editKeysetPage.addSalesImage.click();
  await editKeysetPage.addSalesImageDialog.file.setInputFiles({
    name: "third-party.png",
    mimeType: "image/png",
    buffer: thirdPartyImage,
  });
  await editKeysetPage.addSalesImageDialog.thirdParty.check();
  await editKeysetPage.addSalesImageDialog.submit.click();
  await expect(editKeysetPage.addSalesImageDialog.root).toBeHidden();
  const thumbnailSource = `${suffix}.png`;
  testStack.defer(async () => {
    const { error } = await bucket.remove([thumbnailSource]);
    if (error) throw error;
  });
  const { error: sourceError } = await bucket.upload(thumbnailSource, largeImage, {
    contentType: "image/png",
  });
  if (sourceError) throw sourceError;
  const thumbnailUrl = bucket.getPublicUrl(thumbnailSource).data.publicUrl;
  await page
    .getByRole("group", { name: "Keyset image source" })
    .getByRole("button", { name: "URL", exact: true })
    .click();
  await page.getByRole("textbox", { name: "Keyset image", exact: true }).fill(thumbnailUrl);
  await page.getByRole("button", { name: "Add image" }).click();
  const imageDialog = page.getByRole("dialog", { name: "Add image" });
  await imageDialog.getByRole("button", { name: "Image", exact: true }).setInputFiles(largeUpload);
  await imageDialog.getByRole("button", { name: "Save image" }).click();
  await page.route(
    "**/_serverFn/**",
    async (route) => {
      await route.fetch();
      await route.abort("failed");
    },
    { times: 1 },
  );
  await save.click();
  await expect(page.getByText("Could not save the keyset. Try saving again.")).toBeVisible();
  const { error: removeSourceError } = await bucket.remove([thumbnailSource]);
  if (removeSourceError) throw removeSourceError;
  await expect(page.getByRole("textbox", { name: "Colourway" })).toHaveValue(colourway);
  const notes = page.getByRole("textbox", { name: "Notes" });
  await notes.fill("Edits after an uncertain save");
  await save.click();
  await expect(page.getByRole("alert")).toContainText(
    "An earlier attempt may already have saved this keyset.",
  );
  await expect(notes).toHaveValue("Edits after an uncertain save");
  await notes.clear();
  await save.click();
  const createdHeading = page.getByRole("heading", {
    name: `${profile} ${colourway}`,
    level: 1,
  });
  await expect(createdHeading).toBeVisible();
  // The saved keyset replaces the editor in history.
  await page.goBack();
  await expect(page).toHaveURL((url) => explorePage.matchesUrl(url));
  await page.goForward();
  await expect(createdHeading).toBeVisible();

  const { data: created } = await supabaseAdmin
    .from("keysets")
    .select(
      "id, thumbnail, square_thumbnail, seed_color, sales_images(id, url, third_party), supplemental_images, sculpt",
    )
    .eq("colorway", colourway)
    .order("position", { referencedTable: "sales_images" })
    .single()
    .throwOnError();
  const { count } = await supabaseAdmin
    .from("keysets")
    .select("id", { count: "exact", head: true })
    .eq("colorway", colourway)
    .throwOnError();
  expect(count).toBe(1);
  expect(created.sculpt).toBe("R-1 / R2--R3");
  expect(storedPath(created.thumbnail)).toMatch(/^thumbnails\/[^/]+\.webp$/);
  expect(created.sales_images).toEqual([
    expect.objectContaining({ third_party: false }),
    expect.objectContaining({ third_party: true }),
  ]);
  for (const { url } of created.sales_images) {
    expect(storedPath(url)).toMatch(/^sales-graphs\/[^/]+\.webp$/);
  }
  expect(created.supplemental_images.map(storedPath)).toEqual([
    expect.stringMatching(/^supplemental-images\//),
  ]);
  expect(created.seed_color).toMatch(/^#[a-f0-9]{6}$/);
  const image = await request.get(created.thumbnail);
  expect(image.ok()).toBe(true);
  expect(image.headers()["content-type"]).toBe("image/webp");
  expect(image.headers()["cache-control"]).toContain("max-age=31536000");
  const imageBytes = await image.body();
  const metadata = await sharp(imageBytes).metadata();
  expect([metadata.width, metadata.height]).toEqual([480, 270]);
  expect(storedPath(created.square_thumbnail)).toMatch(/^square-thumbnails\/[^/]+\.webp$/);
  const squareImage = await request.get(created.square_thumbnail);
  const squareMetadata = await sharp(await squareImage.body()).metadata();
  expect([squareMetadata.width, squareMetadata.height]).toEqual([320, 320]);
  expect(created.supplemental_images).toHaveLength(1);
  for (const url of created.supplemental_images) {
    const supplementalImage = await request.get(url);
    expect(await supplementalImage.body()).toEqual(largeImage);
  }
  const [firstSales, secondSales] = created.sales_images;
  if (!firstSales || !secondSales) throw new Error("Missing sales images");
  const salesImage = await request.get(firstSales.url);
  expect(salesImage.headers()["content-type"]).toBe("image/webp");
  const salesImageBytes = await salesImage.body();
  expect(salesImageBytes.length).toBeLessThan(largeImage.length);
  const salesMetadata = await sharp(salesImageBytes).metadata();
  expect([salesMetadata.width, salesMetadata.height]).toEqual([960, 960]);

  await page.getByRole("link", { name: "Edit keyset" }).click();
  await expect(page.getByRole("textbox", { name: "Sculpt" })).toHaveValue("R-1 / R2--R3");
  await page.getByRole("textbox", { name: "Colourway" }).fill(editedColourway);
  await save.click();
  const editedHeading = page.getByRole("heading", {
    name: `${profile} ${editedColourway}`,
    level: 1,
  });
  await expect(editedHeading).toBeVisible();
  await page.reload();
  await expect(editedHeading).toBeVisible();
  const { data: edited } = await supabaseAdmin
    .from("keysets")
    .select("thumbnail, square_thumbnail, seed_color")
    .eq("id", created.id)
    .single()
    .throwOnError();
  expect(edited.thumbnail).toBe(created.thumbnail);
  expect(edited.square_thumbnail).toBe(created.square_thumbnail);
  expect(edited.seed_color).toBe(created.seed_color);

  testStack.defer(async () => {
    const paths = [created.thumbnail, created.square_thumbnail]
      .map(storedPath)
      .filter((path) => path !== undefined);
    const { error } = await bucket.remove(paths);
    if (error) throw error;
  });
  await page.getByRole("link", { name: "Edit keyset" }).click();
  await page.getByRole("textbox", { name: "Keyset image" }).fill(firstSales.url);
  // Reordering sales images keeps their stored files.
  await editKeysetPage.moveImageDown(firstSales.url);
  await save.click();
  await expect(editedHeading).toBeVisible();
  const { data: replaced } = await supabaseAdmin
    .from("keysets")
    .select("thumbnail, square_thumbnail, sales_images(id, url, third_party)")
    .eq("id", created.id)
    .order("position", { referencedTable: "sales_images" })
    .single()
    .throwOnError();
  expect(replaced.thumbnail).not.toBe(firstSales.url);
  expect(replaced.square_thumbnail).not.toBe(created.square_thumbnail);
  expect(replaced.sales_images).toEqual([secondSales, firstSales]);
  const replacement = await request.get(replaced.thumbnail);
  const replacementMetadata = await sharp(await replacement.body()).metadata();
  expect([replacementMetadata.width, replacementMetadata.height]).toEqual([480, 270]);
  const unchangedSales = await request.get(firstSales.url);
  expect(await unchangedSales.body()).toEqual(salesImageBytes);

  await page.getByRole("link", { name: "Edit keyset" }).click();
  await page.clock.install();
  const colourwayInput = page.getByRole("textbox", { name: "Colourway" });
  await colourwayInput.fill(`Unsaved ${suffix}`);
  await supabaseAdmin
    .from("keysets")
    .update({ notes: "Another editor’s changes" })
    .eq("id", created.id)
    .throwOnError();
  await save.click();
  const conflict = page.getByRole("alert").filter({ hasText: "This keyset changed" });
  await expect(conflict).toBeVisible();
  await page.clock.fastForward(6000);
  await expect(conflict).toBeVisible();
  await expect(colourwayInput).toHaveValue(`Unsaved ${suffix}`);
  const { data: current } = await supabaseAdmin
    .from("keysets")
    .select("colorway, notes")
    .eq("id", created.id)
    .single()
    .throwOnError();
  expect(current.colorway).toBe(editedColourway);
  expect(current.notes).toBe("Another editor’s changes");

  await supabaseAdmin
    .from("keysets")
    .update({ id: `renamed-${suffix}` })
    .eq("id", created.id)
    .throwOnError();
  const replacementPath = new URL(replaced.thumbnail).pathname.split("/").at(-1);
  if (!replacementPath) throw new Error("Missing replacement thumbnail path");
  const { error: removeReplacementError } = await bucket.remove([replacementPath]);
  if (removeReplacementError) throw removeReplacementError;
  await save.click();
  const missingConflict = page
    .getByRole("alert")
    .filter({ hasText: "This keyset no longer exists" });
  await expect(missingConflict).toBeVisible();
  await expect(conflict).toBeHidden();
  await page.clock.fastForward(6000);
  await expect(missingConflict).toBeVisible();
  await expect(colourwayInput).toHaveValue(`Unsaved ${suffix}`);
});

test("returns to a detail page that uses the saved seed colour throughout", async ({
  page,
  editKeysetPage,
  keysetDetailPages,
  localDatabase,
  testUser,
  testStack,
  supabaseAdmin,
}) => {
  const suffix = crypto.randomUUID();
  const profile = `Seed colour ${suffix}`;
  const keysetId = `seed-colour-${suffix}`;
  testStack.defer(async () => {
    await supabaseAdmin.from("profiles").delete().eq("name", profile).throwOnError();
  });
  const bucket = supabaseAdmin.storage.from(keysetImageBucket);
  const path = `${crypto.randomUUID()}.png`;
  const image = await sharp("test/common/fixtures/kat-lich.png").resize(480, 270).png().toBuffer();
  testStack.defer(async () => {
    const { error } = await bucket.remove([path]);
    if (error) throw error;
  });
  const { error: uploadError } = await bucket.upload(path, image, { contentType: "image/png" });
  if (uploadError) throw uploadError;
  testStack.defer(async () => {
    await supabaseAdmin.from("keysets").delete().eq("id", keysetId).throwOnError();
  });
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
  await localDatabase.sql`INSERT INTO private.user_roles (user_id, role) VALUES (${testUser.id}, 'editor')`;
  testStack.defer(async () => {
    await localDatabase.sql`DELETE FROM private.user_roles WHERE user_id = ${testUser.id} AND role = 'editor'`;
  });

  const detail = keysetDetailPages.getKeyset({
    id: keysetId,
    profile,
    colorway: suffix,
    revision: null,
  });
  await detail.goto();
  await expect(detail.heading).toBeVisible();
  const original = await detail.paletteColours();
  expect(original.content).toBe(original.shell);

  await detail.editKeyset.click();
  await expect(page).toHaveTitle(editKeysetPage.title);
  const candidate = editKeysetPage.seedColours.first();
  const seedColour = await candidate.getAttribute("aria-label");
  expect(seedColour).toMatch(/^#[0-9a-f]{6}$/);
  await candidate.click();
  await editKeysetPage.save.click();
  await expect(page).toHaveTitle(detail.title);

  await expect
    .poll(async () => {
      const { data } = await supabaseAdmin
        .from("keysets")
        .select("seed_color")
        .eq("id", keysetId)
        .single()
        .throwOnError();
      return data.seed_color;
    })
    .toBe(seedColour);
  await expect.poll(async () => (await detail.paletteColours()).content).not.toBe(original.content);
  const { content } = await detail.paletteColours();
  await expect.poll(async () => (await detail.paletteColours()).shell).toBe(content);
});

test("keeps root images on edit and returns to the detail page that opened the editor", async ({
  page,
  editKeysetPage,
  explorePage,
  keysetDetailPages,
  localDatabase,
  testUser,
  testStack,
  supabaseAdmin,
}) => {
  const suffix = crypto.randomUUID();
  const profile = `Root images ${suffix}`;
  // Registered first, so it runs after the keyset that uses it is deleted.
  testStack.defer(async () => {
    await supabaseAdmin.from("profiles").delete().eq("name", profile).throwOnError();
  });
  const keysetId = `root-images-${suffix}`;
  const editedColourway = `Edited ${suffix}`;
  const bucket = supabaseAdmin.storage.from(keysetImageBucket);
  const image = await sharp("test/common/fixtures/kat-lich.png").resize(480, 270).png().toBuffer();
  const paths = [crypto.randomUUID(), crypto.randomUUID(), crypto.randomUUID()].map(
    (id) => `${id}.png`,
  );
  testStack.defer(async () => {
    const { error } = await bucket.remove(paths);
    if (error) throw error;
  });
  for (const path of paths) {
    const { error } = await bucket.upload(path, image, { contentType: "image/png" });
    if (error) throw error;
  }
  const [thumbnail, supplementalImage, salesGraph] = paths.map(
    (path) => bucket.getPublicUrl(path).data.publicUrl,
  );
  if (!thumbnail || !supplementalImage || !salesGraph) throw new Error("Missing image URLs");

  testStack.defer(async () => {
    const { data: keysets } = await supabaseAdmin
      .from("keysets")
      .delete()
      .eq("id", keysetId)
      .select("thumbnail, square_thumbnail, sales_images(url), supplemental_images")
      .throwOnError();
    // Remove any copies a failed run made, beside the root images.
    const copies = keysets
      .flatMap((keyset) => [
        keyset.thumbnail,
        keyset.square_thumbnail,
        ...keyset.sales_images.map(({ url }) => url),
        ...keyset.supplemental_images,
      ])
      .map(storedPath)
      .filter((path): path is string => path !== undefined && !paths.includes(path));
    if (!copies.length) return;
    const { error } = await bucket.remove(copies);
    if (error) throw error;
  });
  await seedKeysets([
    {
      id: keysetId,
      profile,
      colorway: `Root images ${suffix}`,
      designers: testDesigners,
      ic_date: "2019-10-31",
      details: "https://example.com/details",
      thumbnail,
      // An unreachable square is replaced with a crop of the thumbnail.
      square_thumbnail: "https://images.invalid/square.png",
    },
  ]);
  await supabaseAdmin
    .from("keysets")
    .update({ supplemental_images: [supplementalImage] })
    .eq("id", keysetId)
    .throwOnError();
  await supabaseAdmin
    .from("sales_images")
    .insert({ keyset_id: keysetId, position: 0, url: salesGraph })
    .throwOnError();
  await localDatabase.sql`INSERT INTO private.user_roles (user_id, role) VALUES (${testUser.id}, 'editor')`;
  testStack.defer(async () => {
    await localDatabase.sql`DELETE FROM private.user_roles WHERE user_id = ${testUser.id} AND role = 'editor'`;
  });

  await explorePage.goto();
  const keyset = { id: keysetId, profile, revision: null };
  const originalDetail = keysetDetailPages.getKeyset({
    ...keyset,
    colorway: `Root images ${suffix}`,
  });
  const editedDetail = keysetDetailPages.getKeyset({ ...keyset, colorway: editedColourway });
  await originalDetail.goto();
  await originalDetail.editKeyset.click();
  await expect(page).toHaveTitle(editKeysetPage.title);
  await editKeysetPage.colourway.fill(editedColourway);
  await editKeysetPage.save.click();
  await expect(page).toHaveURL((url) => editedDetail.matchesUrl(url));
  await expect(page).toHaveTitle(editedDetail.title);
  await page.goBack();
  await expect(page).toHaveURL((url) => explorePage.matchesUrl(url));

  await expect
    .poll(async () => {
      const { data } = await supabaseAdmin
        .from("keysets")
        .select(
          "colorway, thumbnail, square_thumbnail, supplemental_images, sales_images(url, third_party)",
        )
        .eq("id", keysetId)
        .single()
        .throwOnError();
      return data;
    })
    .toEqual({
      colorway: editedColourway,
      thumbnail,
      square_thumbnail: expect.stringMatching(/\/square-thumbnails\/[^/]+\.webp$/),
      supplemental_images: [supplementalImage],
      sales_images: [{ url: salesGraph, third_party: false }],
    });

  // So is a stored square that has gone from the bucket.
  const { data: edited } = await supabaseAdmin
    .from("keysets")
    .select("square_thumbnail")
    .eq("id", keysetId)
    .single()
    .throwOnError();
  const missingSquare = storedPath(edited.square_thumbnail);
  if (!missingSquare) throw new Error("Missing square thumbnail path");
  const { error: removeSquareError } = await bucket.remove([missingSquare]);
  if (removeSquareError) throw removeSquareError;
  const resavedDetail = keysetDetailPages.getKeyset({ ...keyset, colorway: `Resaved ${suffix}` });
  await editedDetail.goto();
  await editedDetail.editKeyset.click();
  await editKeysetPage.colourway.fill(`Resaved ${suffix}`);
  await editKeysetPage.save.click();
  await expect(resavedDetail.heading).toBeVisible();
  const { data: resaved } = await supabaseAdmin
    .from("keysets")
    .select("thumbnail, square_thumbnail")
    .eq("id", keysetId)
    .single()
    .throwOnError();
  expect(resaved.thumbnail).toBe(thumbnail);
  expect(resaved.square_thumbnail).not.toBe(edited.square_thumbnail);
  expect(storedPath(resaved.square_thumbnail)).toMatch(/^square-thumbnails\/[^/]+\.webp$/);
});
