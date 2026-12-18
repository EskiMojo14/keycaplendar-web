import { code } from "#/utils";

import { ComponentObjectModel, TabObjectModel } from "./base";
import { expect, test } from "./test";

// These tests serve static fixtures, which the application never hydrates.
test.use({ waitForHydration: false });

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

// Playwright has its own matcher implementation, separate from Vitest's.
test("ARIA state matchers assert pressed and expanded states", async ({ page }) => {
  const fixture = code.html`
    <button aria-pressed="true">Pressed</button>
    <button aria-pressed="false">Unpressed</button>
    <button aria-expanded="true">Expanded</button>
    <button aria-expanded="false">Collapsed</button>
  `;
  await page.setContent(fixture);

  await expect(page.getByRole("button", { name: "Pressed", exact: true })).toBePressed();
  await expect(page.getByRole("button", { name: "Unpressed", exact: true })).not.toBePressed();
  await expect(page.getByRole("button", { name: "Expanded" })).toBeExpanded();
  await expect(page.getByRole("button", { name: "Collapsed" })).not.toBeExpanded();
  await expect(
    expect(page.getByRole("button", { name: "Pressed", exact: true })).not.toBePressed(),
  ).rejects.toThrow("not to be pressed");
  await expect(
    expect(page.getByRole("button", { name: "Collapsed" })).toBeExpanded(),
  ).rejects.toThrow("to be expanded");
});
