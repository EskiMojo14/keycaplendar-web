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

import { IconButton } from "#/shared/components/buttons/icon-button";
import { Checkbox } from "#/shared/components/checkbox";
import { RadioButton } from "#/shared/components/radio-button";
import { Switch } from "#/shared/components/switch";
import { MdSymbol } from "#/shared/components/symbol";
import { TopAppBar } from "#/shared/components/top-app-bar";

import {
  ExpandableListItem,
  ExternalLinkListItemAction,
  InternalLinkListItemAction,
  List,
  ListItem,
  ListItemAction,
  ListItemLabel,
  SelectableListItem,
} from ".";

test("expandable items reveal independently actionable nested rows", async () => {
  const open = vi.fn<() => void>();
  await page.render(
    <List keyboardNavigation aria-label="Projects">
      <ExpandableListItem headline="Design">
        <List keyboardNavigation aria-label="Design projects">
          <ListItem>
            <ListItemAction onClick={open}>Research</ListItemAction>
          </ListItem>
          <ListItem>
            <ListItemAction>Prototypes</ListItemAction>
          </ListItem>
        </List>
      </ExpandableListItem>
      <ListItem>
        <ListItemAction>Archive</ListItemAction>
      </ListItem>
    </List>,
  );
  const disclosure = page.getByText("Design", { exact: true });
  // Playwright does not expose native summary as a button in its role locator.
  const details = disclosure.element().closest("details");
  if (!details) throw new Error("Missing disclosure");
  expect(details.open).toBe(false);
  await expect.element(page.getByText("Research")).not.toBeVisible();
  await userEvent.tab();
  expect(document.activeElement).toBe(disclosure.element().closest("summary"));
  await userEvent.keyboard("{Enter}");
  expect(details.open).toBe(true);
  await userEvent.tab();
  await expect.element(page.getByRole("button", { name: "Research" })).toHaveFocus();
  await userEvent.keyboard("{ArrowDown}");
  await expect.element(page.getByRole("button", { name: "Prototypes" })).toHaveFocus();
  await page.getByRole("button", { name: "Research" }).click();
  expect(open).toHaveBeenCalledOnce();
  expect(details.open).toBe(true);
  await disclosure.click();
  expect(details.open).toBe(false);
  await expect.element(page.getByText("Research")).not.toBeVisible();
  await userEvent.keyboard(" ");
  expect(details.open).toBe(true);
});

test("a nested disclosure remains independent of its parent", async () => {
  await page.render(
    <List aria-label="Projects">
      <ExpandableListItem headline="Design" open>
        <List aria-label="Design projects">
          <ExpandableListItem headline="Research">
            <List aria-label="Research projects">
              <ListItem>Interviews</ListItem>
            </List>
          </ExpandableListItem>
        </List>
      </ExpandableListItem>
    </List>,
  );
  await page.getByText("Research", { exact: true }).click();
  await expect.element(page.getByText("Interviews")).toBeVisible();
  await page.getByText("Design", { exact: true }).click();
  await expect.element(page.getByText("Interviews")).not.toBeVisible();
  await page.getByText("Design", { exact: true }).click();
  await expect.element(page.getByText("Interviews")).toBeVisible();
});

test("an expandable row's trailing action is independent and precedes its content in tab order", async () => {
  const action = vi.fn<() => void>();
  await page.render(
    <List keyboardNavigation aria-label="Projects">
      <ExpandableListItem
        headline="Design"
        supporting="Due Friday"
        trailingAction={<button onClick={action}>Details</button>}
      >
        <button>Research</button>
      </ExpandableListItem>
    </List>,
  );
  await page.getByRole("button", { name: "Details" }).click();
  expect(action).toHaveBeenCalledOnce();
  await expect.element(page.getByText("Research")).not.toBeVisible();
  await page.getByText("Design", { exact: true }).click();
  await expect.element(page.getByText("Research")).toBeVisible();
  await userEvent.tab();
  await expect.element(page.getByRole("button", { name: "Details" })).toHaveFocus();
  await userEvent.tab();
  await expect.element(page.getByRole("button", { name: "Research" })).toHaveFocus();
  await userEvent.keyboard("{ArrowDown}");
  await expect.element(page.getByRole("button", { name: "Research" })).toHaveFocus();
});

test("a sticky app bar remains clickable as an expandable action scrolls underneath it", async () => {
  const barAction = vi.fn<() => void>();
  const rowAction = vi.fn<() => void>();
  await page.render(
    <section aria-label="Scrollable page" style={{ width: 320, height: 200, overflow: "auto" }}>
      <TopAppBar
        title="Projects"
        actions={
          <>
            <IconButton
              aria-label="Settings"
              icon={<MdSymbol>settings</MdSymbol>}
              onClick={barAction}
            />
            <IconButton aria-label="Account" icon={<MdSymbol>account_circle</MdSymbol>} />
          </>
        }
      />
      <List aria-label="Projects" style={{ minHeight: 500 }}>
        <ExpandableListItem
          headline="Design"
          trailingAction={
            <IconButton
              aria-label="Edit project"
              icon={<MdSymbol>edit</MdSymbol>}
              onClick={rowAction}
            />
          }
        >
          <List aria-label="Design projects">
            <ListItem>Research</ListItem>
          </List>
        </ExpandableListItem>
      </List>
    </section>,
  );
  const scroller = page.getByRole("region", { name: "Scrollable page" }).element();
  scroller.scrollTop = 55;
  const settings = page.getByRole("button", { name: "Settings" }).element();
  const edit = page.getByRole("button", { name: "Edit project" }).element();
  const barRect = settings.getBoundingClientRect();
  const rowRect = edit.getBoundingClientRect();
  const left = Math.max(barRect.left, rowRect.left);
  const right = Math.min(barRect.right, rowRect.right);
  const top = Math.max(barRect.top, rowRect.top);
  const bottom = Math.min(barRect.bottom, rowRect.bottom);
  expect(right).toBeGreaterThan(left);
  expect(bottom).toBeGreaterThan(top);
  const hit = document.elementFromPoint((left + right) / 2, (top + bottom) / 2);
  expect(settings.contains(hit)).toBe(true);
  await page.getByRole("button", { name: "Settings" }).click();
  expect(barAction).toHaveBeenCalledOnce();
  expect(rowAction).not.toHaveBeenCalled();
});

test("closing an expandable row with a trailing action restores focus from its content", async () => {
  const result = await page.render(
    <List aria-label="Projects">
      <ExpandableListItem headline="Design" open trailingAction={<button>Details</button>}>
        <button>Research</button>
      </ExpandableListItem>
    </List>,
  );
  await page.getByRole("button", { name: "Research" }).click();
  await result.rerender(
    <List aria-label="Projects">
      <ExpandableListItem headline="Design" open={false} trailingAction={<button>Details</button>}>
        <button>Research</button>
      </ExpandableListItem>
    </List>,
  );
  const summary = page.getByText("Design", { exact: true }).element().closest("summary");
  await expect.poll(() => document.activeElement).toBe(summary);
});

test("expanded controls keep their own tab order in a roving action list", async () => {
  await page.render(
    <List keyboardNavigation aria-label="Settings">
      <ExpandableListItem headline="Advanced">
        <button>First setting</button>
        <button>Second setting</button>
      </ExpandableListItem>
      <ListItem>
        <ListItemAction>Other settings</ListItemAction>
      </ListItem>
    </List>,
  );
  await userEvent.tab();
  await userEvent.keyboard("{Enter}");
  await userEvent.tab();
  await expect.element(page.getByRole("button", { name: "First setting" })).toHaveFocus();
  await userEvent.tab();
  await expect.element(page.getByRole("button", { name: "Second setting" })).toHaveFocus();
  await userEvent.keyboard("{ArrowDown}");
  await expect.element(page.getByRole("button", { name: "Second setting" })).toHaveFocus();
  await userEvent.tab();
  await expect.element(page.getByRole("button", { name: "Other settings" })).toHaveFocus();
});

test("closing an item externally restores focus from its hidden content", async () => {
  const contents = (
    <List aria-label="Projects">
      <ListItem>
        <ListItemAction>Research</ListItemAction>
      </ListItem>
    </List>
  );
  const result = await page.render(
    <List aria-label="Folders">
      <ExpandableListItem headline="Design" open>
        {contents}
      </ExpandableListItem>
    </List>,
  );
  await page.getByRole("button", { name: "Research" }).click();
  await result.rerender(
    <List aria-label="Folders">
      <ExpandableListItem headline="Design" open={false}>
        {contents}
      </ExpandableListItem>
    </List>,
  );
  const summary = page.getByText("Design", { exact: true }).element().closest("summary");
  await expect.poll(() => document.activeElement).toBe(summary);
});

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

test("a labeled row toggles its switch by pointer and keyboard", async () => {
  const onCheckedChange = vi.fn<(checked: boolean) => void>();
  await page.render(
    <List keyboardNavigation aria-label="Settings">
      <ListItem
        supporting="Connect nearby devices"
        trailing={
          <Switch
            id="bluetooth"
            aria-labelledby="bluetooth-label"
            onCheckedChange={onCheckedChange}
          />
        }
      >
        <ListItemLabel id="bluetooth-label" htmlFor="bluetooth">
          Bluetooth
        </ListItemLabel>
      </ListItem>
    </List>,
  );
  const control = page.getByRole("switch", { name: "Bluetooth" });
  await userEvent.tab();
  await expect.element(control).toHaveFocus();
  await page.getByRole("listitem").click();
  await expect.element(control).toBeChecked();
  expect(onCheckedChange).toHaveBeenCalledOnce();
  await control.click();
  await expect.element(control).not.toBeChecked();
  await userEvent.keyboard(" ");
  await expect.element(control).toBeChecked();
  expect(onCheckedChange).toHaveBeenCalledTimes(3);
});

test("a labeled row respects disabled controls and independent actions", async () => {
  const onCheckedChange = vi.fn<(checked: boolean) => void>();
  const more = vi.fn<() => void>();
  await page.render(
    <List aria-label="Settings">
      <ListItem
        leading={<button onClick={more}>More details</button>}
        trailing={
          <Switch
            id="disabled-bluetooth"
            aria-labelledby="disabled-bluetooth-label"
            disabled
            onCheckedChange={onCheckedChange}
          />
        }
      >
        <ListItemLabel id="disabled-bluetooth-label" htmlFor="disabled-bluetooth">
          Bluetooth
        </ListItemLabel>
      </ListItem>
    </List>,
  );
  await page.getByRole("listitem").click();
  await page.getByRole("button", { name: "More details" }).click();
  await expect.element(page.getByRole("switch", { name: "Bluetooth" })).not.toBeChecked();
  expect(onCheckedChange).not.toHaveBeenCalled();
  expect(more).toHaveBeenCalledOnce();
});

test("a row label names and activates a Material checkbox", async () => {
  await page.render(
    <List keyboardNavigation aria-label="Settings">
      <ListItem trailing={<Checkbox id="notifications" aria-labelledby="notifications-label" />}>
        <ListItemLabel id="notifications-label" htmlFor="notifications">
          Notifications
        </ListItemLabel>
      </ListItem>
    </List>,
  );
  const control = page.getByRole("checkbox", { name: "Notifications" });
  await userEvent.tab();
  await expect.element(control).toHaveFocus();
  await userEvent.keyboard(" ");
  await expect.element(control).toBeChecked();
  await page.getByRole("listitem").click();
  await expect.element(control).not.toBeChecked();
});

test("radio rows keep native Tab entry and arrow-key selection with list keyboard navigation", async () => {
  await page.render(
    <fieldset>
      <legend>Delivery speed</legend>
      <List keyboardNavigation aria-label="Delivery options">
        <ListItem
          leading={
            <RadioButton
              id="standard"
              name="delivery"
              value="standard"
              aria-labelledby="standard-label"
            />
          }
        >
          <ListItemLabel id="standard-label" htmlFor="standard">
            Standard delivery
          </ListItemLabel>
        </ListItem>
        <ListItem
          leading={
            <RadioButton
              id="express"
              name="delivery"
              value="express"
              defaultChecked
              aria-labelledby="express-label"
            />
          }
        >
          <ListItemLabel id="express-label" htmlFor="express">
            Express delivery
          </ListItemLabel>
        </ListItem>
      </List>
      <button type="button">Continue</button>
    </fieldset>,
  );
  const standard = page.getByRole("radio", { name: "Standard delivery" });
  const express = page.getByRole("radio", { name: "Express delivery" });

  await userEvent.tab();
  await expect.element(express).toHaveFocus();
  await userEvent.keyboard("{ArrowUp}");
  await expect.element(standard).toHaveFocus();
  await expect.element(standard).toBeChecked();
  await page.getByText("Express delivery").click();
  await expect.element(express).toBeChecked();
  await userEvent.tab();
  await expect.element(page.getByRole("button", { name: "Continue" })).toHaveFocus();
});

test("arrow navigation from another list control enters a radio group at its checked option", async () => {
  await page.render(
    <List keyboardNavigation aria-label="Delivery options">
      <ListItem>
        <ListItemAction>Preview dates</ListItemAction>
      </ListItem>
      <ListItem trailing={<RadioButton name="delivery" value="standard" aria-label="Standard" />}>
        3 to 5 working days
      </ListItem>
      <ListItem
        trailing={
          <RadioButton name="delivery" value="express" aria-label="Express" defaultChecked />
        }
      >
        Next working day
      </ListItem>
    </List>,
  );
  await userEvent.tab();
  await expect.element(page.getByRole("button", { name: "Preview dates" })).toHaveFocus();
  await userEvent.keyboard("{ArrowDown}");
  await expect.element(page.getByRole("radio", { name: "Express" })).toHaveFocus();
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
  await userEvent.keyboard("{ArrowRight}");
  await expect.element(page.getByRole("option", { name: "Cat" })).toHaveFocus();
  await userEvent.keyboard("{Enter}");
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

test("tabbing back to the list focuses the selected option, not the last browsed option", async () => {
  await page.render(
    <>
      <Selection mode="single" />
      <button type="button">Continue</button>
    </>,
  );
  await userEvent.tab();
  await expect.element(page.getByRole("option", { name: "Dog Friendly" })).toHaveFocus();
  await userEvent.keyboard("{ArrowLeft}");
  await expect.element(page.getByRole("option", { name: "Cat" })).toHaveFocus();
  await userEvent.tab();
  await expect.element(page.getByRole("button", { name: "Continue" })).toHaveFocus();
  await userEvent.tab({ shift: true });
  await expect.element(page.getByRole("option", { name: "Dog Friendly" })).toHaveFocus();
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
