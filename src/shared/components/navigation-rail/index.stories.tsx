import { materialShape } from "@kyralabs/m3e-shapes";
import { useState, type ReactNode } from "react";
import { Provider } from "react-redux";
import { expect, fn } from "storybook/test";

import { Button } from "#/shared/components/buttons/button";
import type { FabProps } from "#/shared/components/buttons/fab";
import { Card } from "#/shared/components/card";
import { SnackbarHost } from "#/shared/components/snackbar";
import { MdSymbol } from "#/shared/components/symbol";
import { showSnackbar } from "#/shared/lib/snackbar";
import { makeStore } from "#/shared/store";
import { useAppDispatch } from "#/shared/store/hooks";
import preview from "#storybook/preview";

import {
  ExternalLinkNavigationItem,
  NavigationRail,
  NavigationRailLayout,
  type NavigationRailProps,
} from ".";

import "./stories.css";
import {
  AdminNavigationIcon,
  BarChartNavigationIcon,
  ExploreNavigationIcon,
  MySetsNavigationIcon,
  SearchNavigationIcon,
} from "./icons";

const destinations = [
  { id: "calendar", label: "Calendar", icon: <MdSymbol>calendar_month</MdSymbol> },
  { id: "explore", label: "Explore", icon: <ExploreNavigationIcon /> },
  { id: "search", label: "Search", icon: <SearchNavigationIcon /> },
  { id: "my-sets", label: "My Sets", icon: <MySetsNavigationIcon /> },
  { id: "statistics", label: "Statistics", icon: <BarChartNavigationIcon /> },
  { id: "admin", label: "Admin", icon: <AdminNavigationIcon /> },
  { id: "settings", label: "Settings", icon: <MdSymbol>settings</MdSymbol> },
];

interface NavigationDemoProps extends NavigationRailProps {
  count?: number;
  longLabels?: boolean;
  disabled?: boolean;
  toggleFab?: boolean;
  toggleNavigation?: boolean;
  alternateFabProps?: FabProps;
  adminNavigation?: boolean;
}

interface NavigationStoryProviderProps {
  children: ReactNode;
}

function NavigationDemo({
  count = 3,
  longLabels = false,
  disabled = false,
  toggleFab = false,
  toggleNavigation = false,
  alternateFabProps,
  adminNavigation = false,
  fabProps,
  ...props
}: NavigationDemoProps) {
  const dispatch = useAppDispatch();
  const [current, setCurrent] = useState(adminNavigation ? "explore" : "calendar");
  const [showFab, setShowFab] = useState(true);
  const [hideNavigation, setHideNavigation] = useState(false);
  const [showAlternateFab, setShowAlternateFab] = useState(false);
  const currentFabProps = showAlternateFab ? alternateFabProps : fabProps;
  return (
    <NavigationRailLayout
      navigation={
        <NavigationRail
          {...props}
          fabProps={showFab ? currentFabProps : null}
          hideOnMobile={hideNavigation || props.hideOnMobile}
        >
          {(adminNavigation ? destinations.slice(1, 6) : destinations.slice(0, count)).map(
            (destination) => (
              <ExternalLinkNavigationItem
                key={destination.id}
                href={`#${destination.id}`}
                icon={destination.icon}
                aria-current={current === destination.id ? "page" : undefined}
                disabled={disabled && destination.id === "saved"}
                onClick={(event) => {
                  event.preventDefault();
                  setCurrent(destination.id);
                }}
              >
                {longLabels ? `${destination.label} collections` : destination.label}
              </ExternalLinkNavigationItem>
            ),
          )}
        </NavigationRail>
      }
      contentProps={{ className: "navigation-story-content", "aria-label": "Page content" }}
    >
      <header>
        <h1>{destinations.find((destination) => destination.id === current)?.label}</h1>
        {toggleFab && <Button onClick={() => setShowFab(!showFab)}>Toggle FAB</Button>}
        {toggleNavigation && (
          <Button onClick={() => setHideNavigation(!hideNavigation)}>Toggle navigation</Button>
        )}
        {alternateFabProps && (
          <Button onClick={() => setShowAlternateFab(!showAlternateFab)}>Change FAB</Button>
        )}
        <Button
          onClick={() => dispatch(showSnackbar({ message: "Changes saved.", duration: null }))}
        >
          Show snackbar
        </Button>
        <p>
          Resize the preview: stacked phone items, horizontal tablet items, then a collapsed rail.
        </p>
        <p>The same links stay mounted. Page content scrolls without going behind navigation.</p>
      </header>
      <div className="navigation-story-cards">
        {Array.from({ length: 10 }, (_, index) => (
          <Card key={index}>
            <h2>Weekend plan {index + 1}</h2>
            <p>A little room to explore, with navigation always within reach.</p>
          </Card>
        ))}
      </div>
      <Button onClick={fn()}>Create a plan</Button>
      <SnackbarHost />
    </NavigationRailLayout>
  );
}

function NavigationStoryProvider({ children }: NavigationStoryProviderProps) {
  const [store] = useState(makeStore);
  return <Provider store={store}>{children}</Provider>;
}

const meta = preview.meta({
  title: "Components/Navigation Rail",
  component: NavigationRail,
  args: { "aria-label": "Primary" },
  decorators: [
    (Story) => (
      <NavigationStoryProvider>
        <Story />
      </NavigationStoryProvider>
    ),
  ],
  parameters: {
    layout: "fullscreen",
    controls: { include: ["aria-label"] },
    docs: {
      description: {
        component:
          'A responsive MD3 collapsed navigation rail (96px) and phone/small-tablet bottom bar (64px minimum). Phones stack labels below icons; small tablets use centred horizontal items with 40px active indicators around both icon and label. NavigationRailLayout reserves their real size and provides a keyboard-scrollable main region. Below 905px, the shared phone and small-tablet breakpoints place the same native links below content without remounting. Use 3–5 destinations with always-visible labels; aria-current="page" identifies the current destination. ExternalLinkNavigationItem supports native anchors; InternalLinkNavigationItem adds typed TanStack Router navigation and automatic current-page state. No menu roles or custom arrow-key navigation.',
      },
    },
  },
  render: (args) => <NavigationDemo {...args} />,
});

export const Responsive = meta.story({});

export const MobileNavigationTransition = meta.story({
  globals: { viewport: { value: "mobile2", isRotated: false } },
  render: (args) => <NavigationDemo {...args} toggleNavigation />,
  play: async ({ canvas, userEvent }) => {
    const navigation = canvas.getByRole("navigation", { name: "Primary" });
    await userEvent.click(canvas.getByRole("button", { name: "Toggle navigation" }));
    if (window.matchMedia("(max-width: 904px)").matches) {
      await expect(navigation).toHaveAttribute("inert");
    } else {
      await expect(canvas.getByRole("link", { name: "Calendar" })).toBeVisible();
    }
    await userEvent.click(canvas.getByRole("button", { name: "Toggle navigation" }));
    await expect(navigation).not.toHaveAttribute("inert");
    await expect(canvas.getByRole("link", { name: "Calendar" })).toBeVisible();
  },
});

export const SearchSelection = meta.story({
  play: async ({ canvas, userEvent }) => {
    const search = canvas.getByRole("link", { name: "Search" });
    await userEvent.click(search);
    await expect(search).toHaveAttribute("aria-current", "page");
  },
});

export const AdminNavigation = meta.story({
  render: (args) => <NavigationDemo {...args} adminNavigation />,
  play: async ({ canvas, userEvent }) => {
    const admin = canvas.getByRole("link", { name: "Admin" });
    await userEvent.click(admin);
    await expect(admin).toHaveAttribute("aria-current", "page");
  },
});

const shape = materialShape("Cookie4Sided");
const pressedShape = materialShape("Clover4Leaf");

export const WithFab = meta.story({
  render: (args) => (
    <NavigationDemo
      {...args}
      toggleFab
      fabProps={{
        "aria-label": "Create plan",
        icon: <MdSymbol>add</MdSymbol>,
        onClick: fn(),
        shape,
        pressedShape,
        size: "medium",
      }}
      alternateFabProps={{
        "aria-label": "Edit plan",
        icon: <MdSymbol>edit</MdSymbol>,
        color: "primary",
        onClick: fn(),
      }}
    />
  ),
});

export const FiveDestinations = meta.story({
  render: (args) => <NavigationDemo {...args} count={5} />,
});

export const LongLabels = meta.story({
  render: (args) => <NavigationDemo {...args} count={5} longLabels />,
});

export const DisabledDestination = meta.story({
  render: (args) => <NavigationDemo {...args} disabled />,
});
