import { materialShape } from "@kyralabs/m3e-shapes";
import type { MouseEventHandler } from "react";
import { expect, expectTypeOf, test, vi } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";

import type {
  InternalLinkIconButton,
  IconButtonProps,
  ExternalLinkIconButtonProps,
} from "#/shared/components/buttons/icon-button";
import { MdSymbol } from "#/shared/components/symbol";

import type { InternalLinkFab } from ".";
import { ExternalLinkFab, Fab, type ExternalLinkFabProps, type FabProps } from ".";

test("icon controls require an explicit name or a plain tooltip used as their label", () => {
  type TooltipNamedControl = { icon: null; tooltip: string; tooltipAsLabel: true };
  expectTypeOf<TooltipNamedControl>().toExtend<IconButtonProps>();
  expectTypeOf<TooltipNamedControl>().toExtend<ExternalLinkIconButtonProps>();
  expectTypeOf<TooltipNamedControl>().toExtend<Parameters<typeof InternalLinkIconButton>[0]>();
  expectTypeOf<TooltipNamedControl>().toExtend<FabProps>();
  expectTypeOf<TooltipNamedControl>().toExtend<ExternalLinkFabProps>();
  expectTypeOf<TooltipNamedControl>().toExtend<Parameters<typeof InternalLinkFab>[0]>();
  expectTypeOf<{ icon: null }>().not.toExtend<Parameters<typeof InternalLinkFab>[0]>();
  expectTypeOf<{ icon: null }>().not.toExtend<IconButtonProps>();
  expectTypeOf<{ icon: null; tooltip: string }>().not.toExtend<IconButtonProps>();
  expectTypeOf<{ icon: null; tooltipAsLabel: true }>().not.toExtend<IconButtonProps>();
  expectTypeOf<{
    icon: null;
    tooltip: { supporting: string };
    tooltipAsLabel: true;
  }>().not.toExtend<IconButtonProps>();
});

test("link FABs retain native keyboard activation and disabled behaviour", async () => {
  const activate = vi.fn<MouseEventHandler<HTMLAnchorElement>>((event) => event.preventDefault());
  const { rerender } = await page.render(
    <ExternalLinkFab
      href="https://example.com/create"
      aria-label="Create set"
      icon={<MdSymbol>add</MdSymbol>}
      onClick={activate}
    />,
  );
  const link = page.getByRole("link", { name: "Create set" });
  await expect.element(link).toHaveAttribute("href", "https://example.com/create");
  await userEvent.tab();
  await expect.element(link).toHaveFocus();
  await userEvent.keyboard("{Enter} ");
  expect(activate).toHaveBeenCalledOnce();
  await rerender(
    <ExternalLinkFab
      href="https://example.com/create"
      aria-label="Create set"
      icon={<MdSymbol>add</MdSymbol>}
      aria-disabled
      onClick={activate}
    />,
  );
  await userEvent.keyboard("{Enter}");
  await link.click({ force: true });
  expect(activate).toHaveBeenCalledOnce();
});

test("a FAB uses its tooltip as its accessible name before and after dismissal", async () => {
  await page.render(<Fab tooltip="Create set" tooltipAsLabel icon={<MdSymbol>add</MdSymbol>} />);
  const button = page.getByRole("button", { name: "Create set", exact: true });
  await expect.element(button).toBeVisible();
  await userEvent.tab();
  await expect.element(page.getByText("Create set", { exact: true })).toBeVisible();
  await userEvent.keyboard("{Escape}");
  await expect.element(page.getByText("Create set", { exact: true })).not.toBeVisible();
  await expect.element(button).toHaveAccessibleName("Create set");
});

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

test("a custom-shaped FAB keeps its full hit target and keyboard behavior", async () => {
  const onClick = vi.fn<MouseEventHandler<HTMLButtonElement>>();
  const shape = materialShape("Flower");
  const pressedShape = materialShape("VerySunny");
  const result = await page.render(
    <Fab
      aria-label="Create set"
      icon={<MdSymbol>add</MdSymbol>}
      shape={shape}
      pressedShape={pressedShape}
      onClick={onClick}
    />,
  );
  const button = page.getByRole("button", { name: "Create set" });

  await userEvent.tab();
  await expect.element(button).toHaveFocus();
  await userEvent.keyboard("{Enter} ");
  await button.click({ position: { x: 2, y: 2 } });
  expect(onClick).toHaveBeenCalledTimes(3);

  await result.rerender(
    <Fab
      aria-label="Create set"
      icon={<MdSymbol>add</MdSymbol>}
      shape={shape}
      pressedShape={pressedShape}
      loading
      loadingShape="wavy"
      onClick={onClick}
    />,
  );
  await expect.element(button).toHaveAttribute("aria-busy", "true");
  await userEvent.keyboard("{Enter} ");
  await button.click({ force: true });
  expect(onClick).toHaveBeenCalledTimes(3);
});
