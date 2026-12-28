import { SiteFooter } from "#/shared/components/footer/index.e2e.model";
import { AppBar } from "#/shared/components/top-app-bar/index.e2e.model";
import { createTest, expect } from "#e2e/fixtures";

import * as copy from "./-copy";
import { LegalPage } from "./index.e2e.model";

const test = createTest({ appBar: AppBar, legalPage: LegalPage, siteFooter: SiteFooter });

test("the footer opens the privacy policy and terms of service", async ({
  appBar,
  legalPage,
  page,
  siteFooter,
}) => {
  await page.goto("/updates");
  await siteFooter.privacy.click();
  await expect(page).toHaveURL("/privacy");
  await expect(appBar.title).toHaveText(copy.privacy.title);
  await expect(legalPage.paragraphs.first()).toBeVisible();

  await siteFooter.terms.click();
  await expect(page).toHaveURL("/terms");
  await expect(appBar.title).toHaveText(copy.terms.title);

  await page.reload();
  await expect(appBar.title).toHaveText(copy.terms.title);
  await expect(legalPage.paragraphs.first()).toBeVisible();
});
