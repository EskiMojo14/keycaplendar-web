import { materialShape } from "@kyralabs/m3e-shapes";
import { useState, type MouseEventHandler } from "react";
import { expect, test, vi } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";

import { MdSymbol } from "#/shared/components/symbol";

import { ExternalLinkIconButton, IconButton } from "./index";

const flower = materialShape("Flower");
const sunny = materialShape("Sunny");
const verySunny = materialShape("VerySunny");

function Toggle() {
  const [selected, setSelected] = useState(false);
  return (
    <IconButton
      aria-label="Favourite"
      icon={<MdSymbol>favorite</MdSymbol>}
      shape={flower}
      selectedShape={sunny}
      pressedShape={verySunny}
      selected={selected}
      onClick={() => setSelected(!selected)}
    />
  );
}

test("custom-shaped toggle buttons retain keyboard selection and their full hit targets", async () => {
  await page.render(<Toggle />);
  const button = page.getByRole("button", { name: "Favourite" });
  await userEvent.tab();
  await expect.element(button).toHaveFocus();
  await userEvent.keyboard(" ");
  await expect.element(button).toHaveAttribute("aria-pressed", "true");
  await button.click({ position: { x: 2, y: 2 } });
  await expect.element(button).toHaveAttribute("aria-pressed", "false");
});

test("custom-shaped links retain keyboard activation and disabled behavior", async () => {
  const onClick = vi.fn<MouseEventHandler<HTMLAnchorElement>>((event) => event.preventDefault());
  const result = await page.render(
    <ExternalLinkIconButton
      href="/"
      aria-label="Home"
      aria-current="page"
      icon={<MdSymbol>home</MdSymbol>}
      shape={flower}
      selectedShape={sunny}
      pressedShape={verySunny}
      onClick={onClick}
    />,
  );
  const link = page.getByRole("link", { name: "Home" });
  await userEvent.tab();
  await expect.element(link).toHaveFocus();
  await userEvent.keyboard("{Enter}");
  expect(onClick).toHaveBeenCalledOnce();

  await result.rerender(
    <ExternalLinkIconButton
      href="/"
      aria-label="Home"
      aria-disabled
      icon={<MdSymbol>home</MdSymbol>}
      shape={flower}
      selectedShape={sunny}
      pressedShape={verySunny}
      onClick={onClick}
    />,
  );
  await userEvent.keyboard("{Enter}");
  expect(onClick).toHaveBeenCalledOnce();
});
