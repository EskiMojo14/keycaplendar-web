import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router";
import { useState } from "react";
import { expect, test, vi } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";

import {
  ExternalLinkListItemAction,
  InternalLinkListItemAction,
  List,
  ListItem,
  ListItemAction,
  SelectableListItem,
} from "./index";

test("action lists navigate between primary and independent actions", async () => {
  const open = vi.fn<() => void>();
  const more = vi.fn<() => void>();
  await page.render(
    <List keyboardNavigation aria-label="Settings">
      <ListItem supporting="Network settings" trailing={<button onClick={more}>Details</button>}>
        <ListItemAction onClick={open}>Wi-Fi</ListItemAction>
      </ListItem>
      <ListItem>
        <ListItemAction disabled>Unavailable</ListItemAction>
      </ListItem>
      <ListItem>
        <ListItemAction onClick={open}>Battery</ListItemAction>
      </ListItem>
    </List>,
  );
  await userEvent.tab();
  await expect.element(page.getByRole("button", { name: "Wi-Fi" })).toHaveFocus();
  await userEvent.keyboard("{Enter}{ArrowDown}");
  expect(open).toHaveBeenCalledOnce();
  await expect.element(page.getByRole("button", { name: "Details" })).toHaveFocus();
  await userEvent.keyboard(" {ArrowDown}");
  expect(more).toHaveBeenCalledOnce();
  await expect.element(page.getByRole("button", { name: "Battery" })).toHaveFocus();
  await userEvent.keyboard("{ArrowDown}");
  await expect.element(page.getByRole("button", { name: "Wi-Fi" })).toHaveFocus();
  await page.getByText("Network settings").click({ force: true });
  expect(open).toHaveBeenCalledTimes(2);
});

test("leading and trailing controls remain independent of the primary row action", async () => {
  const primary = vi.fn<() => void>();
  const leading = vi.fn<() => void>();
  const trailing = vi.fn<() => void>();
  await page.render(
    <List keyboardNavigation aria-label="Settings">
      <ListItem
        leading={<button onClick={leading}>Leading action</button>}
        trailing={<button onClick={trailing}>Trailing action</button>}
      >
        <ListItemAction onClick={primary}>Open settings</ListItemAction>
      </ListItem>
    </List>,
  );
  await page.getByRole("button", { name: "Leading action" }).click();
  await page.getByRole("button", { name: "Trailing action" }).click();
  expect(leading).toHaveBeenCalledOnce();
  expect(trailing).toHaveBeenCalledOnce();
  expect(primary).not.toHaveBeenCalled();
});

test("keyboard navigation respects excluded controls and restores tab order when disabled", async () => {
  const result = await page.render(
    <List keyboardNavigation aria-label="Settings">
      <ListItem>
        <ListItemAction>First</ListItemAction>
      </ListItem>
      <ListItem>
        <ListItemAction tabIndex={-1}>Excluded</ListItemAction>
      </ListItem>
      <ListItem>
        <ListItemAction>Last</ListItemAction>
      </ListItem>
    </List>,
  );
  await userEvent.tab();
  await userEvent.keyboard("{ArrowDown}");
  await expect.element(page.getByRole("button", { name: "Last" })).toHaveFocus();
  await result.rerender(
    <List aria-label="Settings">
      <ListItem>
        <ListItemAction>First</ListItemAction>
      </ListItem>
      <ListItem>
        <ListItemAction tabIndex={-1}>Excluded</ListItemAction>
      </ListItem>
      <ListItem>
        <ListItemAction>Last</ListItemAction>
      </ListItem>
    </List>,
  );
  await userEvent.tab({ shift: true });
  await expect.element(page.getByRole("button", { name: "First" })).toHaveFocus();
});

function Selection({ mode }: { mode: "single" | "multiple" }) {
  const [selected, setSelected] = useState<Array<string>>(["dog"]);
  function changeSelection(value: string, next: boolean) {
    setSelected((previous) =>
      mode === "single"
        ? [value]
        : next
          ? [...previous, value]
          : previous.filter((key) => key !== value),
    );
  }
  return (
    <List selectionMode={mode} aria-label="Pets">
      <SelectableListItem
        selected={selected.includes("cat")}
        onSelectedChange={(next) => changeSelection("cat", next)}
        leading={<span aria-hidden="true">pets</span>}
      >
        Cat
      </SelectableListItem>
      <SelectableListItem
        selected={selected.includes("dog")}
        onSelectedChange={(next) => changeSelection("dog", next)}
        supporting="Friendly"
      >
        Dog
      </SelectableListItem>
      <SelectableListItem
        selected={selected.includes("rabbit")}
        onSelectedChange={(next) => changeSelection("rabbit", next)}
        disabled
      >
        Rabbit
      </SelectableListItem>
    </List>
  );
}

test("single selection starts at the selected option and uses keyboard selection", async () => {
  await page.render(<Selection mode="single" />);
  await userEvent.tab();
  await expect.element(page.getByRole("option", { name: "Dog Friendly" })).toHaveFocus();
  await userEvent.keyboard("{ArrowDown}");
  await expect.element(page.getByRole("option", { name: "Cat" })).toHaveFocus();
  await userEvent.keyboard(" ");
  await expect.element(page.getByRole("option", { name: "Cat", selected: true })).toBeVisible();
  await expect
    .element(page.getByRole("option", { name: "Dog Friendly", selected: false }))
    .toBeVisible();
  await userEvent.keyboard("d");
  await expect.element(page.getByRole("option", { name: "Dog Friendly" })).toHaveFocus();
  await userEvent.keyboard("c");
  // A fresh typeahead sequence matches the headline rather than the leading icon.
  await new Promise((resolve) => setTimeout(resolve, 550));
  await userEvent.keyboard("c");
  await expect.element(page.getByRole("option", { name: "Cat" })).toHaveFocus();
});

test("multiple selection toggles independently and disabled options cannot be selected", async () => {
  await page.render(<Selection mode="multiple" />);
  await page.getByRole("option", { name: "Cat" }).click();
  await expect.element(page.getByRole("option", { name: "Cat", selected: true })).toBeVisible();
  await expect
    .element(page.getByRole("option", { name: "Dog Friendly", selected: true }))
    .toBeVisible();
  await page.getByRole("option", { name: "Rabbit" }).click({ force: true });
  await expect.element(page.getByRole("option", { name: "Rabbit", selected: false })).toBeVisible();
  await userEvent.keyboard(" ");
  await expect.element(page.getByRole("option", { name: "Cat", selected: false })).toBeVisible();
});

test("disabled links remain discoverable without navigating", async () => {
  const navigate = vi.fn<() => void>();
  await page.render(
    <List keyboardNavigation aria-label="Resources">
      <ListItem>
        <ExternalLinkListItemAction href="https://example.com" aria-disabled onClick={navigate}>
          Unavailable resource
        </ExternalLinkListItemAction>
      </ListItem>
      <ListItem>
        <ListItemAction>Next</ListItemAction>
      </ListItem>
    </List>,
  );
  const link = page.getByRole("link", { name: "Unavailable resource" });
  await userEvent.tab();
  await expect.element(link).toHaveFocus();
  await expect.element(link).not.toHaveAttribute("href");
  await userEvent.keyboard("{Enter}");
  await link.click({ force: true });
  expect(navigate).not.toHaveBeenCalled();
  await userEvent.keyboard("{ArrowDown}");
  await expect.element(page.getByRole("button", { name: "Next" })).toHaveFocus();
});

test("external links retain native link behavior", async () => {
  const navigate = vi.fn<React.MouseEventHandler<HTMLAnchorElement>>((event) =>
    event.preventDefault(),
  );
  await page.render(
    <List keyboardNavigation aria-label="Resources">
      <ListItem supporting="Read the specifications">
        <ExternalLinkListItemAction href="https://example.com/specs" onClick={navigate}>
          Specifications
        </ExternalLinkListItemAction>
      </ListItem>
    </List>,
  );
  const link = page.getByRole("link", { name: "Specifications" });
  await expect.element(link).toHaveAttribute("href", "https://example.com/specs");
  await userEvent.tab();
  await userEvent.keyboard(" ");
  expect(navigate).not.toHaveBeenCalled();
  await userEvent.keyboard("{Enter}");
  expect(navigate).toHaveBeenCalledOnce();
});

test("internal links navigate with the router", async () => {
  const rootRoute = createRootRoute({
    component: () => (
      <List aria-label="Navigation">
        <ListItem>
          <InternalLinkListItemAction to="/{-$tab}" hash="list">
            Open calendar
          </InternalLinkListItemAction>
        </ListItem>
      </List>
    ),
  });
  const indexRoute = createRoute({ getParentRoute: () => rootRoute, path: "/" });
  const history = createMemoryHistory({ initialEntries: ["/"] });
  const router = createRouter({ routeTree: rootRoute.addChildren([indexRoute]), history });
  await router.load();
  await page.render(<RouterProvider router={router} />);
  await page.getByRole("link", { name: "Open calendar" }).click();
  await expect.poll(() => router.state.location.hash).toBe("list");
});
