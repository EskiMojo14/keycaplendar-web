import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router";
import { createRef } from "react";
import { expect, onTestFinished, test, vi } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";

import { Button } from "#/shared/components/buttons/button";
import { IconButton } from "#/shared/components/buttons/icon-button";
import { MdSymbol } from "#/shared/components/symbol";

import {
  ExternalLinkMenuItem,
  InternalLinkMenuItem,
  Menu,
  MenuDivider,
  MenuGroup,
  MenuItem,
} from "./index";

test("trailing icons remain decorative on command and link items", async () => {
  const refresh = vi.fn<() => void>();
  await page.render(
    <Menu trigger={(props) => <Button {...props}>Actions</Button>}>
      <MenuItem trailingIcon={<MdSymbol>refresh</MdSymbol>} trailingText="Ctrl+R" onClick={refresh}>
        Refresh
      </MenuItem>
      <ExternalLinkMenuItem href="#help" trailingIcon={<MdSymbol>open_in_new</MdSymbol>}>
        Help
      </ExternalLinkMenuItem>
    </Menu>,
  );
  await userEvent.tab();
  await userEvent.keyboard("{ArrowDown}");
  const command = page.getByRole("menuitem", { name: "Refresh", exact: true });
  const link = page.getByRole("menuitem", { name: "Help", exact: true });
  const popup = page.getByRole("menu", { name: "Actions" }).element().parentElement;
  if (!popup) throw new Error("Missing command menu surface.");
  await expect.element(command).toHaveFocus();
  await expect.element(page.getByText("refresh", { exact: true })).toBeVisible();
  expect(command.element().textContent).toContain("Ctrl+R");
  await expect.element(page.getByText("open_in_new", { exact: true })).toBeVisible();
  await expect.element(link).toHaveAttribute("href", "#help");
  await userEvent.keyboard("{Enter}");
  expect(refresh).toHaveBeenCalledOnce();
  await expect.element(page.getByRole("button", { name: "Actions" })).toHaveFocus();
});

test("gap-separated groups and dividers preserve one keyboard navigation sequence", async () => {
  const action = vi.fn<() => void>();
  await page.render(
    <Menu color="vibrant" trigger={(props) => <Button {...props}>Actions</Button>}>
      <MenuGroup aria-label="Clipboard">
        <MenuItem>Copy</MenuItem>
        <MenuItem disabled>Paste</MenuItem>
      </MenuGroup>
      <MenuGroup label="Manage">
        <MenuItem>Rename</MenuItem>
        <MenuDivider />
        <MenuItem onClick={action}>Delete</MenuItem>
      </MenuGroup>
    </Menu>,
  );
  await userEvent.tab();
  await userEvent.keyboard("{ArrowDown}");
  await expect.element(page.getByRole("group", { name: "Clipboard" })).toBeVisible();
  await expect.element(page.getByRole("group", { name: "Manage" })).toBeVisible();
  await expect.element(page.getByRole("separator")).toBeVisible();
  await expect.element(page.getByRole("menuitem", { name: "Copy" })).toHaveFocus();
  await userEvent.keyboard("{ArrowDown}");
  await expect.element(page.getByRole("menuitem", { name: "Paste" })).toHaveFocus();
  await userEvent.keyboard("{ArrowDown}");
  await expect.element(page.getByRole("menuitem", { name: "Rename" })).toHaveFocus();
  await userEvent.keyboard("{ArrowDown}");
  await expect.element(page.getByRole("menuitem", { name: "Delete" })).toHaveFocus();
  await userEvent.keyboard("{Home}");
  await expect.element(page.getByRole("menuitem", { name: "Copy" })).toHaveFocus();
  await userEvent.keyboard("{End}{Enter}");
  expect(action).toHaveBeenCalledOnce();
  await expect.element(page.getByRole("button", { name: "Actions" })).toHaveFocus();
  await expect
    .element(page.getByRole("button", { name: "Actions" }))
    .toHaveAttribute("aria-expanded", "false");
});

test("button menus open by keyboard, focus disabled actions without activating them, and restore focus", async () => {
  const action = vi.fn<() => void>();
  const disabledAction = vi.fn<() => void>();
  await page.render(
    <>
      <Button>Previous control</Button>
      <Menu trigger={(props) => <Button {...props}>Actions</Button>}>
        <MenuItem onClick={action}>Copy</MenuItem>
        <MenuItem disabled onClick={disabledAction}>
          Cut
        </MenuItem>
        <MenuItem hidden>Hidden action</MenuItem>
        <MenuDivider />
        <MenuItem aria-disabled="true" onClick={disabledAction}>
          Paste
        </MenuItem>
        <MenuItem>Rename</MenuItem>
        <MenuItem>Remove</MenuItem>
      </Menu>
      <Button>Next control</Button>
    </>,
  );
  const trigger = page.getByRole("button", { name: "Actions" });
  await userEvent.tab();
  await expect.element(page.getByRole("button", { name: "Previous control" })).toHaveFocus();
  await userEvent.tab();
  await expect.element(trigger).toHaveFocus();
  await expect.element(trigger).toHaveAttribute("aria-expanded", "false");
  await userEvent.keyboard("{Enter}");
  await expect.element(page.getByRole("menu", { name: "Actions" })).toBeVisible();
  await expect.element(page.getByRole("menuitem", { name: "Copy" })).toHaveFocus();
  await userEvent.keyboard("{ArrowDown}");
  await expect.element(page.getByRole("menuitem", { name: "Cut" })).toHaveFocus();
  await userEvent.keyboard("{Enter} {ArrowDown}");
  await expect.element(page.getByRole("menuitem", { name: "Paste" })).toHaveFocus();
  await userEvent.keyboard("{Enter} {ArrowDown}");
  expect(disabledAction).not.toHaveBeenCalled();
  await expect.element(page.getByRole("menuitem", { name: "Rename" })).toHaveFocus();
  await userEvent.keyboard("{End}");
  await expect.element(page.getByRole("menuitem", { name: "Remove" })).toHaveFocus();
  await userEvent.keyboard("{ArrowDown}");
  await expect.element(page.getByRole("menuitem", { name: "Copy" })).toHaveFocus();
  await userEvent.keyboard("re");
  await expect.element(page.getByRole("menuitem", { name: "Rename" })).toHaveFocus();
  await userEvent.keyboard("{Escape}");
  await expect.element(trigger).toHaveFocus();
  await expect.element(trigger).toHaveAttribute("aria-expanded", "false");
  await userEvent.keyboard("{ArrowUp}");
  await expect.element(page.getByRole("menuitem", { name: "Copy" })).toHaveFocus();
  await userEvent.keyboard("{Enter}");
  expect(action).toHaveBeenCalledOnce();
  await expect.element(trigger).toHaveFocus();
  await expect.element(trigger).toHaveAttribute("aria-expanded", "false");
  await userEvent.keyboard(" ");
  await expect.element(page.getByRole("menuitem", { name: "Copy" })).toHaveFocus();
  await userEvent.tab();
  await expect.element(page.getByRole("button", { name: "Next control" })).toHaveFocus();
  await expect.element(trigger).toHaveAttribute("aria-expanded", "false");
  await userEvent.tab({ shift: true });
  await userEvent.keyboard("{ArrowDown}");
  await expect.element(page.getByRole("menuitem", { name: "Copy" })).toHaveFocus();
  await userEvent.tab({ shift: true });
  await expect.element(page.getByRole("button", { name: "Previous control" })).toHaveFocus();
  await expect.element(trigger).toHaveAttribute("aria-expanded", "false");
});

test("the positioning fallback stays attached to its button while scrolling", async () => {
  await page.viewport(375, 667);
  const supports = CSS.supports.bind(CSS);
  using supportMock = vi.spyOn(CSS, "supports").mockImplementation((property, value?: string) => {
    if (property === "position-area: block-end") return false;
    return value === undefined ? supports(property) : supports(property, value);
  });
  await page.render(
    <section aria-label="Scroll area" style={{ overflow: "auto", blockSize: 300 }}>
      <div style={{ blockSize: 150 }} />
      <Menu
        trigger={(props) => <Button {...props}>Actions</Button>}
        style={{
          positionArea: "none",
          inset: "auto",
          margin: 0,
          left: "var(--menu-left)",
          top: "var(--menu-top)",
        }}
      >
        <MenuItem>Copy</MenuItem>
      </Menu>
      <div style={{ blockSize: 600 }} />
    </section>,
  );
  const trigger = page.getByRole("button", { name: "Actions" });
  await trigger.click();
  const popup = page.getByRole("menu", { name: "Actions" }).element().parentElement!;
  expect(supportMock).toHaveBeenCalledWith("position-area: block-end");
  await expect
    .poll(
      () => popup.getBoundingClientRect().top - trigger.element().getBoundingClientRect().bottom,
    )
    .toBeCloseTo(0);
  page.getByRole("region", { name: "Scroll area" }).element().scrollTop = 100;
  await expect
    .poll(
      () => popup.getBoundingClientRect().top - trigger.element().getBoundingClientRect().bottom,
    )
    .toBeCloseTo(0);
  await expect.element(page.getByRole("menuitem", { name: "Copy" })).toBeVisible();
});

test("older-browser invokers and keyboard navigation still open and operate the menu", async () => {
  const invoker = Object.getOwnPropertyDescriptor(HTMLButtonElement.prototype, "commandForElement");
  Reflect.deleteProperty(HTMLButtonElement.prototype, "commandForElement");
  onTestFinished(() => {
    if (invoker) Object.defineProperty(HTMLButtonElement.prototype, "commandForElement", invoker);
  });
  await page.render(
    <Menu
      trigger={(props) => (
        <Button
          id={props.id}
          ref={props.ref}
          aria-haspopup={props["aria-haspopup"]}
          aria-expanded={props["aria-expanded"]}
          onClick={props.onClick}
          onKeyDown={props.onKeyDown}
        >
          Actions
        </Button>
      )}
    >
      <MenuGroup aria-label="Clipboard">
        <MenuItem>Copy</MenuItem>
        <MenuItem disabled>Paste</MenuItem>
      </MenuGroup>
      <MenuGroup aria-label="Manage">
        <MenuItem>Rename</MenuItem>
      </MenuGroup>
    </Menu>,
  );
  const trigger = page.getByRole("button", { name: "Actions" });
  await trigger.click();
  await expect.element(page.getByRole("menuitem", { name: "Copy" })).toHaveFocus();
  await userEvent.keyboard("{ArrowDown}");
  await expect.element(page.getByRole("menuitem", { name: "Paste" })).toHaveFocus();
  await userEvent.keyboard("{ArrowUp}");
  await expect.element(page.getByRole("menuitem", { name: "Copy" })).toHaveFocus();
  await userEvent.keyboard("{Escape}");
  await expect.element(trigger).toHaveFocus();
  await expect.element(trigger).toHaveAttribute("aria-expanded", "false");
});

test("pointer opening focuses the first item, even if disabled, and preserves light dismissal", async () => {
  const action = vi.fn<() => void>();
  await page.render(
    <>
      <Menu
        trigger={(props) => (
          <IconButton {...props} aria-label="More options" icon={<MdSymbol>more_vert</MdSymbol>} />
        )}
      >
        <MenuItem aria-disabled="true" onClick={action}>
          Delete
        </MenuItem>
        <MenuItem onClick={action}>Edit</MenuItem>
      </Menu>
      <p>Outside the menu</p>
    </>,
  );
  const trigger = page.getByRole("button", { name: "More options" });
  await trigger.click();
  await expect.element(page.getByRole("menuitem", { name: "Delete" })).toHaveFocus();
  await expect.element(trigger).toHaveAttribute("aria-expanded", "true");
  await page.getByRole("menuitem", { name: "Delete" }).click({ force: true });
  expect(action).not.toHaveBeenCalled();
  await expect.element(trigger).toHaveAttribute("aria-expanded", "true");
  await trigger.click();
  await expect.element(trigger).toHaveAttribute("aria-expanded", "false");
  await trigger.click();
  await page.getByText("Outside the menu").click();
  await expect.element(trigger).toHaveAttribute("aria-expanded", "false");
  await trigger.click();
  await userEvent.keyboard("{ArrowDown}");
  await expect.element(page.getByRole("menuitem", { name: "Edit" })).toHaveFocus();
  await page.getByRole("menuitem", { name: "Edit" }).click();
  expect(action).toHaveBeenCalledOnce();
  await expect.element(trigger).toHaveAttribute("aria-expanded", "false");
  await expect.element(trigger).toHaveFocus();
});

test("selection respects prevented closing and an action's destination focus", async () => {
  await page.render(
    <>
      <Menu trigger={(props) => <Button {...props}>Actions</Button>}>
        <MenuItem onClick={(event) => event.preventDefault()}>Keep open</MenuItem>
        <MenuItem onClick={() => document.getElementById("destination")?.focus()}>
          Continue
        </MenuItem>
      </Menu>
      <Button id="destination">Destination</Button>
    </>,
  );
  const trigger = page.getByRole("button", { name: "Actions" });
  await trigger.click();
  await page.getByRole("menuitem", { name: "Keep open" }).click();
  await expect.element(trigger).toHaveAttribute("aria-expanded", "true");
  await page.getByRole("menuitem", { name: "Continue" }).click();
  await expect.element(page.getByRole("button", { name: "Destination" })).toHaveFocus();
  await expect.element(trigger).toHaveAttribute("aria-expanded", "false");
});

test("independent menus stay anchored and fit a narrow viewport near its edges", async () => {
  await page.viewport(375, 667);
  await page.render(
    <div
      style={{
        position: "fixed",
        inset: 16,
        display: "flex",
        alignItems: "end",
        justifyContent: "space-between",
      }}
    >
      <Menu trigger={(props) => <Button {...props}>First</Button>}>
        <MenuItem>First action</MenuItem>
      </Menu>
      <Menu align="end" trigger={(props) => <Button {...props}>Second</Button>}>
        <MenuItem>A longer action that remains accessible on a small screen</MenuItem>
        <MenuItem>Another action</MenuItem>
      </Menu>
    </div>,
  );
  const first = page.getByRole("button", { name: "First" });
  const second = page.getByRole("button", { name: "Second" });
  await first.click();
  await second.click();
  await expect.element(first).toHaveAttribute("aria-expanded", "false");
  await expect.element(second).toHaveAttribute("aria-expanded", "true");
  const popup = page.getByRole("menu", { name: "Second" }).element().parentElement!;
  const rect = popup.getBoundingClientRect();
  expect(rect.left).toBeGreaterThanOrEqual(0);
  expect(rect.right).toBeLessThanOrEqual(window.innerWidth);
  expect(rect.top).toBeGreaterThanOrEqual(0);
  expect(rect.bottom).toBeLessThanOrEqual(second.element().getBoundingClientRect().top);
});

test("external link items preserve anchors, focus disabled items and dismiss on navigation", async () => {
  const anchorRef = createRef<HTMLAnchorElement>();
  const disabledClick = vi.fn<() => void>();
  const originalUrl = location.href;
  onTestFinished(() => history.replaceState(null, "", originalUrl));
  await page.render(
    <Menu trigger={(props) => <Button {...props}>Actions</Button>}>
      <MenuItem>Copy</MenuItem>
      <ExternalLinkMenuItem
        href="#unavailable"
        disabled
        onClick={disabledClick}
        onAuxClick={disabledClick}
      >
        Unavailable
      </ExternalLinkMenuItem>
      <ExternalLinkMenuItem href="#menu-guide" ref={anchorRef}>
        Guide
      </ExternalLinkMenuItem>
      <ExternalLinkMenuItem
        href="https://example.com/help"
        target="_blank"
        rel="noreferrer"
        onClick={(event) => event.preventDefault()}
      >
        Help
      </ExternalLinkMenuItem>
    </Menu>,
  );
  const trigger = page.getByRole("button", { name: "Actions" });
  await trigger.click();
  const unavailable = page.getByRole("menuitem", { name: "Unavailable" });
  await expect.element(unavailable).not.toHaveAttribute("href");
  await userEvent.keyboard("{ArrowDown}");
  await expect.element(unavailable).toHaveFocus();
  await userEvent.keyboard("{Enter} ");
  await unavailable.click({ force: true });
  await unavailable.click({ button: "middle", force: true });
  expect(disabledClick).not.toHaveBeenCalled();
  await userEvent.keyboard("{ArrowDown}");
  const guide = page.getByRole("menuitem", { name: "Guide" });
  await expect.element(guide).toHaveFocus();
  expect(anchorRef.current).toBeInstanceOf(HTMLAnchorElement);
  await expect.element(guide).toHaveAttribute("href", "#menu-guide");
  const help = page.getByRole("menuitem", { name: "Help" });
  await expect.element(help).toHaveAttribute("target", "_blank");
  await expect.element(help).toHaveAttribute("rel", "noreferrer");
  await userEvent.keyboard(" ");
  await expect.poll(() => location.hash).toBe("#menu-guide");
  await expect.element(trigger).toHaveAttribute("aria-expanded", "false");
  await trigger.click();
  await help.click();
  await expect.element(trigger).toHaveAttribute("aria-expanded", "true");
});

test("internal link items navigate with the real router, preserve refs and respect cancellation", async () => {
  const anchorRef = createRef<HTMLAnchorElement>();
  const rootRoute = createRootRoute({
    component: () => (
      <Menu trigger={(props) => <Button {...props}>Navigate</Button>}>
        <InternalLinkMenuItem to="/{-$tab}" hash="guide" ref={anchorRef}>
          Guide
        </InternalLinkMenuItem>
        <InternalLinkMenuItem to="/{-$tab}" hash="unavailable" disabled>
          Unavailable
        </InternalLinkMenuItem>
        <InternalLinkMenuItem
          to="/{-$tab}"
          hash="cancelled"
          onClick={(event) => event.preventDefault()}
        >
          Cancel navigation
        </InternalLinkMenuItem>
      </Menu>
    ),
  });
  const indexRoute = createRoute({ getParentRoute: () => rootRoute, path: "/" });
  const routeTree = rootRoute.addChildren([indexRoute]);
  const history = createMemoryHistory({ initialEntries: ["/"] });
  const router = createRouter({ routeTree, history });
  await router.load();
  await page.render(<RouterProvider router={router} />);
  const trigger = page.getByRole("button", { name: "Navigate" });
  await trigger.click();
  const guide = page.getByRole("menuitem", { name: "Guide" });
  await expect.element(guide).toHaveAttribute("href", "/#guide");
  expect(anchorRef.current).toBeInstanceOf(HTMLAnchorElement);
  await userEvent.keyboard("{ArrowDown}{ArrowDown}");
  await expect.element(page.getByRole("menuitem", { name: "Cancel navigation" })).toHaveFocus();
  await userEvent.keyboard("{Home}{Enter}");
  await expect.poll(() => router.state.location.hash).toBe("guide");
  await expect.element(trigger).toHaveAttribute("aria-expanded", "false");
  await trigger.click();
  await page.getByRole("menuitem", { name: "Unavailable" }).click({ force: true });
  await page.getByRole("menuitem", { name: "Cancel navigation" }).click();
  expect(router.state.location.hash).toBe("guide");
  await expect.element(trigger).toHaveAttribute("aria-expanded", "true");
});
