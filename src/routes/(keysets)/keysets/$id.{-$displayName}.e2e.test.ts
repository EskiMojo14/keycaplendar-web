import * as crypto from "node:crypto";

import type { Page } from "@playwright/test";

import { SearchPage } from "#/routes/(keysets)/search/index.e2e.model";
import {
  authenticationFixtures,
  createTest,
  expect,
  seedKeysets,
  supabaseFixtures,
  testDesigners,
} from "#e2e/fixtures";
import { serverFns } from "#e2e/fixtures/server-fns.gen";
import type { AppSupabaseClient } from "#types/supabase";

import { KeysetDetailPages, type KeysetDetailPage } from "./$id.{-$displayName}.e2e.model";

const test = createTest({
  searchPage: SearchPage,
  keysetDetailPages: KeysetDetailPages,
});
const catalogueTest = test.extend(supabaseFixtures);
const authenticatedTest = test.extend(authenticationFixtures).extend(supabaseFixtures);

interface SeedResultsOptions {
  admin: AppSupabaseClient;
  testStack: AsyncDisposableStack;
  /** The designers of each keyset, in name order. */
  designers: ReadonlyArray<ReadonlyArray<string>>;
}

function sameDesigners(count: number) {
  return Array.from({ length: count }, (): ReadonlyArray<string> => [...testDesigners]);
}

/** Seeds keysets under a profile of their own, named in order. */
async function seedResults({ admin, testStack, designers }: SeedResultsOptions) {
  const profile = `Results ${crypto.randomUUID()}`;
  const keysets = designers.map((names, index) => ({
    id: `results-${crypto.randomUUID()}`,
    profile,
    colorway: `Set ${String(index).padStart(2, "0")}`,
    designers: names,
    revision: null,
    non_default_material: null,
  }));
  testStack.defer(async () => {
    await admin.from("profiles").delete().eq("name", profile).throwOnError();
  });
  testStack.defer(async () => {
    await admin.from("keysets").delete().eq("profile", profile).throwOnError();
  });
  await seedKeysets(
    keysets.map(({ id, colorway, designers: names }) => ({
      id,
      profile,
      colorway,
      designers: names,
      ic_date: "2026-01-01",
      thumbnail: "",
      details: "",
    })),
  );
  return { profile, keysets };
}

function resultsUrl(profile: string, groupBy = "none") {
  return `/search?query=${encodeURIComponent(profile)}&sortBy=name&sortDir=asc&groupBy=${groupBy}`;
}

async function expectOpen(page: Page, detail: KeysetDetailPage) {
  await expect(page).toHaveURL((url) => detail.matchesUrl(url));
  await expect(detail.heading).toBeFocused();
}

catalogueTest(
  "arrow keys move through the results, and Escape returns to them in one step",
  async ({ keysetDetailPages, page, searchPage, supabaseAdmin: admin, testStack }) => {
    const designers = sameDesigners(3);
    const { profile, keysets } = await seedResults({ admin, testStack, designers });
    const [first, second, third] = keysets.map((keyset) => keysetDetailPages.getKeyset(keyset));
    await page.goto(resultsUrl(profile));
    await searchPage.getResultLink(keysets[1]!).click();
    await expectOpen(page, second!);

    await page.keyboard.press("ArrowRight");
    await expectOpen(page, third!);
    await page.keyboard.press("ArrowLeft");
    await expectOpen(page, second!);
    await page.keyboard.press("ArrowLeft");
    await expectOpen(page, first!);

    await page.keyboard.press("Escape");
    await expect(page).toHaveURL((url) => searchPage.matchesUrl(url));
    await expect(searchPage.getResultLink(keysets[0]!)).toBeVisible();
  },
);

catalogueTest(
  "arrow keys follow each appearance of a keyset in grouped results",
  async ({ keysetDetailPages, page, searchPage, supabaseAdmin: admin, testStack }) => {
    const suffix = crypto.randomUUID();
    const alpha = `alpha-${suffix}`;
    const beta = `beta-${suffix}`;
    testStack.defer(async () => {
      await admin.from("designers").delete().in("username", [alpha, beta]).throwOnError();
    });
    // Alpha has sets 0 and 1, then Beta has sets 0, 1 and 2.
    const { profile, keysets } = await seedResults({
      admin,
      testStack,
      designers: [[alpha, beta], [alpha, beta], [beta]],
    });
    const [shared, alsoShared, last] = keysets.map((keyset) => keysetDetailPages.getKeyset(keyset));
    await page.goto(resultsUrl(profile, "designer"));
    const links = searchPage.getResultLink(keysets[1]!);
    await expect(links).toHaveCount(2);

    // From Alpha's last set, the next is Beta's first.
    await links.first().click();
    await expectOpen(page, alsoShared!);
    await page.keyboard.press("ArrowRight");
    await expectOpen(page, shared!);
    await page.keyboard.press("ArrowRight");
    await expectOpen(page, alsoShared!);
    await page.keyboard.press("ArrowRight");
    await expectOpen(page, last!);
  },
);

catalogueTest(
  "moving past the loaded results loads the next page",
  async ({ keysetDetailPages, page, searchPage, supabaseAdmin: admin, testStack }) => {
    const designers = sameDesigners(26);
    const { profile, keysets } = await seedResults({ admin, testStack, designers });
    await page.goto(resultsUrl(profile));
    await expect(page.getByRole("article")).toHaveCount(24);
    // Clicking would scroll to the card, which loads the next page.
    await searchPage.getResultLink(keysets[23]!).evaluate((link: HTMLElement) => link.click());
    await expectOpen(page, keysetDetailPages.getKeyset(keysets[23]!));
    await page.keyboard.press("ArrowRight");
    await expectOpen(page, keysetDetailPages.getKeyset(keysets[24]!));
    await page.keyboard.press("ArrowRight");
    await expectOpen(page, keysetDetailPages.getKeyset(keysets[25]!));
  },
);

catalogueTest(
  "the lightbox and images carousel keep their arrow keys",
  async ({ keysetDetailPages, page, searchPage, supabaseAdmin: admin, testStack }) => {
    const designers = sameDesigners(3);
    const { profile, keysets } = await seedResults({ admin, testStack, designers });
    await admin
      .from("keysets")
      .update({
        supplemental_images: ["https://example.test/1.png", "https://example.test/2.png"],
      })
      .eq("id", keysets[0]!.id)
      .throwOnError();
    const first = keysetDetailPages.getKeyset(keysets[0]!);
    await page.goto(resultsUrl(profile));
    await searchPage.getResultLink(keysets[0]!).click();
    await expectOpen(page, first);

    await first.getOpenImageButton(0).click();
    await expect(first.getLightbox(0)).toBeVisible();
    await page.keyboard.press("ArrowRight");
    await expect(first.getLightbox(1)).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(first.getOpenImageButton(0)).toBeFocused();
    await page.keyboard.press("ArrowRight");

    // Neither press moved on, so the next one reaches the second set rather than a later one.
    await first.heading.focus();
    await page.keyboard.press("ArrowRight");
    await expectOpen(page, keysetDetailPages.getKeyset(keysets[1]!));
  },
);

authenticatedTest(
  "arrow keys keep their place after hiding the open keyset",
  async ({ keysetDetailPages, page, searchPage, supabaseAdmin: admin, testStack }) => {
    const designers = sameDesigners(3);
    const { profile, keysets } = await seedResults({ admin, testStack, designers });
    const [first, second, third] = keysets.map((keyset) => keysetDetailPages.getKeyset(keyset));
    await page.goto(resultsUrl(profile));
    await searchPage.getResultLink(keysets[1]!).click();
    await expectOpen(page, second!);
    const { url: saveUrl } = serverFns["src/shared/lib/keysets/saved.ts"].addUserKeyset;
    const saved = page.waitForResponse(saveUrl.replace("*", "**"));
    await second!.hiddenToggle.click();
    await (await saved).finished();

    await page.keyboard.press("ArrowRight");
    await expectOpen(page, third!);
    await page.keyboard.press("ArrowLeft");
    await expectOpen(page, first!);
  },
);
