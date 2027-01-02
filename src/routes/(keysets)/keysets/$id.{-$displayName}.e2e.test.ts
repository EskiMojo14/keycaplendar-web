import * as crypto from "node:crypto";

import type { Page } from "@playwright/test";

import { SearchPage } from "#/routes/(keysets)/search/index.e2e.model";
import { Snackbar } from "#/shared/components/snackbar/index.e2e.model";
import { AppBar } from "#/shared/components/top-app-bar/index.e2e.model";
import {
  authenticationFixtures,
  createTest,
  databaseFixtures,
  expect,
  seedKeysets,
  supabaseFixtures,
  testDesigners,
} from "#e2e/fixtures";
import { serverFns } from "#e2e/fixtures/server-fns.gen";
import type { AppSupabaseClient } from "#types/supabase";

import { KeysetDetailPages, type KeysetDetailPage } from "./$id.{-$displayName}.e2e.model";

const test = createTest({
  appBar: AppBar,
  snackbar: Snackbar,
  searchPage: SearchPage,
  keysetDetailPages: KeysetDetailPages,
});
const catalogueTest = test.extend(supabaseFixtures);
const authenticatedTest = test.extend(authenticationFixtures).extend(supabaseFixtures);
const editorTest = authenticatedTest.extend(databaseFixtures);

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

    const headingFocuses = await keysetDetailPages.countHeadingFocuses();
    await page.keyboard.press("ArrowRight");
    await expectOpen(page, third!);
    await page.keyboard.press("ArrowLeft");
    await expectOpen(page, second!);
    await page.keyboard.press("ArrowLeft");
    await expectOpen(page, first!);
    expect(await headingFocuses()).toBe(3);

    await page.keyboard.press("Escape");
    await expect(page).toHaveURL((url) => searchPage.matchesUrl(url));
    await expect(searchPage.getResultLink(keysets[0]!)).toBeVisible();
  },
);

catalogueTest(
  "links to the neighbouring results move through them",
  async ({ keysetDetailPages, page, searchPage, supabaseAdmin: admin, testStack }) => {
    const designers = sameDesigners(3);
    const { profile, keysets } = await seedResults({ admin, testStack, designers });
    const [first, second, third] = keysets.map((keyset) => keysetDetailPages.getKeyset(keyset));
    await page.goto(resultsUrl(profile));
    await searchPage.getResultLink(keysets[1]!).click();
    await expectOpen(page, second!);

    await second!.getResultLink("next", keysets[2]!).click();
    await expectOpen(page, third!);
    await third!.getResultLink("previous", keysets[1]!).click();
    await expectOpen(page, second!);
    await second!.getResultLink("previous", keysets[0]!).click();
    await expectOpen(page, first!);

    await page.goBack();
    await expect(page).toHaveURL((url) => searchPage.matchesUrl(url));
  },
);

catalogueTest(
  "links to the neighbouring results change with the rest of the page",
  async ({ keysetDetailPages, page, searchPage, supabaseAdmin: admin, testStack }) => {
    const designers = sameDesigners(3);
    const { profile, keysets } = await seedResults({ admin, testStack, designers });
    const [first, second] = keysets.map((keyset) => keysetDetailPages.getKeyset(keyset));
    await page.goto(resultsUrl(profile));
    await searchPage.getResultLink(keysets[0]!).click();
    await expectOpen(page, first!);

    const requested = Promise.withResolvers<void>();
    const release = Promise.withResolvers<void>();
    await page.route(
      (url) => url.searchParams.get("id") === `eq.${keysets[1]!.id}`,
      async (route) => {
        requested.resolve();
        await release.promise;
        await route.continue();
      },
    );
    await page.keyboard.press("ArrowRight");
    await requested.promise;
    await expect(page).toHaveURL((url) => second!.matchesUrl(url));
    await expect(first!.heading).toBeVisible();
    await expect(first!.getResultLink("next", keysets[1]!)).toBeVisible();

    release.resolve();
    await expectOpen(page, second!);
    await expect(second!.getResultLink("next", keysets[2]!)).toBeVisible();
  },
);

catalogueTest.describe("on a touch screen", () => {
  catalogueTest.use({ hasTouch: true, viewport: { width: 390, height: 844 } });

  catalogueTest(
    "swiping moves through the results without taking over scrolling",
    async ({ keysetDetailPages, page, searchPage, supabaseAdmin: admin, testStack }) => {
      const designers = sameDesigners(3);
      const { profile, keysets } = await seedResults({ admin, testStack, designers });
      await admin
        .from("keysets")
        .update({
          supplemental_images: Array.from(
            { length: 4 },
            (_, index) => `https://example.test/${index}.png`,
          ),
        })
        .eq("id", keysets[0]!.id)
        .throwOnError();
      const [first, second, third] = keysets.map((keyset) => keysetDetailPages.getKeyset(keyset));
      await page.goto(resultsUrl(profile));
      await searchPage.getResultLink(keysets[1]!).click();
      await expectOpen(page, second!);

      await second!.swipe(second!.heading, { x: -150 });
      await expectOpen(page, third!);
      await third!.swipe(third!.heading, { x: 150 });
      await expectOpen(page, second!);
      await second!.swipe(second!.heading, { x: 150 });
      await expectOpen(page, first!);

      // Neither drag moves on, so the last swipe reaches the second set rather than the third.
      await first!.swipe(first!.getOpenImageButton(0), { x: -150 });
      await first!.swipe(first!.heading, { x: -70, y: -200 });
      await first!.swipe(first!.heading, { x: -150 });
      await expectOpen(page, second!);
    },
  );
});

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
    const lastLoaded = keysetDetailPages.getKeyset(keysets[23]!);
    await expectOpen(page, lastLoaded);
    await expect(lastLoaded.getResultLink("next", keysets[24]!)).toBeVisible();
    await page.keyboard.press("ArrowRight");
    await expectOpen(page, keysetDetailPages.getKeyset(keysets[24]!));
    await page.keyboard.press("ArrowRight");
    await expectOpen(page, keysetDetailPages.getKeyset(keysets[25]!));
  },
);

catalogueTest(
  "the lightbox and images carousel keep their arrow keys",
  { tag: "@cross-browser" },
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

    // Safari only focuses a button when it is used from the keyboard.
    await first.getOpenImageButton(0).press("Enter");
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

authenticatedTest(
  "moving past the loaded results after hiding one doesn't skip any",
  async ({ keysetDetailPages, page, searchPage, supabaseAdmin: admin, testStack }) => {
    const designers = sameDesigners(26);
    const { profile, keysets } = await seedResults({ admin, testStack, designers });
    await page.goto(resultsUrl(profile));
    await expect(page.getByRole("article")).toHaveCount(24);
    // Clicking would scroll to the card, which loads the next page.
    await searchPage.getResultLink(keysets[22]!).evaluate((link: HTMLElement) => link.click());
    const hidden = keysetDetailPages.getKeyset(keysets[22]!);
    await expectOpen(page, hidden);

    const refreshed = page.waitForResponse("**/rest/v1/rpc/keyset_results?*");
    await hidden.hiddenToggle.click();
    await (await refreshed).finished();
    let current = hidden;
    for (const keyset of keysets.slice(23)) {
      // The last loaded result has no next one until more have loaded.
      await expect(current.getResultLink("next", keyset)).toBeVisible();
      await page.keyboard.press("ArrowRight");
      current = keysetDetailPages.getKeyset(keyset);
      await expectOpen(page, current);
    }

    await page.goBack();
    await expect(searchPage.getResultLink(keysets[21]!)).toBeVisible();
    await expect(searchPage.getResultLink(keysets[22]!)).toHaveCount(0);
  },
);

catalogueTest(
  "each keyset's images start from the first",
  async ({ keysetDetailPages, page, searchPage, supabaseAdmin: admin, testStack }) => {
    const designers = sameDesigners(2);
    const { profile, keysets } = await seedResults({ admin, testStack, designers });
    await admin
      .from("keysets")
      .update({
        supplemental_images: Array.from(
          { length: 8 },
          (_, index) => `https://example.test/${index}.png`,
        ),
      })
      .eq("profile", profile)
      .throwOnError();
    // Sales images have a carousel of their own before this one.
    await admin
      .from("sales_images")
      .insert(
        keysets.map(({ id }) => ({
          keyset_id: id,
          position: 0,
          url: "https://example.test/sales.png",
        })),
      )
      .throwOnError();
    const [first, second] = keysets.map((keyset) => keysetDetailPages.getKeyset(keyset));
    await page.goto(resultsUrl(profile));
    await searchPage.getResultLink(keysets[0]!).click();
    await expectOpen(page, first!);
    await first!.getOpenImageButton(7).focus();
    await expect(first!.getImagePosition(7, 8)).toBeVisible();

    await first!.heading.focus();
    await page.keyboard.press("ArrowRight");
    await expectOpen(page, second!);
    await expect(second!.getImagePosition(0, 8)).toBeVisible();
  },
);

catalogueTest(
  "arrow keys scroll wide notes instead of moving on",
  async ({ keysetDetailPages, page, searchPage, supabaseAdmin: admin, testStack }) => {
    const designers = sameDesigners(3);
    const { profile, keysets } = await seedResults({ admin, testStack, designers });
    await admin
      .from("keysets")
      .update({ notes: `\`\`\`\n${"wide ".repeat(200)}\n\`\`\`` })
      .eq("id", keysets[0]!.id)
      .throwOnError();
    const first = keysetDetailPages.getKeyset(keysets[0]!);
    await page.goto(resultsUrl(profile));
    await searchPage.getResultLink(keysets[0]!).click();
    await expectOpen(page, first);

    await expect(first.notesCode).toHaveAttribute("tabindex", "0");
    await first.notesCode.focus();
    await page.keyboard.press("ArrowRight");
    // That press didn't move on, so the next one reaches the second set rather than the third.
    await first.heading.focus();
    await page.keyboard.press("ArrowRight");
    await expectOpen(page, keysetDetailPages.getKeyset(keysets[1]!));
  },
);

authenticatedTest(
  "a keyset that's no longer in the results doesn't load the rest of them",
  async ({ keysetDetailPages, page, searchPage, supabaseAdmin: admin, testStack }) => {
    const designers = sameDesigners(26);
    const { profile, keysets } = await seedResults({ admin, testStack, designers });
    const hidden = keysetDetailPages.getKeyset(keysets[0]!);
    await page.goto(resultsUrl(profile));
    await searchPage.getResultLink(keysets[0]!).click();
    await expectOpen(page, hidden);
    const refreshed = page.waitForResponse("**/rest/v1/rpc/keyset_results?*");
    await hidden.hiddenToggle.click();
    await (await refreshed).finished();
    await page.goBack();
    await expect(searchPage.getResultLink(keysets[1]!)).toBeVisible();
    await expect(page.getByRole("article")).toHaveCount(24);

    let requests = 0;
    page.on("request", (request) => {
      if (request.url().includes("/rpc/keyset_results")) requests++;
    });
    await page.goForward();
    // More results are requested as the details render, before the heading takes focus.
    await expectOpen(page, hidden);
    expect(requests).toBe(0);
  },
);

authenticatedTest(
  "signing out in another tab stops moving through the account's results",
  async ({ appBar, keysetDetailPages, page, searchPage, supabaseAdmin: admin, testStack }) => {
    const designers = sameDesigners(2);
    const { profile, keysets } = await seedResults({ admin, testStack, designers });
    const first = keysetDetailPages.getKeyset(keysets[0]!);
    await page.goto(resultsUrl(profile));
    await searchPage.getResultLink(keysets[0]!).click();
    await expectOpen(page, first);
    await expect(first.getResultLink("next", keysets[1]!)).toBeVisible();

    const otherPage = await page.context().newPage();
    await otherPage.goto("/");
    const otherAppBar = new AppBar(otherPage);
    await otherAppBar.accountButton.click();
    await otherAppBar.signOut.click();
    await expect(appBar.signIn).toBeAttached();
    await expect(first.heading).toBeVisible();
    await expect(first.getResultLink("next", keysets[1]!)).toHaveCount(0);
  },
);

editorTest(
  "an editor can delete a keyset from its details, and undo it",
  async ({
    keysetDetailPages,
    localDatabase,
    page,
    searchPage,
    snackbar,
    supabaseAdmin: admin,
    testStack,
    testUser,
  }) => {
    await localDatabase.sql`INSERT INTO private.user_roles (user_id, role) VALUES (${testUser.id}, 'editor')`;
    const { profile, keysets } = await seedResults({
      admin,
      testStack,
      designers: sameDesigners(2),
    });
    const [deleted, kept] = keysets;
    await admin
      .from("user_keysets")
      .insert({ user_id: testUser.id, keyset_id: deleted!.id, category: "favorites" })
      .throwOnError();
    const detail = keysetDetailPages.getKeyset(deleted!);
    await page.goto(resultsUrl(profile));
    await searchPage.getResultLink(deleted!).click();
    await expectOpen(page, detail);

    await detail.delete();
    await expect(snackbar.getMessage(detail.deletedMessage)).toBeVisible();
    await expect(page).toHaveURL((url) => searchPage.matchesUrl(url));
    await expect(searchPage.getResultLink(kept!)).toBeVisible();
    await expect(searchPage.getResultLink(deleted!)).toHaveCount(0);
    const { data: remaining } = await admin
      .from("keysets")
      .select("id")
      .eq("profile", profile)
      // The secret key also reads deleted keysets.
      .is("deleted_at", null)
      .throwOnError();
    expect(remaining).toEqual([{ id: kept!.id }]);

    await snackbar.getAction(detail.undoDeletion).click();
    await expect(snackbar.getMessage(detail.restoredMessage)).toBeVisible();
    await searchPage.getResultLink(deleted!).click();
    await expectOpen(page, detail);
    await expect(detail.favouriteToggle).toHaveAttribute("aria-pressed", "true");
  },
);

editorTest(
  "deleting and undoing recover when the keyset has already changed",
  async ({
    keysetDetailPages,
    localDatabase,
    page,
    searchPage,
    snackbar,
    supabaseAdmin: admin,
    testStack,
    testUser,
  }) => {
    await localDatabase.sql`INSERT INTO private.user_roles (user_id, role) VALUES (${testUser.id}, 'editor')`;
    const { profile, keysets } = await seedResults({
      admin,
      testStack,
      designers: sameDesigners(1),
    });
    const keyset = keysets[0]!;
    const detail = keysetDetailPages.getKeyset(keyset);
    const setDeletedAt = (deletedAt: Date | null) =>
      admin
        .from("keysets")
        .update({ deleted_at: deletedAt?.toISOString() ?? null })
        .eq("id", keyset.id)
        .throwOnError();
    const open = async () => {
      await searchPage.getResultLink(keyset).click();
      await expectOpen(page, detail);
    };
    await page.goto(resultsUrl(profile));

    await open();
    await setDeletedAt(new Date());
    await detail.delete();
    await expect(snackbar.getMessage(detail.alreadyDeletedMessage)).toBeVisible();
    await expect(page).toHaveURL((url) => searchPage.matchesUrl(url));
    await expect(searchPage.getResultLink(keyset)).toHaveCount(0);

    // Someone else restores it before this editor does.
    await setDeletedAt(null);
    await snackbar.getAction(detail.undoDeletion).click();
    await expect(snackbar.getMessage(detail.restoredMessage)).toBeVisible();

    await open();
    await detail.delete();
    await expect(snackbar.getMessage(detail.deletedMessage)).toBeVisible();
    await setDeletedAt(new Date(Date.now() - 25 * 60 * 60 * 1000));
    await snackbar.getAction(detail.undoDeletion).click();
    await expect(snackbar.getMessage(detail.restoreExpiredMessage)).toBeVisible();
    await expect(searchPage.getResultLink(keyset)).toHaveCount(0);
  },
);
