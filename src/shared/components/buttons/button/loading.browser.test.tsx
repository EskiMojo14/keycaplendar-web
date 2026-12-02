import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router";
import { useState } from "react";
import type { MouseEventHandler, SubmitEventHandler } from "react";
import { beforeEach, expect, test, vi } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";

import {
  ExternalLinkIconButton,
  IconButton,
  InternalLinkIconButton,
} from "#/shared/components/buttons/icon-button";
import { MdSymbol } from "#/shared/components/symbol";

import { Button, ExternalLinkButton, InternalLinkButton } from "./index";

let container: HTMLDivElement;

beforeEach(() => {
  container = document.createElement("div");
  container.style.padding = "96px";
  document.body.append(container);
});

test("loading preserves the button name and focus, blocks repeat activation, and can finish", async () => {
  const onClick = vi.fn<MouseEventHandler<HTMLButtonElement>>();
  const result = await page.render(
    <Button icon={<MdSymbol>save</MdSymbol>} onClick={onClick}>
      Save changes
    </Button>,
    { container },
  );
  const button = page.getByRole("button", { name: "Save changes", exact: true });
  await userEvent.tab();
  await userEvent.keyboard("{Enter}");
  expect(onClick).toHaveBeenCalledOnce();
  await result.rerender(
    <Button icon={<MdSymbol>save</MdSymbol>} loading loadingShape="wavy" onClick={onClick}>
      Save changes
    </Button>,
  );
  await expect.element(button).toHaveFocus();
  await expect.element(button).toHaveAttribute("aria-busy", "true");
  await expect.element(button).toHaveAttribute("aria-disabled", "true");
  await expect.element(page.getByRole("progressbar")).not.toBeInTheDocument();
  await userEvent.keyboard("{Enter} ");
  await button.click({ force: true });
  expect(onClick).toHaveBeenCalledOnce();
  await result.rerender(
    <Button icon={<MdSymbol>save</MdSymbol>} onClick={onClick}>
      Save changes
    </Button>,
  );
  await expect.element(button).toHaveFocus();
  await expect.element(button).not.toHaveAttribute("aria-busy");
  await expect.element(button).not.toHaveAttribute("aria-disabled");
  await userEvent.keyboard("{Enter}");
  expect(onClick).toHaveBeenCalledTimes(2);
});

test("a loading submit button does not submit its form", async () => {
  const onSubmit = vi.fn<SubmitEventHandler<HTMLFormElement>>((event) => event.preventDefault());
  await page.render(
    <form onSubmit={onSubmit}>
      <Button type="submit" loading>
        Submit calendar
      </Button>
    </form>,
    { container },
  );
  const button = page.getByRole("button", { name: "Submit calendar" });
  await userEvent.tab();
  await userEvent.keyboard("{Enter} ");
  await button.click({ force: true });
  expect(onSubmit).not.toHaveBeenCalled();
});

test("a loading icon button keeps its name, selection and keyboard focus", async () => {
  const onClick = vi.fn<MouseEventHandler<HTMLButtonElement>>();
  const result = await page.render(
    <IconButton
      aria-label="Favourite"
      icon={<MdSymbol>favorite</MdSymbol>}
      selected
      onClick={onClick}
    />,
    { container },
  );
  const button = page.getByRole("button", { name: "Favourite", exact: true });
  await userEvent.tab();
  await result.rerender(
    <IconButton
      aria-label="Favourite"
      icon={<MdSymbol>favorite</MdSymbol>}
      selected
      loading
      loadingShape="wavy"
      onClick={onClick}
    />,
  );
  await expect.element(button).toHaveFocus();
  await expect.element(button).toHaveAttribute("aria-busy", "true");
  await expect.element(button).toHaveAttribute("aria-pressed", "true");
  await userEvent.keyboard("{Enter} ");
  await button.click({ force: true });
  expect(onClick).not.toHaveBeenCalled();
  await result.rerender(
    <IconButton
      aria-label="Favourite"
      icon={<MdSymbol>favorite</MdSymbol>}
      selected
      onClick={onClick}
    />,
  );
  await userEvent.keyboard("{Enter}");
  expect(onClick).toHaveBeenCalledOnce();
});

test("loading link buttons block all navigation and restore destinations when ready", async () => {
  const onClick = vi.fn<MouseEventHandler<HTMLAnchorElement>>((event) => event.preventDefault());
  const result = await page.render(
    <div style={{ display: "flex", gap: 48 }}>
      <ExternalLinkButton
        href="https://example.com/guide"
        loading
        loadingShape="wavy"
        onClick={onClick}
        onAuxClick={onClick}
      >
        Guide
      </ExternalLinkButton>
      <ExternalLinkIconButton
        href="https://example.com/help"
        aria-label="Help"
        icon={<MdSymbol>help</MdSymbol>}
        loading
        loadingShape="wavy"
        onClick={onClick}
        onAuxClick={onClick}
      />
    </div>,
    { container },
  );
  const guide = page.getByRole("link", { name: "Guide", exact: true });
  const help = page.getByRole("link", { name: "Help", exact: true });
  await expect.element(guide).not.toHaveAttribute("href");
  await expect.element(help).not.toHaveAttribute("href");
  await expect.element(guide).toHaveAttribute("aria-busy", "true");
  await expect.element(help).toHaveAttribute("aria-busy", "true");
  await userEvent.tab();
  await expect.element(guide).toHaveFocus();
  await userEvent.keyboard("{Enter}");
  await guide.click({ force: true });
  await guide.click({ button: "middle", force: true });
  await help.click({ force: true });
  await help.click({ button: "middle", force: true });
  expect(onClick).not.toHaveBeenCalled();
  await result.rerender(
    <div style={{ display: "flex", gap: 48 }}>
      <ExternalLinkButton href="https://example.com/guide" onClick={onClick}>
        Guide
      </ExternalLinkButton>
      <ExternalLinkIconButton
        href="https://example.com/help"
        aria-label="Help"
        icon={<MdSymbol>help</MdSymbol>}
        onClick={onClick}
      />
    </div>,
  );
  await expect.element(guide).toHaveAttribute("href", "https://example.com/guide");
  await expect.element(help).toHaveAttribute("href", "https://example.com/help");
  await guide.click();
  await help.click();
  expect(onClick).toHaveBeenCalledTimes(2);
});

function PreparingLinks() {
  const [loading, setLoading] = useState(true);
  return (
    <div style={{ display: "flex", gap: 48 }}>
      <InternalLinkButton to="/{-$tab}" hash="guide" loading={loading} loadingShape="wavy">
        Guide
      </InternalLinkButton>
      <InternalLinkIconButton
        to="/{-$tab}"
        hash="help"
        aria-label="Help"
        icon={<MdSymbol>help</MdSymbol>}
        loading={loading}
        loadingShape="wavy"
      />
      <Button onClick={() => setLoading(false)}>Finish preparation</Button>
    </div>
  );
}

test("loading internal button links block the real router until preparation finishes", async () => {
  const rootRoute = createRootRoute({ component: PreparingLinks });
  const indexRoute = createRoute({ getParentRoute: () => rootRoute, path: "/" });
  const routeTree = rootRoute.addChildren([indexRoute]);
  const history = createMemoryHistory({ initialEntries: ["/"] });
  const router = createRouter({ routeTree, history });
  await router.load();
  await page.render(<RouterProvider router={router} />, { container });
  const guide = page.getByRole("link", { name: "Guide", exact: true });
  const help = page.getByRole("link", { name: "Help", exact: true });
  await guide.click({ force: true });
  await help.click({ force: true });
  expect(router.state.location.hash).toBe("");
  await expect.element(guide).not.toHaveAttribute("href");
  await expect.element(help).not.toHaveAttribute("href");
  await page.getByRole("button", { name: "Finish preparation" }).click();
  await guide.click();
  await expect.poll(() => router.state.location.hash).toBe("guide");
  await help.click();
  await expect.poll(() => router.state.location.hash).toBe("help");
});
