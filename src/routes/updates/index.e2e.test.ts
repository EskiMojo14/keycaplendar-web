import { NotFoundPage } from "#/routes/__root.e2e.model";
import { AppBar } from "#/shared/components/top-app-bar/index.e2e.model";
import { seenUpdatesCookieName } from "#/shared/constants/updates";
import { createTest, expect, seedOwnKeyset, supabaseFixtures } from "#e2e/fixtures";
import { mockServerFn } from "#e2e/fixtures/msw";
import { serverFns } from "#e2e/fixtures/server-fns.gen";

import { UpdatePage } from "./$slug.e2e.model";
import * as copy from "./-copy";
import type { Update } from "./-query";
import { UpdatesPage } from "./index.e2e.model";

const test = createTest({
  appBar: AppBar,
  notFoundPage: NotFoundPage,
  updatePage: UpdatePage,
  updatesPage: UpdatesPage,
});
const catalogueTest = test.extend(supabaseFixtures);

test("a post opens from the app bar's Updates link, and on its own", async ({
  appBar,
  page,
  updatePage,
  updatesPage,
}) => {
  await page.goto("/");
  await appBar.updates.click();
  await expect(page).toHaveURL((url) => updatesPage.matchesUrl(url));
  // The URL changes before the page does, while Explore's cards are still showing.
  await expect(appBar.title).toHaveText(copy.title);

  const post = updatesPage.posts.first();
  const title = await post.innerText();
  await post.click();
  await expect(updatePage.heading).toHaveText(title);
  await expect(updatePage.paragraphs.first()).toBeVisible();

  await page.reload();
  await expect(updatePage.heading).toHaveText(title);
  await expect(updatePage.paragraphs.first()).toBeVisible();

  await updatePage.back.click();
  await expect(page).toHaveURL((url) => updatesPage.matchesUrl(url));
});

test("a post missing from an outdated tab's bundles loads as a new document", async ({
  appBar,
  network,
  notFoundPage,
  page,
  updatesPage,
}) => {
  const post: Update = {
    slug: "deployed-later",
    title: "Deployed later",
    summary: "Published after this tab opened.",
    date: "2026-12-25",
    author: { avatar: "/eskimojo.jpeg", username: "eskimojo" },
    image: { icon: "sort", shape: "Puffy", colour: "tertiary" },
  };
  const posts: Array<Update> = [post];
  const { getUpdateFn, getUpdatesFn } = serverFns["src/routes/updates/-query.ts"];
  network.use(
    mockServerFn(getUpdatesFn, () => posts),
    mockServerFn(getUpdateFn, () => post),
  );
  await page.goto("/");
  await appBar.updates.click();
  await updatesPage.posts.filter({ hasText: post.title }).click();
  // Only the browser's requests are mocked, so the server's own answer shows the document loaded.
  await expect(notFoundPage.heading).toBeVisible();
  await expect(page).toHaveURL(`/updates/${post.slug}`);

  await page.goBack();
  await expect(page).toHaveURL((url) => updatesPage.matchesUrl(url));
});

test("the Updates link has a badge until the visitor sees the latest post", async ({
  appBar,
  page,
  updatesPage,
}) => {
  await page.goto("/");
  await expect(appBar.updates).toHaveAccessibleDescription(copy.unseen(null));

  await appBar.updates.click();
  await expect(page).toHaveURL((url) => updatesPage.matchesUrl(url));
  await expect(page.context()).toHaveCookie(seenUpdatesCookieName);
  await page.goBack();
  await expect(appBar.updates).toHaveAccessibleDescription("");

  await page.reload();
  await expect(appBar.updates).toHaveAccessibleDescription("");
});

test("the badge counts posts since the last one the visitor saw", async ({
  appBar,
  baseURL,
  page,
  updatesPage,
}) => {
  await updatesPage.goto();
  const count = await updatesPage.posts.count();
  await expect(page.context()).toHaveCookie(seenUpdatesCookieName);

  // Older than every post, as if the visitor last came before any of them.
  await page
    .context()
    .addCookies([{ name: seenUpdatesCookieName, value: "2000-01-01", url: baseURL! }]);
  await page.goto("/");
  await expect(appBar.updates).toHaveAccessibleDescription(copy.unseen(count));
});

test("opening the latest post directly clears the Updates badge", async ({
  appBar,
  page,
  updatePage,
  updatesPage,
}) => {
  await updatesPage.goto();
  const latest = await updatesPage.posts.first().getAttribute("href");
  await expect(page.context()).toHaveCookie(seenUpdatesCookieName);
  await page.context().clearCookies();

  await page.goto(latest!);
  await expect(updatePage.heading).toBeVisible();
  await expect(page.context()).toHaveCookie(seenUpdatesCookieName);
  await page.goto("/");
  await expect(appBar.updates).toHaveAccessibleDescription("");
});

test("an unknown post is not found", async ({ notFoundPage, page }) => {
  const response = await page.goto("/updates/not-a-post");
  expect(response?.status()).toBe(404);
  await expect(notFoundPage.heading).toBeVisible();
});

catalogueTest(
  "keyset details leave out the Updates link",
  async ({ appBar, page, supabaseAdmin, testStack }) => {
    const keyset = await seedOwnKeyset({ admin: supabaseAdmin, testStack });
    await page.goto(`/keysets/${keyset.id}`);
    await expect(appBar.accountButton).toBeVisible();
    await expect(appBar.updates).toBeHidden();
  },
);
