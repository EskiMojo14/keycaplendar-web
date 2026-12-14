import { beforeEach, expect, test, vi } from "vite-plus/test";
import { page } from "vite-plus/test/browser";

import { Button } from "#/shared/components/buttons/button";
import { IconButton } from "#/shared/components/buttons/icon-button";
import { MdSymbol } from "#/shared/components/symbol";

let container: HTMLDivElement;

beforeEach(() => {
  container = document.createElement("div");
  container.dataset.density = "small";
  container.style.padding = "48px";
  document.body.append(container);
});

test("a dense text button accepts presses above its visible container", async () => {
  const onClick = vi.fn<() => void>();
  await page.render(
    <Button size="extra-small" onClick={onClick}>
      Create event
    </Button>,
    { container },
  );

  const button = page.getByRole("button", { name: "Create event" });
  await expect.element(button).toBeVisible();
  await button.click({ position: { x: 16, y: -12.5 } });

  expect(onClick).toHaveBeenCalledOnce();
});

test("a dense narrow icon button accepts presses beyond both visible edges", async () => {
  const onClick = vi.fn<() => void>();
  await page.render(
    <IconButton
      tooltip="Favourite"
      icon={<MdSymbol>favorite</MdSymbol>}
      size="extra-small"
      width="narrow"
      onClick={onClick}
    />,
    { container },
  );

  const button = page.getByRole("button", { name: "Favourite" });
  await expect.element(button).toBeVisible();
  await button.click({ position: { x: -10.5, y: -12.5 }, force: true });

  expect(onClick).toHaveBeenCalledOnce();
});
