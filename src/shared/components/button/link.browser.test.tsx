import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router";
import { createRef } from "react";
import type { MouseEventHandler } from "react";
import { createRoot } from "react-dom/client";
import type { Root } from "react-dom/client";
import { afterEach, beforeEach, expect, test, vi } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";

import { ExternalLinkIconButton, InternalLinkIconButton } from "#/shared/components/icon-button";
import { MdSymbol } from "#/shared/components/symbol";

import { ExternalLinkButton, InternalLinkButton } from "./index";

import "#/shared/styles/index.css";

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  container = document.createElement("div");
  container.style.padding = "96px";
  document.body.append(container);
  root = createRoot(container);
});

afterEach(() => {
  root.unmount();
  container.remove();
});

test("external links preserve native keyboard behavior, anchor refs and supplemental hints", async () => {
  const textRef = createRef<HTMLAnchorElement>();
  const iconRef = createRef<HTMLAnchorElement>();
  const onClick = vi.fn<MouseEventHandler<HTMLAnchorElement>>((event) => {
    event.preventDefault();
  });
  root.render(
    <div style={{ display: "flex", gap: 48 }}>
      <ExternalLinkButton
        ref={textRef}
        href="https://example.com/guide"
        onClick={onClick}
        tooltip="Read the full guide"
      >
        Guide
      </ExternalLinkButton>
      <ExternalLinkIconButton
        ref={iconRef}
        href="https://example.com/help"
        target="_blank"
        rel="noreferrer"
        aria-label="Help"
        icon={<MdSymbol>help</MdSymbol>}
        onClick={onClick}
      />
    </div>,
  );
  const guide = page.getByRole("link", { name: "Guide", exact: true });
  const help = page.getByRole("link", { name: "Help", exact: true });
  await expect.element(guide).toHaveAccessibleDescription("Read the full guide");
  await expect.element(help).toHaveAttribute("href", "https://example.com/help");
  await expect.element(help).toHaveAttribute("target", "_blank");
  expect(textRef.current).toBeInstanceOf(HTMLAnchorElement);
  expect(iconRef.current).toBeInstanceOf(HTMLAnchorElement);
  await userEvent.tab();
  await expect.element(guide).toHaveFocus();
  await expect.element(page.getByRole("tooltip")).toBeVisible();
  await userEvent.keyboard("{Escape}{Enter}");
  expect(onClick).toHaveBeenCalledOnce();
  await userEvent.keyboard(" ");
  expect(onClick).toHaveBeenCalledOnce();
  await userEvent.tab();
  await expect.element(help).toHaveFocus();
  await userEvent.keyboard("{Enter}");
  expect(onClick).toHaveBeenCalledTimes(2);
});

test("disabled links cannot activate and aria-disabled links remain keyboard discoverable", async () => {
  const onClick = vi.fn<() => void>();
  root.render(
    <div style={{ display: "flex", gap: 48 }}>
      <ExternalLinkButton href="https://example.com" disabled onClick={onClick}>
        Unavailable guide
      </ExternalLinkButton>
      <ExternalLinkIconButton
        href="https://example.com/help"
        aria-disabled
        aria-label="Unavailable help"
        icon={<MdSymbol>help</MdSymbol>}
        onClick={onClick}
        onAuxClick={onClick}
        tooltip="Help is temporarily unavailable"
      />
    </div>,
  );
  const guide = page.getByRole("link", { name: "Unavailable guide" });
  const help = page.getByRole("link", { name: "Unavailable help" });
  await expect.element(guide).toBeDisabled();
  await expect.element(help).toBeDisabled();
  await expect.element(guide).not.toHaveAttribute("href");
  await expect.element(help).not.toHaveAttribute("href");
  await userEvent.tab();
  await expect.element(help).toHaveFocus();
  await expect.element(help).toHaveAccessibleDescription("Help is temporarily unavailable");
  await userEvent.keyboard("{Escape}{Enter}");
  await guide.click({ force: true });
  await help.click({ force: true });
  await help.click({ button: "middle", force: true });
  expect(onClick).not.toHaveBeenCalled();
});

test("internal links navigate with the real router and preserve refs, names and cancellation", async () => {
  const anchorRef = createRef<HTMLAnchorElement>();
  const rootRoute = createRootRoute({
    component: () => (
      <div style={{ display: "flex", gap: 48 }}>
        <InternalLinkButton to="/" hash="guide" ref={anchorRef}>
          Guide
        </InternalLinkButton>
        <InternalLinkIconButton
          to="/"
          hash="help"
          aria-label="Help"
          icon={<MdSymbol>help</MdSymbol>}
        />
        <InternalLinkButton to="/" hash="disabled" disabled>
          Unavailable
        </InternalLinkButton>
        <InternalLinkButton to="/" hash="cancelled" onClick={(event) => event.preventDefault()}>
          Cancel navigation
        </InternalLinkButton>
      </div>
    ),
  });
  const indexRoute = createRoute({ getParentRoute: () => rootRoute, path: "/" });
  const routeTree = rootRoute.addChildren([indexRoute]);
  const history = createMemoryHistory({ initialEntries: ["/"] });
  const router = createRouter({ routeTree, history });
  await router.load();
  root.render(<RouterProvider router={router} />);

  const guide = page.getByRole("link", { name: "Guide" });
  const help = page.getByRole("link", { name: "Help" });
  await expect.element(guide).toHaveAttribute("href", "/#guide");
  expect(anchorRef.current).toBeInstanceOf(HTMLAnchorElement);
  await guide.click();
  await expect.poll(() => router.state.location.hash).toBe("guide");
  await help.click();
  await expect.poll(() => router.state.location.hash).toBe("help");
  await page.getByRole("link", { name: "Unavailable", exact: true }).click({ force: true });
  expect(router.state.location.hash).toBe("help");
  await page.getByRole("link", { name: "Cancel navigation" }).click();
  expect(router.state.location.hash).toBe("help");
  await expect.element(help).not.toHaveAttribute("aria-pressed");
});
