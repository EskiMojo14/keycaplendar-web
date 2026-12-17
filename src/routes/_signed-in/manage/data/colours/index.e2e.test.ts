import * as crypto from "node:crypto";

import { http, HttpResponse } from "msw";

import {
  adminFixtures,
  authenticationFixtures,
  databaseFixtures,
  expect,
  seedKeysets,
  test as base,
} from "#e2e/fixtures";

const test = base.extend(authenticationFixtures).extend(databaseFixtures).extend(adminFixtures);

test("manages colour systems and colours while preserving keyset links until deletion", async ({
  page,
  localDatabase,
}) => {
  const suffix = crypto.randomUUID();
  const system = `System ${suffix}`;
  const renamedSystem = `Renamed ${suffix}`;
  const code = `Blue ${suffix}`;
  const renamedCode = `Cyan ${suffix}`;
  const profile = `Profile ${suffix}`;
  const designer = `Designer ${suffix}`;
  const keysetId = `colour-${suffix}`;
  await using cleanup = new AsyncDisposableStack();
  cleanup.defer(async () => {
    await localDatabase.sql`DELETE FROM public.keysets WHERE id = ${keysetId}`;
    await localDatabase.sql`DELETE FROM public.color_systems WHERE name IN (${system}, ${renamedSystem})`;
    await localDatabase.sql`DELETE FROM public.designers WHERE username = ${designer}`;
    await localDatabase.sql`DELETE FROM public.profiles WHERE name = ${profile}`;
  });
  await localDatabase.sql`INSERT INTO public.profiles (name) VALUES (${profile})`;
  await localDatabase.sql`INSERT INTO public.designers (username) VALUES (${designer})`;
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

  await page.goto("/manage");
  await page.getByRole("link", { name: "Data", exact: true }).click();
  await page.getByRole("link", { name: "Colours", exact: true }).click();
  await expect(page.getByRole("button", { name: "Edit colour system Generic" })).toBeDisabled();
  await expect(page.getByRole("button", { name: "Delete colour system Generic" })).toBeDisabled();
  const search = page.getByRole("searchbox", { name: "Search colours" });
  await search.fill(suffix);
  await page.getByRole("button", { name: "Create colour or system" }).click();
  await page.getByRole("menuitem", { name: "Colour system" }).click();
  const createSystem = page.getByRole("alertdialog", { name: "Create colour system" });
  await expect(createSystem.getByRole("switch")).toHaveCount(0);
  await createSystem.getByRole("textbox", { name: "Name" }).fill(`  ${system}  `);
  await createSystem.getByRole("button", { name: "Create", exact: true }).click();
  await expect(page.getByRole("button", { name: `Edit colour system ${system}` })).toBeVisible();

  await page.getByRole("button", { name: "Create colour or system" }).click();
  await page.getByRole("menuitem", { name: "Colour", exact: true }).click();
  const createColour = page.getByRole("alertdialog", { name: "Create colour" });
  await createColour.getByRole("combobox", { name: "Colour system" }).click();
  await createColour.getByRole("option", { name: system }).click();
  await createColour.getByRole("textbox", { name: "Colour code" }).fill(code);
  await createColour.getByRole("textbox", { name: "Hex colour" }).fill("ggg");
  await createColour.getByRole("button", { name: "Create", exact: true }).click();
  await expect(
    createColour.getByText("Enter a three- or six-digit hex colour, such as abc or ff0000"),
  ).toBeVisible();
  await createColour.getByLabel("Choose colour").fill("#123456");
  await expect(createColour.getByRole("textbox", { name: "Hex colour" })).toHaveValue("#123456");
  await createColour.getByRole("textbox", { name: "Hex colour" }).fill("ABCDEF");
  await expect(createColour.getByRole("textbox", { name: "Hex colour" })).toHaveValue("ABCDEF");
  await createColour.getByRole("button", { name: "Create", exact: true }).click();
  await expect(page.getByRole("button", { name: `Edit ${system} ${code}` })).toBeVisible();
  await expect(page.getByRole("tab", { name: system, exact: true })).toBeVisible();
  await localDatabase.sql`INSERT INTO public.keyset_colors (keyset_id, system_name, color_code)
    VALUES (${keysetId}, ${system}, ${code})`;

  await page.getByRole("button", { name: `Edit colour system ${system}` }).click();
  const editSystem = page.getByRole("alertdialog", { name: "Edit colour system" });
  await editSystem.getByRole("textbox", { name: "Name" }).fill(renamedSystem);
  await editSystem.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("button", { name: `Edit ${renamedSystem} ${code}` })).toBeVisible();
  await page.getByRole("button", { name: `Edit ${renamedSystem} ${code}` }).click();
  const editColour = page.getByRole("alertdialog", { name: "Edit colour" });
  await expect(editColour.getByRole("textbox", { name: "Hex colour" })).toHaveValue("#abcdef");
  await editColour.getByRole("textbox", { name: "Colour code" }).fill(renamedCode);
  await editColour.getByRole("textbox", { name: "Hex colour" }).clear();
  await editColour.getByRole("button", { name: "Save" }).click();
  await expect(
    page.getByRole("button", { name: `Delete ${renamedSystem} ${renamedCode}` }),
  ).toBeVisible();
  const linked = await localDatabase.sql<{ system_name: string; color_code: string }>`
    SELECT system_name, color_code FROM public.keyset_colors WHERE keyset_id = ${keysetId}
  `;
  expect(linked.rows).toEqual([{ system_name: renamedSystem, color_code: renamedCode }]);

  await page.getByRole("button", { name: `Delete ${renamedSystem} ${renamedCode}` }).click();
  const confirm = page.getByRole("alertdialog", { name: `Delete ${renamedSystem} ${renamedCode}` });
  await expect(confirm.getByText(/associations with keysets will be removed/)).toBeVisible();
  await confirm.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(
    page.getByRole("button", { name: `Delete ${renamedSystem} ${renamedCode}` }),
  ).toHaveCount(0);
  const links =
    await localDatabase.sql`SELECT 1 FROM public.keyset_colors WHERE keyset_id = ${keysetId}`;
  const keysets = await localDatabase.sql`SELECT 1 FROM public.keysets WHERE id = ${keysetId}`;
  expect(links.rowCount).toBe(0);
  expect(keysets.rowCount).toBe(1);

  await page.getByRole("button", { name: `Delete colour system ${renamedSystem}` }).click();
  const confirmSystem = page.getByRole("alertdialog", {
    name: `Delete colour system ${renamedSystem}`,
  });

  await expect(confirmSystem.getByText(/All its colours/)).toBeVisible();
  await confirmSystem.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(
    page.getByRole("button", { name: `Edit colour system ${renamedSystem}` }),
  ).toHaveCount(0);
});

test("opens both creation dialogs from the phone FAB menu", async ({ page, network }) => {
  network.use(
    http.get("*/rest/v1/color_systems", () =>
      HttpResponse.json([
        { name: "Generic", is_generic: true, created_at: "2026-01-01T00:00:00Z" },
      ]),
    ),
    http.get("*/rest/v1/colors", () => HttpResponse.json([])),
  );
  await page.setViewportSize({ width: 375, height: 667 });
  await page.goto("/manage");
  await page.getByRole("link", { name: "Data", exact: true }).click();
  await page.getByRole("link", { name: "Colours", exact: true }).click();
  const trigger = page.getByRole("button", { name: "Create colour or system" });
  await trigger.focus();
  await page.keyboard.press("Enter");
  await page.getByRole("menuitem", { name: "Colour system" }).click();
  const systemDialog = page.getByRole("alertdialog", { name: "Create colour system" });
  await expect(systemDialog).toBeVisible();
  await systemDialog.getByRole("button", { name: "Cancel" }).click();
  await trigger.click();
  await page.getByRole("menuitem", { name: "Colour", exact: true }).click();
  await expect(page.getByRole("alertdialog", { name: "Create colour" })).toBeVisible();
});

test("closes edit dialogs when leaving the colours page", async ({ page, network }) => {
  const created_at = "2026-01-01T00:00:00Z";
  network.use(
    http.get("*/rest/v1/color_systems", () =>
      HttpResponse.json([{ name: "Example", is_generic: false, created_at }]),
    ),
    http.get("*/rest/v1/colors", () =>
      HttpResponse.json([{ system_name: "Example", code: "Blue", hex: "#123456", created_at }]),
    ),
  );
  await page.goto("/manage");
  await page.getByRole("link", { name: "Data", exact: true }).click();
  await page.getByRole("link", { name: "Colours", exact: true }).click();

  await page.getByRole("button", { name: "Edit colour system Example" }).click();
  await expect(page.getByRole("textbox", { name: "Name" })).toHaveValue("Example");
  await page.goBack();
  // Wait for the colours page to be left before returning to it.
  await expect(page.getByRole("alertdialog")).toHaveCount(0);
  await page.goForward();
  await expect(page.getByRole("alertdialog")).toHaveCount(0);

  await page.getByRole("button", { name: "Edit Example Blue" }).click();
  await expect(page.getByRole("textbox", { name: "Colour code" })).toHaveValue("Blue");
  await page.goBack();
  // Wait for the colours page to be left before returning to it.
  await expect(page.getByRole("alertdialog")).toHaveCount(0);
  await page.goForward();
  await expect(page.getByRole("alertdialog")).toHaveCount(0);
});

test("paginates colour system tabs independently and filters their contents", async ({
  page,
  network,
}) => {
  const created_at = "2026-01-01T00:00:00Z";
  const systems = ["First", "Second"].map((name) => ({ name, is_generic: false, created_at }));
  const colours = [
    ...Array.from({ length: 49 }, (_, index) => ({
      system_name: "First",
      code: `Colour ${String(index).padStart(2, "0")}`,
      hex: null,
      created_at,
    })),
    ...Array.from({ length: 49 }, (_, index) => ({
      system_name: "Second",
      code: `Second colour ${String(index).padStart(2, "0")}`,
      hex: "#123456",
      created_at,
    })),
  ];
  network.use(
    http.get("*/rest/v1/color_systems", () => HttpResponse.json(systems)),
    http.get("*/rest/v1/colors", () => HttpResponse.json(colours)),
  );
  await page.addInitScript(() => {
    Object.defineProperty(window, "IntersectionObserver", { value: undefined });
  });
  await page.goto("/manage");
  await page.getByRole("link", { name: "Data", exact: true }).click();
  await page.getByRole("link", { name: "Colours", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Colour systems", level: 2 })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Colours", level: 2 })).toBeVisible();
  const firstGroup = page.getByRole("tabpanel", { name: "First", exact: true });
  await expect(firstGroup).toBeVisible();
  await expect(firstGroup.getByText("Colour 48", { exact: true })).toHaveCount(0);
  await firstGroup.getByRole("button", { name: "Load more results" }).click();
  await expect(firstGroup.getByText("Colour 48", { exact: true })).toBeVisible();

  await page.getByRole("tab", { name: "Second", exact: true }).click();
  const secondGroup = page.getByRole("tabpanel", { name: "Second", exact: true });
  await expect(secondGroup.getByText("Second colour 00", { exact: true })).toBeVisible();
  await expect(secondGroup.getByText("Second colour 48", { exact: true })).toHaveCount(0);
  await secondGroup.getByRole("button", { name: "Load more results" }).click();
  await expect(secondGroup.getByText("Second colour 48", { exact: true })).toBeVisible();

  await page.getByRole("tab", { name: "First", exact: true }).click();
  await expect(firstGroup.getByText("Colour 48", { exact: true })).toBeVisible();
  await page.getByRole("searchbox", { name: "Search colours" }).fill("Second colour 48");
  await expect(page.getByRole("tab", { name: "First", exact: true })).toHaveCount(0);
  await expect(secondGroup.getByText("Second colour 48", { exact: true })).toBeVisible();
});
