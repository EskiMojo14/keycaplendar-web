import { expect, test } from "@playwright/test";

import { code } from "#/utils";

import { ComponentObjectModel, TabObjectModel } from "./base";

class Views extends ComponentObjectModel {
  tabs = this.page.getByRole("tablist", { name: "Views" });
}

class DetailsTab extends TabObjectModel<Views> {
  url = "/";
  tabName = "Details";
}

test("tab models select their parent's tab and reveal its named panel", async ({ page }) => {
  const fixture = code.html`
    <main>
      <div role="tablist" aria-label="Views">
        <button role="tab" aria-selected="false" aria-controls="details" id="details-tab"
          onclick="this.setAttribute('aria-selected', 'true'); document.getElementById('details').hidden = false">
          Details
        </button>
      </div>
      <section role="tabpanel" aria-labelledby="details-tab" id="details" hidden>Details content</section>
    </main>
  `;
  // Serve the fixture without starting application hydration against its document.
  await page.route("/", (route) => route.fulfill({ contentType: "text/html", body: fixture }));
  await page.goto("/");

  const parent = new Views(page);
  const details = new DetailsTab(page, parent);

  await details.select();
  await expect(details.tabPanel).toHaveText("Details content");
});
