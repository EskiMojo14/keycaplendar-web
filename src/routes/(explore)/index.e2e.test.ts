import { createTest, expect } from "#e2e/fixtures";

import { ExplorePage, LivePage } from "./index.e2e.model";

const test = createTest({ explorePage: ExplorePage, livePage: LivePage });

test("the explore page opens the Live view", async ({ page, explorePage, livePage }) => {
  await explorePage.goto();
  await expect(explorePage.exploreLink).toBeVisible();
  await explorePage.openLiveView();
  await expect(page).toHaveURL((url) => livePage.matchesUrl(url));
});
