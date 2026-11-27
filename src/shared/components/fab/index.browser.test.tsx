import type { MouseEventHandler } from "react";
import { expect, test, vi } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";

import { MdSymbol } from "#/shared/components/symbol";

import { Fab } from "./index";

test("the named FAB activates with the keyboard and blocks activation while unavailable", async () => {
  const onClick = vi.fn<MouseEventHandler<HTMLButtonElement>>();
  const result = await page.render(
    <Fab aria-label="Create set" icon={<MdSymbol>add</MdSymbol>} onClick={onClick} />,
  );
  const button = page.getByRole("button", { name: "Create set", exact: true });

  await userEvent.tab();
  await expect.element(button).toHaveFocus();
  await userEvent.keyboard("{Enter} ");
  expect(onClick).toHaveBeenCalledTimes(2);

  await result.rerender(
    <Fab aria-label="Create set" icon={<MdSymbol>add</MdSymbol>} aria-disabled onClick={onClick} />,
  );
  await expect.element(button).toHaveFocus();
  await userEvent.keyboard("{Enter} ");
  await button.click({ force: true });
  expect(onClick).toHaveBeenCalledTimes(2);
});
