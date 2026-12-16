import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  getRouteApi,
  Outlet,
  RouterProvider,
} from "@tanstack/react-router";
import { use, useState } from "react";
import { expect, fn, waitFor } from "storybook/test";

import { Button } from "#/shared/components/buttons/button";
import {
  ExternalLinkNavigationItem,
  NavigationRail,
  NavigationRailLayout,
} from "#/shared/components/navigation-rail";
import { MdSymbol } from "#/shared/components/symbol";
import preview from "#storybook/preview";

import { InternalLinkTab, Tab, TabList, TabNav, TabPanel, TabPanels, Tabs } from ".";
import type { TabListProps, TabsProps } from ".";
import { setupTabNavigationTransitions } from "./transitions";

import "./stories.css";

const exploreRouteApi = getRouteApi("/(keysets)/(explore)/{-$tab}");

const destinations = [
  {
    value: "calendar",
    label: "Calendar",
    icon: "calendar_month",
    content: "Upcoming group buys and releases.",
  },
  { value: "live", label: "Live", icon: "store", content: "Group buys that are open now." },
  { value: "archive", label: "Archive", icon: "history", content: "Explore past keycap sets." },
] as const;

interface TabsDemoProps extends Pick<TabsProps, "variant" | "responsive" | "onValueChange"> {
  icons?: boolean;
  disabled?: boolean;
  longLabels?: boolean;
  orientation?: TabListProps["orientation"];
}

interface NavigationDemoProps {
  shell?: boolean;
  initialPath?: string;
}

function TabsDemo({
  variant,
  responsive,
  onValueChange,
  icons,
  disabled,
  longLabels,
  orientation = "horizontal",
}: TabsDemoProps) {
  return (
    <Tabs
      className="tabs-story"
      defaultValue="calendar"
      variant={variant}
      responsive={responsive}
      onValueChange={onValueChange}
      data-orientation={orientation}
    >
      <TabList aria-label="Explore keycap sets" orientation={orientation}>
        {destinations.map((destination) => (
          <Tab
            key={destination.value}
            value={destination.value}
            icon={icons ? <MdSymbol>{destination.icon}</MdSymbol> : undefined}
            disabled={disabled && destination.value === "live"}
          >
            {longLabels
              ? `${destination.label} collections and community projects`
              : destination.label}
          </Tab>
        ))}
      </TabList>
      <TabPanels>
        {destinations.map((destination) => (
          <TabPanel key={destination.value} value={destination.value}>
            <div className="tabs-story-panel">
              <h2>{destination.label}</h2>
              <p>{destination.content}</p>
            </div>
          </TabPanel>
        ))}
      </TabPanels>
    </Tabs>
  );
}

function NavigationContent() {
  const { tab } = exploreRouteApi.useParams();
  const destination = destinations.find((item) => tab === item.value);
  return (
    <div className="tabs-story-panel">
      <h2>{destination?.label}</h2>
      <p>{destination?.content}</p>
    </div>
  );
}

function NavigationTabs() {
  return (
    <TabNav aria-label="Explore views" panelId="navigation-story-content">
      {destinations.map((destination) => (
        <InternalLinkTab
          key={destination.value}
          to="/{-$tab}"
          params={{ tab: destination.value }}
          icon={<MdSymbol>{destination.icon}</MdSymbol>}
        >
          {destination.label}
        </InternalLinkTab>
      ))}
    </TabNav>
  );
}

function NavigationLayout() {
  return (
    <div className="tabs-story">
      <NavigationTabs />
      <TabPanels id="navigation-story-content">
        <Outlet />
      </TabPanels>
    </div>
  );
}

function ShellNavigationLayout() {
  return (
    <NavigationRailLayout
      navigation={
        <NavigationRail aria-label="Primary">
          <ExternalLinkNavigationItem href="#explore" icon={<MdSymbol>explore</MdSymbol>}>
            Explore
          </ExternalLinkNavigationItem>
          <ExternalLinkNavigationItem href="#search" icon={<MdSymbol>search</MdSymbol>}>
            Search
          </ExternalLinkNavigationItem>
          <ExternalLinkNavigationItem href="#statistics" icon={<MdSymbol>bar_chart</MdSymbol>}>
            Statistics
          </ExternalLinkNavigationItem>
        </NavigationRail>
      }
      header={<NavigationTabs />}
    >
      <TabPanels id="navigation-story-content">
        <Outlet />
      </TabPanels>
    </NavigationRailLayout>
  );
}

function NavigationDemo({ shell = false, initialPath = "/calendar" }: NavigationDemoProps) {
  const [router] = useState(() => {
    const root = createRootRoute({ component: shell ? ShellNavigationLayout : NavigationLayout });
    const explore = createRoute({ getParentRoute: () => root, id: "(keysets)/(explore)" });
    const route = createRoute({
      getParentRoute: () => explore,
      path: "{-$tab}",
      component: NavigationContent,
    });
    const exploreTree = explore.addChildren([route]);
    const routeTree = root.addChildren([exploreTree]);
    const navigationRouter = createRouter({
      routeTree,
      history: createMemoryHistory({ initialEntries: [initialPath] }),
      defaultViewTransition: true,
    });
    setupTabNavigationTransitions(navigationRouter);
    return navigationRouter;
  });
  return <RouterProvider router={router} />;
}

interface LoadingContentProps {
  promise: Promise<string>;
}

function LoadingContent({ promise }: LoadingContentProps) {
  const content = use(promise);
  return <div className="tabs-story-panel">{content}</div>;
}

function LoadingDemo() {
  const [resource] = useState(() => Promise.withResolvers<string>());
  return (
    <div className="tabs-story">
      <Tabs defaultValue="live">
        <TabList aria-label="Explore keycap sets">
          <Tab value="calendar">Calendar</Tab>
          <Tab value="live">Live</Tab>
        </TabList>
        <TabPanels>
          <TabPanel value="calendar">
            <div className="tabs-story-panel">Upcoming group buys and releases.</div>
          </TabPanel>
          <TabPanel value="live">
            <LoadingContent promise={resource.promise} />
          </TabPanel>
        </TabPanels>
      </Tabs>
      <div className="tabs-story-panel">
        <Button onClick={() => resource.resolve("Group buys that are open now.")}>
          Finish loading
        </Button>
      </div>
    </div>
  );
}

const meta = preview.meta({
  title: "Components/Tabs",
  component: TabsDemo,
  args: {
    variant: "primary",
    responsive: false,
    icons: true,
    disabled: false,
    longLabels: false,
    orientation: "horizontal",
    onValueChange: fn(),
  },
  argTypes: {
    variant: { control: "select", options: ["primary", "secondary"] },
    orientation: { control: "select", options: ["horizontal", "vertical"] },
    onValueChange: { table: { disable: true } },
  },
  parameters: {
    layout: "fullscreen",
    docs: {
      description: {
        component:
          "Primary and secondary MD3 tabs adapted from EskiMojo14/eskimojo. Arrow keys move focus; Enter, Space or click selects a local tab. TabNav with ExternalLinkTab or InternalLinkTab navigates using native links. Primary indicators follow content width; secondary indicators span the tab. Supports controlled or uncontrolled values, disabled items, horizontal/vertical orientation, RTL, scrollable overflow, and optional content-width tabs from 905px. TabPanels uses progressive element-scoped view transitions: full panel slides below 905px panel width, short directional slides with crossfades above it. Connect TabNav.panelId to a routed TabPanels.id for the same directional motion through the router's native transitions. Uses shared ripple, density, typography with tracking, and spring tokens. Unsupported browsers and reduced motion switch panels immediately. Unrelated route changes retain the global fade-through.",
      },
    },
  },
});

export const Primary = meta.story({
  play: async ({ canvas, userEvent }) => {
    const calendar = canvas.getByRole("tab", { name: "Calendar" });
    const live = canvas.getByRole("tab", { name: "Live" });
    await userEvent.click(calendar);
    await userEvent.keyboard("{ArrowRight}");
    await expect(live).toHaveFocus();
    await expect(calendar).toHaveAttribute("aria-selected", "true");
    await userEvent.keyboard("{Enter}");
    await expect(await canvas.findByRole("tabpanel", { name: "Live" })).toBeVisible();
  },
});

export const Secondary = meta.story({
  args: { variant: "secondary", icons: false },
});

export const Scrollable = meta.story({
  args: { longLabels: true, responsive: true, variant: "secondary", icons: false },
});

export const Vertical = meta.story({
  args: { orientation: "vertical", variant: "secondary" },
});

export const Disabled = meta.story({
  args: { disabled: true },
});

export const Navigation = meta.story({
  parameters: { controls: { disable: true } },
  render: () => <NavigationDemo />,
});

export const NavigationInShell = meta.story({
  parameters: { controls: { disable: true } },
  render: () => <NavigationDemo shell />,
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(await canvas.findByRole("link", { name: "Live" }));
    await waitFor(() => expect(canvas.getByRole("heading", { name: "Live" })).toBeVisible());
  },
});

export const NavigationOverflow = meta.story({
  parameters: { controls: { disable: true } },
  render: () => (
    <div style={{ inlineSize: 220 }}>
      <NavigationDemo initialPath="/archive" />
    </div>
  ),
  play: async ({ canvas, userEvent }) => {
    await expect(await canvas.findByRole("link", { name: "Archive" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    await userEvent.click(canvas.getByRole("link", { name: "Calendar" }));
    await expect(await canvas.findByRole("heading", { name: "Calendar" })).toBeVisible();
  },
});

export const Loading = meta.story({
  parameters: { controls: { disable: true } },
  render: () => <LoadingDemo />,
});
