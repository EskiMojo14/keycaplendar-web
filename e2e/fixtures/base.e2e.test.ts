import { expect, test } from "@playwright/test";

import { ComponentObjectModel, TabObjectModel } from "./base";

class Views extends ComponentObjectModel {
  tabs = this.page.getByRole("tablist", { name: "Views" });
}

class DetailsTab extends TabObjectModel<Views> {
  url = "/";
  tabName = "Details";
}

test("tab models select their parent's tab and reveal its named panel", async ({ page }) => {
  await page.goto("/");
  await page.setContent(`
    <main>
      <div role="tablist" aria-label="Views">
        <button role="tab" aria-selected="false" aria-controls="details" id="details-tab"
          onclick="this.setAttribute('aria-selected', 'true'); document.getElementById('details').hidden = false">
          Details
        </button>
      </div>
      <section role="tabpanel" aria-labelledby="details-tab" id="details" hidden>Details content</section>
    </main>
  `);

  const parent = new Views(page);
  const details = new DetailsTab(page, parent);

  await expect(parent.main).toBeVisible();
  await expect(parent.documentElement).toBeVisible();
  await expect(details.tabPanel).toBeHidden();
  await details.select();
  await expect(details.tabPanel).toHaveText("Details content");
});
