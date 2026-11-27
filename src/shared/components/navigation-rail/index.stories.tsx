import { useState, type ReactNode } from "react";
import { fn } from "storybook/test";

import { Button } from "#/shared/components/button";
import { Card } from "#/shared/components/card";
import { Fab } from "#/shared/components/fab";
import { MdSymbol } from "#/shared/components/symbol";
import preview from "#storybook/preview";

import {
  ExternalLinkNavigationItem,
  NavigationRail,
  NavigationRailLayout,
  type NavigationRailProps,
} from "./index";

import "./stories.css";

const destinations = [
  { id: "calendar", label: "Calendar", icon: <MdSymbol>calendar_month</MdSymbol> },
  { id: "explore", label: "Explore", icon: <MdSymbol>search</MdSymbol> },
  { id: "saved", label: "Saved", icon: <MdSymbol>bookmarks</MdSymbol> },
  { id: "updates", label: "Updates", icon: <MdSymbol>notifications</MdSymbol> },
  { id: "settings", label: "Settings", icon: <MdSymbol>settings</MdSymbol> },
];

interface NavigationDemoProps extends NavigationRailProps {
  count?: number;
  longLabels?: boolean;
  disabled?: boolean;
  toggleFab?: boolean;
  alternateFab?: ReactNode;
}

function NavigationDemo({
  count = 3,
  longLabels = false,
  disabled = false,
  toggleFab = false,
  alternateFab,
  fab,
  logo = (
    <img
      src="/logo.svg"
      alt="Keycaplendar"
      width={40}
      height={45}
      style={{ blockSize: 40, inlineSize: "auto" }}
    />
  ),
  ...props
}: NavigationDemoProps) {
  const [current, setCurrent] = useState("calendar");
  const [showFab, setShowFab] = useState(true);
  const [showAlternateFab, setShowAlternateFab] = useState(false);
  const currentFab = showAlternateFab ? alternateFab : fab;
  return (
    <NavigationRailLayout
      navigation={
        <NavigationRail {...props} logo={logo} fab={showFab ? currentFab : null}>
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
        <p>
          Resize the preview: stacked phone items, horizontal tablet items, then a collapsed rail.
        </p>
        <p>The same links stay mounted. Page content scrolls without going behind navigation.</p>
      </header>
      <div className="navigation-story-cards">
        {Array.from({ length: 10 }, (_, index) => (
          <Card key={index} variant={index === 0 ? "tonal" : "filled"}>
            <h2>Weekend plan {index + 1}</h2>
            <p>A little room to explore, with navigation always within reach.</p>
          </Card>
        ))}
      </div>
      <Button onClick={fn()}>Create a plan</Button>
    </NavigationRailLayout>
  );
}

const meta = preview.meta({
  title: "Components/Navigation Rail",
  component: NavigationRail,
  args: { "aria-label": "Primary" },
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
      logo={null}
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
