import { useState, type ReactNode } from "react";
import { Provider } from "react-redux";
import { fn } from "storybook/test";

import { Button } from "#/shared/components/buttons/button";
import { Fab } from "#/shared/components/buttons/fab";
import { Card } from "#/shared/components/card";
import { SnackbarHost } from "#/shared/components/snackbar";
import { MdSymbol } from "#/shared/components/symbol";
import { showSnackbar } from "#/shared/lib/snackbar";
import { makeStore } from "#/shared/store";
import { useAppDispatch } from "#/shared/store/hooks";
import preview from "#storybook/preview";

import { BarChartNavigationIcon, ExploreNavigationIcon, MySetsNavigationIcon } from "./icons";
import {
  ExternalLinkNavigationItem,
  NavigationRail,
  NavigationRailLayout,
  type NavigationRailProps,
} from "./index";

import "./stories.css";

const destinations = [
  { id: "calendar", label: "Calendar", icon: <MdSymbol>calendar_month</MdSymbol> },
  { id: "explore", label: "Explore", icon: <ExploreNavigationIcon /> },
  { id: "my-sets", label: "My Sets", icon: <MySetsNavigationIcon /> },
  { id: "statistics", label: "Statistics", icon: <BarChartNavigationIcon /> },
  { id: "settings", label: "Settings", icon: <MdSymbol>settings</MdSymbol> },
];

interface NavigationDemoProps extends NavigationRailProps {
  count?: number;
  longLabels?: boolean;
  disabled?: boolean;
  toggleFab?: boolean;
  alternateFab?: ReactNode;
}

interface NavigationStoryProviderProps {
  children: ReactNode;
}

function NavigationDemo({
  count = 3,
  longLabels = false,
  disabled = false,
  toggleFab = false,
  alternateFab,
  fab,
  ...props
}: NavigationDemoProps) {
  const dispatch = useAppDispatch();
  const [current, setCurrent] = useState("calendar");
  const [showFab, setShowFab] = useState(true);
  const [showAlternateFab, setShowAlternateFab] = useState(false);
  const currentFab = showAlternateFab ? alternateFab : fab;
  return (
    <NavigationRailLayout
      navigation={
        <NavigationRail {...props} fab={showFab ? currentFab : null}>
          {destinations.slice(0, count).map((destination) => (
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
          ))}
        </NavigationRail>
      }
      contentProps={{ className: "navigation-story-content", "aria-label": "Page content" }}
    >
      <header>
        <h1>{destinations.find((destination) => destination.id === current)?.label}</h1>
        {toggleFab && <Button onClick={() => setShowFab(!showFab)}>Toggle FAB</Button>}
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
          'A responsive MD3 collapsed navigation rail (96px) and phone/small-tablet bottom bar (64px minimum). Phones stack labels below icons; small tablets use centered horizontal items with 40px active indicators around both icon and label. NavigationRailLayout reserves their real size and provides a keyboard-scrollable main region. Below 905px, the shared phone and small-tablet breakpoints place the same native links below content without remounting. Use 3–5 destinations with always-visible labels; aria-current="page" identifies the current destination. ExternalLinkNavigationItem supports native anchors; InternalLinkNavigationItem adds typed TanStack Router navigation and automatic current-page state. No menu roles or custom arrow-key navigation.',
      },
    },
  },
  render: (args) => <NavigationDemo {...args} />,
});

export const Responsive = meta.story({});

export const WithFab = meta.story({
  render: (args) => (
    <NavigationDemo
      {...args}
      toggleFab
      fab={<Fab aria-label="Create plan" icon={<MdSymbol>add</MdSymbol>} onClick={fn()} />}
      alternateFab={
        <Fab
          aria-label="Edit plan"
          icon={<MdSymbol>edit</MdSymbol>}
          color="primary"
          onClick={fn()}
        />
      }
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
