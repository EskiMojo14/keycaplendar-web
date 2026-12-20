import { materialShape } from "@kyralabs/m3e-shapes";
import { useState, type ReactElement, type ReactNode } from "react";
import { Provider } from "react-redux";
import { expect, fn, waitFor } from "storybook/test";

import { Button } from "#/shared/components/buttons/button";
import { Fab, InternalLinkFab } from "#/shared/components/buttons/fab";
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
  type NavigationRailLayoutProps,
  type NavigationRailProps,
} from ".";

import "./stories.css";
import {
  BarChartNavigationIcon,
  ExploreNavigationIcon,
  ManageNavigationIcon,
  MySetsNavigationIcon,
  SearchNavigationIcon,
} from "./icons";

const destinations = [
  { id: "calendar", label: "Calendar", icon: <MdSymbol>calendar_month</MdSymbol> },
  { id: "explore", label: "Explore", icon: <ExploreNavigationIcon /> },
  { id: "search", label: "Search", icon: <SearchNavigationIcon /> },
  { id: "my-sets", label: "My Sets", icon: <MySetsNavigationIcon /> },
  { id: "statistics", label: "Statistics", icon: <BarChartNavigationIcon /> },
  { id: "management", label: "Management", icon: <ManageNavigationIcon /> },
  { id: "settings", label: "Settings", icon: <MdSymbol>settings</MdSymbol> },
];

interface NavigationDemoProps extends NavigationRailProps {
  count?: number;
  longLabels?: boolean;
  disabled?: boolean;
  toggleFab?: boolean;
  toggleNavigation?: boolean;
  alternateFab?: ReactElement;
  managementNavigation?: boolean;
  contentWidth?: NavigationRailLayoutProps["contentWidth"];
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
  alternateFab,
  managementNavigation = false,
  contentWidth,
  fab,
  ...props
}: NavigationDemoProps) {
  const dispatch = useAppDispatch();
  const [current, setCurrent] = useState(managementNavigation ? "explore" : "calendar");
  const [showFab, setShowFab] = useState(true);
  const [hideNavigation, setHideNavigation] = useState(false);
  const [showAlternateFab, setShowAlternateFab] = useState(false);
  const currentFab = showAlternateFab ? alternateFab : fab;
  return (
    <NavigationRailLayout
      contentWidth={contentWidth}
      navigation={
        <NavigationRail
          {...props}
          fab={showFab ? currentFab : null}
          hideOnMobile={hideNavigation || props.hideOnMobile}
        >
          {(managementNavigation ? destinations.slice(1, 6) : destinations.slice(0, count)).map(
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
        {alternateFab && (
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

const addKeysetFab = (
  <InternalLinkFab
    to="/manage/keysets/create"
    tooltip="Add keyset"
    icon={<MdSymbol>add</MdSymbol>}
  />
);

export const Responsive = meta.story({});

export const MobileNavigationTransition = meta.story({
  args: { fab: addKeysetFab },
  globals: { viewport: { value: "mobile2", isRotated: false } },
  render: (args) => <NavigationDemo {...args} toggleNavigation />,
  play: async ({ canvas, userEvent }) => {
    const navigation = canvas.getByRole("navigation", { name: "Primary" });
    const add = canvas.getByRole("link", { name: "Add keyset" });
    await waitFor(() => expect(add).toBeVisible());
    await userEvent.click(canvas.getByRole("button", { name: "Toggle navigation" }));
    if (window.matchMedia("(max-width: 904px)").matches) {
      await expect(navigation).toHaveAttribute("inert");
      await waitFor(() => expect(add).not.toBeVisible());
    } else {
      await expect(canvas.getByRole("link", { name: "Calendar" })).toBeVisible();
    }
    await userEvent.click(canvas.getByRole("button", { name: "Toggle navigation" }));
    await expect(navigation).not.toHaveAttribute("inert");
    await waitFor(() => expect(add).toBeVisible());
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

export const ManagementNavigation = meta.story({
  render: (args) => <NavigationDemo {...args} managementNavigation />,
  play: async ({ canvas, userEvent }) => {
    const management = canvas.getByRole("link", { name: "Management" });
    await userEvent.click(management);
    await expect(management).toHaveAttribute("aria-current", "page");
  },
});

const shape = materialShape("Cookie4Sided");
const pressedShape = materialShape("Clover4Leaf");

export const WithFab = meta.story({
  render: (args) => (
    <NavigationDemo
      {...args}
      toggleFab
      fab={
        <Fab
          tooltip="Create plan"
          icon={<MdSymbol>add</MdSymbol>}
          onClick={fn()}
          shape={shape}
          pressedShape={pressedShape}
          size="medium"
        />
      }
      alternateFab={
        <Fab tooltip="Edit plan" icon={<MdSymbol>edit</MdSymbol>} color="primary" onClick={fn()} />
      }
    />
  ),
});

export const WithLinkFab = meta.story({
  args: { fab: addKeysetFab },
  play: async ({ canvas, userEvent }) => {
    const add = canvas.getByRole("link", { name: "Add keyset" });
    await expect(add).toHaveAttribute("href", "/manage/keysets/create");
    await userEvent.tab();
    await expect(add).toHaveFocus();
  },
});

export const FiveDestinations = meta.story({
  render: (args) => <NavigationDemo {...args} count={5} />,
});

export const LongLabels = meta.story({
  render: (args) => <NavigationDemo {...args} count={5} longLabels />,
});

/** Browsing content, such as keyset grids, opts into a wider maximum on laptops and desktops. */
export const WideContent = meta.story({
  render: (args) => <NavigationDemo {...args} contentWidth="wide" />,
});

export const DisabledDestination = meta.story({
  render: (args) => <NavigationDemo {...args} disabled />,
});
