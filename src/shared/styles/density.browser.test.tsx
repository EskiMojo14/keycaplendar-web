import { createRoot } from "react-dom/client";
import type { Root } from "react-dom/client";
import { afterEach, beforeEach, expect, test, vi } from "vite-plus/test";
import { page } from "vite-plus/test/browser";

import { Button } from "#/shared/components/button";
import { IconButton } from "#/shared/components/icon-button";
import { MdSymbol } from "#/shared/components/symbol";

import "./index.css";

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  container = document.createElement("div");
  container.dataset.density = "small";
  container.style.padding = "48px";
  document.body.append(container);
  root = createRoot(container);
});

afterEach(() => {
  root.unmount();
  container.remove();
});

test("a dense text button accepts presses above its visible container", async () => {
  const onClick = vi.fn<() => void>();
  root.render(
    <Button size="extra-small" onClick={onClick}>
      Create event
    </Button>,
  );

  const button = page.getByRole("button", { name: "Create event" });
  await expect.element(button).toBeVisible();
  await button.click({ position: { x: 16, y: -12.5 } });

  expect(onClick).toHaveBeenCalledOnce();
});

test("a dense narrow icon button accepts presses beyond both visible edges", async () => {
  const onClick = vi.fn<() => void>();
  root.render(
    <IconButton
      aria-label="Favorite"
      icon={<MdSymbol>favorite</MdSymbol>}
      size="extra-small"
      width="narrow"
      onClick={onClick}
    />,
  );

  const button = page.getByRole("button", { name: "Favorite" });
  await expect.element(button).toBeVisible();
  await button.click({ position: { x: -10.5, y: -12.5 } });

  expect(onClick).toHaveBeenCalledOnce();
});
