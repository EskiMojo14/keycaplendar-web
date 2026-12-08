import { useState } from "react";
import { expect, test } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";

import { Fab } from "#/shared/components/buttons/fab";
import { IconButton } from "#/shared/components/buttons/icon-button";
import { MdSymbol } from "#/shared/components/symbol";

import { Toolbar } from ".";

function VerticalDemo() {
  const [selected, setSelected] = useState(false);
  return (
    <Toolbar aria-label="Tools" orientation="vertical">
      <IconButton
        aria-label="Draw"
        color="tonal"
        icon={<MdSymbol>brush</MdSymbol>}
        selected={selected}
        onClick={() => setSelected(!selected)}
      />
      <IconButton aria-label="Image" color="standard" icon={<MdSymbol>image</MdSymbol>} />
    </Toolbar>
  );
}

test("horizontal toolbar supports native Tab and arrow navigation past disabled actions", async () => {
  await page.render(
    <>
      <Toolbar aria-label="Editing">
        <IconButton aria-label="Draw" color="standard" icon={<MdSymbol>brush</MdSymbol>} />
        <IconButton aria-label="Unavailable" disabled icon={<MdSymbol>mic</MdSymbol>} />
        <IconButton aria-label="Image" color="standard" icon={<MdSymbol>image</MdSymbol>} />
      </Toolbar>
      <button>Outside</button>
    </>,
  );
  const draw = page.getByRole("button", { name: "Draw" });
  const image = page.getByRole("button", { name: "Image" });
  await userEvent.tab();
  await expect.element(draw).toHaveFocus();
  await userEvent.keyboard("{ArrowRight}");
  await expect.element(image).toHaveFocus();
  await userEvent.keyboard("{Home}");
  await expect.element(draw).toHaveFocus();
  await userEvent.tab();
  await expect.element(image).toHaveFocus();
  await userEvent.tab();
  await expect.element(page.getByRole("button", { name: "Outside" })).toHaveFocus();
  await userEvent.tab({ shift: true });
  await expect.element(image).toHaveFocus();
});

test("vertical toolbar uses up and down without changing selection", async () => {
  await page.render(<VerticalDemo />);
  const draw = page.getByRole("button", { name: "Draw" });
  const image = page.getByRole("button", { name: "Image" });
  await userEvent.tab();
  await userEvent.keyboard("{ArrowDown}");
  await expect.element(image).toHaveFocus();
  await expect.element(draw).toHaveAttribute("aria-pressed", "false");
  await userEvent.keyboard("{ArrowUp}{Enter}");
  await expect.element(draw).toHaveAttribute("aria-pressed", "true");
});

test("the toolbar follows RTL and leaves text editing keys to inputs", async () => {
  await page.render(
    <Toolbar aria-label="Editing" dir="rtl">
      <IconButton aria-label="Draw" color="standard" icon={<MdSymbol>brush</MdSymbol>} />
      <input aria-label="Search" defaultValue="hello" />
      <IconButton aria-label="Image" color="standard" icon={<MdSymbol>image</MdSymbol>} />
    </Toolbar>,
  );
  await userEvent.tab();
  await userEvent.keyboard("{ArrowLeft}");
  const input = page.getByRole("textbox", { name: "Search" });
  await expect.element(input).toHaveFocus();
  await userEvent.keyboard("{Home}");
  await expect.element(input).toHaveFocus();
});

test("disabled actions remain discoverable and the adjacent FAB participates in navigation", async () => {
  let activated = false;
  await page.render(
    <Toolbar aria-label="Editing" fab={<Fab aria-label="Create" icon={<MdSymbol>add</MdSymbol>} />}>
      <IconButton aria-label="Draw" color="standard" icon={<MdSymbol>brush</MdSymbol>} />
      <IconButton
        aria-label="Record"
        color="standard"
        icon={<MdSymbol>mic</MdSymbol>}
        aria-disabled
        onClick={() => {
          activated = true;
        }}
      />
    </Toolbar>,
  );
  await userEvent.tab();
  await userEvent.keyboard("{ArrowRight}");
  const record = page.getByRole("button", { name: "Record" });
  await expect.element(record).toHaveFocus();
  await userEvent.keyboard("{Enter}");
  expect(activated).toBe(false);
  await userEvent.keyboard("{ArrowRight}");
  await expect.element(page.getByRole("button", { name: "Create" })).toHaveFocus();
});

test.each([
  { orientation: "horizontal", dir: "ltr" },
  { orientation: "horizontal", dir: "rtl" },
  { orientation: "vertical", dir: "ltr" },
] as const)("keyboard focus reveals constrained actions ($orientation, $dir)", async (options) => {
  await page.render(
    <div style={{ width: 120, height: 120 }}>
      <Toolbar aria-label="Editing" {...options}>
        <IconButton aria-label="Draw" color="standard" icon={<MdSymbol>brush</MdSymbol>} />
        <IconButton aria-label="Record" color="standard" icon={<MdSymbol>mic</MdSymbol>} />
        <IconButton aria-label="Image" color="standard" icon={<MdSymbol>image</MdSymbol>} />
      </Toolbar>
    </div>,
  );
  await userEvent.tab();
  await userEvent.keyboard("{End}");
  const action = page.getByRole("button", { name: "Image" });
  await expect.element(action).toHaveFocus();
  const control = action.element().getBoundingClientRect();
  const surface = action.element().parentElement?.getBoundingClientRect();
  if (!surface) throw new Error("Toolbar surface not found");
  expect(control.left).toBeGreaterThanOrEqual(surface.left + 5);
  expect(control.right).toBeLessThanOrEqual(surface.right - 5);
  expect(control.top).toBeGreaterThanOrEqual(surface.top + 5);
  expect(control.bottom).toBeLessThanOrEqual(surface.bottom - 5);
  await userEvent.keyboard("{Home}");
  const first = page.getByRole("button", { name: "Draw" });
  await expect.element(first).toHaveFocus();
  const firstBounds = first.element().getBoundingClientRect();
  expect(firstBounds.left).toBeGreaterThanOrEqual(surface.left + 5);
  expect(firstBounds.right).toBeLessThanOrEqual(surface.right - 5);
  expect(firstBounds.top).toBeGreaterThanOrEqual(surface.top + 5);
  expect(firstBounds.bottom).toBeLessThanOrEqual(surface.bottom - 5);
});
