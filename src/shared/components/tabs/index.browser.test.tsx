import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router";
import { act, Suspense, use, useState } from "react";
import { expect, test, vi } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";
import { WebHaptics } from "web-haptics";

import { NavigationRailLayout } from "#/shared/components/navigation-rail";

import {
  ExternalLinkTab,
  InternalLinkTab,
  Tab,
  TabList,
  TabNav,
  TabPanel,
  TabPanels,
  Tabs,
} from "./index";
import type { TabsProps } from "./index";

type DemoProps = Pick<TabsProps, "onValueChange"> & {
  disabled?: boolean;
  orientation?: "horizontal" | "vertical";
  dir?: "ltr" | "rtl";
};

interface ControlledProps {
  value: string;
}

interface DeferredContentProps {
  promise: Promise<string>;
}

function DeferredContent({ promise }: DeferredContentProps) {
  return <p>{use(promise)}</p>;
}

function Demo({ disabled = false, orientation = "horizontal", dir, onValueChange }: DemoProps) {
  return (
    <Tabs defaultValue="calendar" dir={dir} onValueChange={onValueChange}>
      <TabList aria-label="Explore" orientation={orientation}>
        <Tab value="calendar">Calendar</Tab>
        <Tab value="live" disabled={disabled}>
          Live
        </Tab>
        <Tab value="archive">Archive</Tab>
      </TabList>
      <TabPanels>
        <TabPanel value="calendar">Upcoming releases</TabPanel>
        <TabPanel value="live">Open group buys</TabPanel>
        <TabPanel value="archive">Previous sets</TabPanel>
      </TabPanels>
    </Tabs>
  );
}

test("routed tab content fills the page above the footer and long content remains scrollable", async () => {
  await page.viewport(375, 667);
  const result = await page.render(
    <NavigationRailLayout
      navigation={<nav aria-label="Main navigation" />}
      header={<header>Page header</header>}
      footer={<footer>Page footer</footer>}
    >
      <TabPanels>
        <div>Route content</div>
      </TabPanels>
    </NavigationRailLayout>,
  );
  const main = page.getByRole("main").element();
  const routePanel = page.getByText("Route content").element().parentElement;
  if (!routePanel) throw new Error("Route content has no panel.");
  const mainBounds = main.getBoundingClientRect();
  const panelBounds = routePanel.getBoundingClientRect();
  expect(panelBounds.height).toBeCloseTo(
    mainBounds.height - 2 * (panelBounds.top - mainBounds.top),
  );

  await result.rerender(
    <NavigationRailLayout
      navigation={<nav aria-label="Main navigation" />}
      header={<header>Page header</header>}
      footer={<footer>Page footer</footer>}
    >
      <TabPanels>
        <div style={{ blockSize: 1200 }}>Long route content</div>
      </TabPanels>
    </NavigationRailLayout>,
  );
  const footer = page.getByText("Page footer").element();
  footer.scrollIntoView();
  expect(footer.getBoundingClientRect().bottom).toBeLessThanOrEqual(window.innerHeight);
  expect(page.getByText("Long route content").element().getBoundingClientRect().height).toBe(1200);
});

test("the selected local panel fills the space in a flexible tab layout", async () => {
  await page.render(
    <Tabs
      defaultValue="calendar"
      style={{ display: "flex", flexDirection: "column", blockSize: 400 }}
    >
      <TabList aria-label="Explore">
        <Tab value="calendar">Calendar</Tab>
        <Tab value="live">Live</Tab>
      </TabList>
      <TabPanels>
        <TabPanel value="calendar">Upcoming releases</TabPanel>
        <TabPanel value="live">Open group buys</TabPanel>
      </TabPanels>
    </Tabs>,
  );
  const list = page.getByRole("tablist", { name: "Explore" }).element();
  const panel = page.getByRole("tabpanel", { name: "Calendar" }).element();
  expect(panel.getBoundingClientRect().height).toBeGreaterThan(300);
  expect(panel.getBoundingClientRect().bottom).toBeCloseTo(
    list.parentElement?.getBoundingClientRect().bottom ?? 0,
  );

  await page.getByRole("tab", { name: "Live" }).click();
  const nextPanelLocator = page.getByRole("tabpanel", { name: "Live" });
  await expect.element(nextPanelLocator).toBeVisible();
  const nextPanel = nextPanelLocator.element();
  await expect
    .poll(
      () =>
        nextPanel.getBoundingClientRect().bottom -
        (list.parentElement?.getBoundingClientRect().bottom ?? 0),
    )
    .toBeCloseTo(0);
});

test("arrows move focus without selecting, skip disabled tabs, and keep one tab stop", async () => {
  const changed = vi.fn<NonNullable<TabsProps["onValueChange"]>>();
  await page.render(<Demo disabled onValueChange={changed} />);
  const calendar = page.getByRole("tab", { name: "Calendar", exact: true });
  const archive = page.getByRole("tab", { name: "Archive", exact: true });
  await userEvent.tab();
  await expect.element(calendar).toHaveFocus();
  await userEvent.keyboard("{ArrowRight}");
  await expect.element(archive).toHaveFocus();
  await expect.element(calendar).toHaveAttribute("aria-selected", "true");
  expect(changed).not.toHaveBeenCalled();
  await userEvent.tab();
  await expect.element(page.getByRole("tabpanel", { name: "Calendar" })).toHaveFocus();
  await userEvent.tab({ shift: true });
  await expect.element(calendar).toHaveFocus();
  await userEvent.keyboard("{ArrowRight} ");
  await expect.element(archive).toHaveAttribute("aria-selected", "true");
  await expect
    .element(page.getByRole("tabpanel", { name: "Archive" }))
    .toHaveTextContent("Previous sets");
  await expect.element(page.getByRole("tabpanel", { name: "Calendar" })).not.toBeInTheDocument();
  await userEvent.tab();
  await expect.element(page.getByRole("tabpanel", { name: "Archive" })).toHaveFocus();
  await userEvent.tab({ shift: true });
  await expect.element(archive).toHaveFocus();
  await userEvent.keyboard("{ArrowRight}");
  await expect.element(calendar).toHaveFocus();
  await userEvent.keyboard("{Enter}");
  await userEvent.keyboard("{End}");
  await expect.element(archive).toHaveFocus();
  await userEvent.keyboard("{Home}");
  await expect.element(calendar).toHaveFocus();
  expect(changed.mock.calls).toEqualSequence(["archive"], ["calendar"]);
});

test("local tab panels retain and update their forwarded ref", async () => {
  const firstRef = vi.fn<(element: HTMLDivElement | null) => void>();
  const secondRef = vi.fn<(element: HTMLDivElement | null) => void>();
  function renderTabs(ref: typeof firstRef) {
    return (
      <Tabs defaultValue="calendar">
        <TabList aria-label="Explore">
          <Tab value="calendar">Calendar</Tab>
          <Tab value="live">Live</Tab>
        </TabList>
        <TabPanels ref={ref}>
          <TabPanel value="calendar">Upcoming releases</TabPanel>
          <TabPanel value="live">Open group buys</TabPanel>
        </TabPanels>
      </Tabs>
    );
  }
  const result = await page.render(renderTabs(firstRef));
  const panels = page.getByRole("tabpanel", { name: "Calendar" }).element().parentElement;
  expect(firstRef).toHaveBeenCalledExactlyOnceWith(panels);

  await page.getByRole("tab", { name: "Live" }).click();
  await expect.element(page.getByRole("tabpanel", { name: "Live" })).toBeVisible();
  expect(firstRef).toHaveBeenCalledOnce();

  await result.rerender(renderTabs(secondRef));
  expect(firstRef).toHaveBeenLastCalledWith(null);
  expect(secondRef).toHaveBeenCalledExactlyOnceWith(panels);
  await result.rerender(<></>);
  expect(secondRef).toHaveBeenLastCalledWith(null);
});

test("horizontal tab offset is present only when the tab strip overflows", async () => {
  await page.viewport(360, 800);
  await page.render(
    <Tabs defaultValue="one">
      <TabList aria-label="Overflowing tabs">
        {["One", "Two", "Three", "Four", "Five", "Six"].map((label) => (
          <Tab key={label} value={label.toLowerCase()}>
            {label}
          </Tab>
        ))}
      </TabList>
      <TabPanels>
        {["One", "Two", "Three", "Four", "Five", "Six"].map((label) => (
          <TabPanel key={label} value={label.toLowerCase()}>
            {label} content
          </TabPanel>
        ))}
      </TabPanels>
    </Tabs>,
  );

  const list = page.getByRole("tablist", { name: "Overflowing tabs" });
  await expect.element(list).toHaveAttribute("data-scrollable");

  await page.viewport(1200, 800);
  await expect.element(list).not.toHaveAttribute("data-scrollable");
});

test("horizontal arrows follow RTL and vertical arrows follow the list orientation", async () => {
  const screen = await page.render(<Demo dir="rtl" />);
  await userEvent.tab();
  await userEvent.keyboard("{ArrowLeft}");
  await expect.element(page.getByRole("tab", { name: "Live" })).toHaveFocus();
  await userEvent.keyboard("{ArrowRight}");
  await expect.element(page.getByRole("tab", { name: "Calendar", exact: true })).toHaveFocus();
  await screen.rerender(<Demo orientation="vertical" />);
  await userEvent.keyboard("{ArrowDown}");
  await expect.element(page.getByRole("tab", { name: "Live" })).toHaveFocus();
  await userEvent.keyboard("{Enter}");
  await expect
    .element(page.getByRole("tabpanel", { name: "Live" }))
    .toHaveTextContent("Open group buys");
  await userEvent.keyboard("{ArrowUp}");
  await expect.element(page.getByRole("tab", { name: "Calendar", exact: true })).toHaveFocus();
});

test("controlled selection waits for the parent and preserves mounted panel content", async () => {
  const changed = vi.fn<NonNullable<TabsProps["onValueChange"]>>();
  function Controlled({ value }: ControlledProps) {
    return (
      <Tabs value={value} onValueChange={changed}>
        <TabList aria-label="Details">
          <Tab value="details">Details</Tab>
          <Tab value="notes">Notes</Tab>
        </TabList>
        <TabPanels>
          <TabPanel value="details">
            <label>
              Draft
              <input defaultValue="My draft" />
            </label>
          </TabPanel>
          <TabPanel value="notes">Saved notes</TabPanel>
        </TabPanels>
      </Tabs>
    );
  }
  const screen = await page.render(<Controlled value="details" />);
  await page.getByRole("textbox", { name: "Draft" }).fill("Keep this draft");
  await page.getByRole("tab", { name: "Notes" }).click();
  expect(changed).toHaveBeenCalledExactlyOnceWith("notes");
  await expect.element(page.getByRole("tabpanel", { name: "Details" })).toBeVisible();
  await screen.rerender(<Controlled value="notes" />);
  await expect.element(page.getByRole("tabpanel", { name: "Notes" })).toBeVisible();
  await screen.rerender(<Controlled value="details" />);
  await expect.element(page.getByRole("textbox", { name: "Draft" })).toHaveValue("Keep this draft");
});

test("rapid selection changes keep the latest panel and leave the tab strip usable", async () => {
  using transitions = Element.prototype.startViewTransition
    ? vi.spyOn(Element.prototype, "startViewTransition")
    : undefined;
  const changed = vi.fn<NonNullable<TabsProps["onValueChange"]>>();
  await page.render(<Demo onValueChange={changed} />);
  await page.getByRole("tab", { name: "Calendar", exact: true }).click();
  await userEvent.keyboard("{ArrowRight}{Enter}{ArrowLeft}{Enter}{End}{Enter}{Home}{Enter}");
  const finished = transitions?.mock.results.map((result) => result.value.finished) ?? [];
  await Promise.all(finished);
  const calendar = page.getByRole("tab", { name: "Calendar", exact: true });
  await expect.element(calendar).toHaveFocus();
  await expect.element(calendar).toHaveAttribute("aria-selected", "true");
  await expect.element(page.getByRole("tabpanel", { name: "Calendar" })).toBeVisible();
  expect(changed.mock.calls).toEqualSequence(["live"], ["calendar"], ["archive"], ["calendar"]);
});

function PanelActionDemo() {
  const [value, setValue] = useState("details");
  return (
    <Tabs value={value} onValueChange={setValue}>
      <TabList aria-label="Set details">
        <Tab value="details">Details</Tab>
        <Tab value="notes">Notes</Tab>
      </TabList>
      <TabPanels>
        <TabPanel value="details">
          <button type="button" onClick={() => setValue("notes")}>
            Read notes
          </button>
        </TabPanel>
        <TabPanel value="notes">Saved notes</TabPanel>
      </TabPanels>
    </Tabs>
  );
}

test("advancing from inside a panel restores focus to the selected tab", async () => {
  await page.render(<PanelActionDemo />);
  await page.getByRole("button", { name: "Read notes" }).click();
  await expect.element(page.getByRole("tabpanel", { name: "Notes" })).toBeVisible();
  await expect.element(page.getByRole("tab", { name: "Notes" })).toHaveFocus();
});

test("disabled and cancelled actions cannot change selection, including after availability changes", async () => {
  const changed = vi.fn<NonNullable<TabsProps["onValueChange"]>>();
  const screen = await page.render(
    <Tabs defaultValue="missing" onValueChange={changed}>
      <TabList aria-label="Details">
        <Tab value="details" disabled>
          Details
        </Tab>
        <Tab value="notes" aria-disabled>
          Notes
        </Tab>
        <Tab value="archive" onClick={(event) => event.preventDefault()}>
          Archive
        </Tab>
      </TabList>
      <TabPanel value="archive">Archived content</TabPanel>
    </Tabs>,
  );
  await userEvent.tab();
  await expect.element(page.getByRole("tab", { name: "Archive" })).toHaveFocus();
  await page.getByRole("tab", { name: "Notes" }).click({ force: true });
  await page.getByRole("tab", { name: "Archive" }).click();
  await userEvent.keyboard("{Enter}");
  expect(changed).not.toHaveBeenCalled();
  await screen.rerender(<Demo disabled />);
  await page.getByRole("tab", { name: "Calendar", exact: true }).click();
  await expect.element(page.getByRole("tab", { name: "Calendar", exact: true })).toHaveFocus();
  await screen.rerender(<Demo />);
  await userEvent.keyboard("{ArrowRight}");
  await expect.element(page.getByRole("tab", { name: "Live" })).toHaveFocus();
  await userEvent.keyboard("{Enter}");
  await expect.element(page.getByRole("tabpanel", { name: "Live" })).toBeVisible();
});

test("navigation tabs retain link semantics and block disabled destinations", async () => {
  using triggerHaptic = vi.spyOn(WebHaptics.prototype, "trigger").mockResolvedValue();
  const activate = vi.fn<() => void>();
  await page.render(
    <TabNav aria-label="Explore views">
      <ExternalLinkTab
        href="#calendar"
        onClick={(event) => {
          event.preventDefault();
          activate();
        }}
      >
        Calendar
      </ExternalLinkTab>
      <ExternalLinkTab href="#live" aria-disabled onClick={activate} onAuxClick={activate}>
        Live
      </ExternalLinkTab>
    </TabNav>,
  );
  await expect.element(page.getByRole("navigation", { name: "Explore views" })).toBeVisible();
  await expect.element(page.getByRole("tablist")).not.toBeInTheDocument();
  await page.getByRole("link", { name: "Calendar" }).click();
  expect(activate).toHaveBeenCalledOnce();
  expect(triggerHaptic).not.toHaveBeenCalled();
  const live = page.getByRole("link", { name: "Live" });
  await live.click({ force: true });
  await live.click({ button: "middle", force: true });
  expect(activate).toHaveBeenCalledOnce();
});

test("internal navigation tabs respect caller cancellation before router interception", async () => {
  using triggerHaptic = vi.spyOn(WebHaptics.prototype, "trigger").mockResolvedValue();
  const rootRoute = createRootRoute({
    component: () => (
      <TabNav aria-label="Explore views">
        <InternalLinkTab
          to="/{-$tab}"
          params={{ tab: "archive" }}
          onClick={(event) => event.preventDefault()}
        >
          Cancelled
        </InternalLinkTab>
        <InternalLinkTab to="/{-$tab}" params={{ tab: "archive" }}>
          Archive
        </InternalLinkTab>
      </TabNav>
    ),
  });
  const homeRoute = createRoute({ getParentRoute: () => rootRoute, path: "/" });
  const targetRoute = createRoute({ getParentRoute: () => rootRoute, path: "/{-$tab}" });
  const router = createRouter({
    routeTree: rootRoute.addChildren([homeRoute, targetRoute]),
    history: createMemoryHistory({ initialEntries: ["/"] }),
  });
  await router.load();
  await page.render(<RouterProvider router={router} />);

  await page.getByRole("link", { name: "Cancelled" }).click();
  expect(router.state.location.pathname).toBe("/");
  expect(triggerHaptic).not.toHaveBeenCalled();

  await page.getByRole("link", { name: "Archive" }).click();
  await expect.poll(() => router.state.location.pathname).toBe("/archive");
  expect(triggerHaptic).toHaveBeenCalledExactlyOnceWith("selection");
});

test("suspension stays in its local panel and does not block switching tabs", async () => {
  const { promise, resolve } = Promise.withResolvers<string>();
  await page.render(
    <Suspense fallback={<p>Whole screen loading</p>}>
      <Tabs defaultValue="calendar">
        <TabList aria-label="Explore">
          <Tab value="calendar">Calendar</Tab>
          <Tab value="live">Live</Tab>
        </TabList>
        <TabPanels>
          <TabPanel value="calendar">Upcoming releases</TabPanel>
          <TabPanel value="live">
            <DeferredContent promise={promise} />
          </TabPanel>
        </TabPanels>
      </Tabs>
    </Suspense>,
  );
  await expect
    .element(page.getByRole("tabpanel", { name: "Calendar" }))
    .toHaveTextContent("Upcoming releases");
  await expect.element(page.getByRole("progressbar")).not.toBeInTheDocument();
  await page.getByRole("tab", { name: "Live" }).click();
  await expect.element(page.getByRole("progressbar", { name: "Loading tab" })).toBeVisible();
  await expect.element(page.getByText("Whole screen loading")).not.toBeInTheDocument();
  await page.getByRole("tab", { name: "Calendar", exact: true }).click();
  await expect.element(page.getByRole("tabpanel", { name: "Calendar" })).toBeVisible();
  await act(async () => {
    resolve("Open group buys");
    await promise;
  });
  await page.getByRole("tab", { name: "Live" }).click();
  await expect
    .element(page.getByRole("tabpanel", { name: "Live" }))
    .toHaveTextContent("Open group buys");
  await expect.element(page.getByRole("progressbar")).not.toBeInTheDocument();
});

test("routed panel suspension keeps its navigation and surrounding controls available", async () => {
  const { promise, resolve } = Promise.withResolvers<string>();
  const activate = vi.fn<() => void>();
  await page.render(
    <Suspense fallback={<p>Whole screen loading</p>}>
      <TabNav aria-label="Explore views" panelId="explore-content">
        <ExternalLinkTab href="#calendar" aria-current="page">
          Calendar
        </ExternalLinkTab>
      </TabNav>
      <TabPanels id="explore-content">
        <DeferredContent promise={promise} />
      </TabPanels>
      <button type="button" onClick={activate}>
        Outside action
      </button>
    </Suspense>,
  );
  await expect.element(page.getByRole("progressbar", { name: "Loading tab" })).toBeVisible();
  await expect.element(page.getByRole("navigation", { name: "Explore views" })).toBeVisible();
  await expect.element(page.getByText("Whole screen loading")).not.toBeInTheDocument();
  await page.getByRole("button", { name: "Outside action" }).click();
  expect(activate).toHaveBeenCalledOnce();
  await act(async () => {
    resolve("Upcoming releases");
    await promise;
  });
  await expect.element(page.getByText("Upcoming releases")).toBeVisible();
  await expect.element(page.getByRole("progressbar")).not.toBeInTheDocument();
});

test("selection haptics fire only when the selected tab changes", async () => {
  using triggerHaptic = vi.spyOn(WebHaptics.prototype, "trigger").mockResolvedValue();
  await page.render(<Demo />);
  const live = page.getByRole("tab", { name: "Live" });
  await live.click();
  await live.click();
  expect(triggerHaptic).toHaveBeenCalledExactlyOnceWith("selection");
  await userEvent.keyboard("{ArrowRight}");
  await expect.element(page.getByRole("tab", { name: "Archive" })).toHaveFocus();
  expect(triggerHaptic).toHaveBeenCalledTimes(1);
  await userEvent.keyboard("{Enter}");
  expect(triggerHaptic).toHaveBeenCalledTimes(2);
});
