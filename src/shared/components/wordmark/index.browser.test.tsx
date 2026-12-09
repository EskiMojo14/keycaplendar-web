import { expect, test } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";

import { IconButton } from "#/shared/components/buttons/icon-button";
import { MdSymbol } from "#/shared/components/symbol";
import { TopAppBar } from "#/shared/components/top-app-bar";

import { Wordmark } from ".";

const renderBar = (width: number, withSort = false) => (
  <div style={{ inlineSize: width, "--md-sys-typescale-family-logo": "monospace" }}>
    <TopAppBar
      title={<Wordmark />}
      actions={
        <>
          {withSort && (
            <IconButton aria-label="Sort" color="standard" icon={<MdSymbol>sort</MdSymbol>} />
          )}
          <IconButton
            aria-label="Preferences"
            color="standard"
            icon={<MdSymbol>settings</MdSymbol>}
          />
          <IconButton
            aria-label="Account"
            color="standard"
            icon={<MdSymbol>account_circle</MdSymbol>}
          />
        </>
      }
    />
  </div>
);

test("the app bar hides only the wordmark when its controls need more space", async () => {
  const view = await page.render(renderBar(360));
  const text = page.getByText("KeycapLendar", { exact: true });
  await expect.element(text).toBeVisible();

  await view.rerender(renderBar(360, true));
  await expect.element(text).not.toBeVisible();
  await expect.element(page.getByRole("img", { name: "KeycapLendar" })).toBeVisible();
  await expect.element(page.getByRole("heading", { name: "KeycapLendar" })).toBeVisible();
  await userEvent.tab();
  await expect.element(page.getByRole("button", { name: "Sort" })).toHaveFocus();
  await userEvent.tab();
  await expect.element(page.getByRole("button", { name: "Preferences" })).toHaveFocus();
  await userEvent.tab();
  await expect.element(page.getByRole("button", { name: "Account" })).toHaveFocus();

  await view.rerender(renderBar(640, true));
  await expect.element(text).toBeVisible();
  await view.rerender(renderBar(260, true));
  await expect.element(text).not.toBeVisible();
  await view.rerender(renderBar(640, true));
  await expect.element(text).toBeVisible();
});
