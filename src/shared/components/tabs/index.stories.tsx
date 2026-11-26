import { useState } from "react";
import { fn } from "storybook/test";

import { MdSymbol } from "#/shared/components/symbol";
import preview from "#storybook/preview";

import { ExternalLinkTab, Tab, TabList, TabNav, TabPanel, Tabs } from "./index";
import type { TabListProps, TabsProps } from "./index";

import "./stories.css";

const destinations = [
  {
    value: "calendar",
    label: "Calendar",
    icon: "calendar_month",
    content: "Upcoming group buys and releases.",
  },
  { value: "live", label: "Live", icon: "shopping_bag", content: "Group buys that are open now." },
  { value: "archive", label: "Archive", icon: "inventory_2", content: "Explore past keycap sets." },
];

interface TabsDemoProps extends Pick<TabsProps, "variant" | "responsive" | "onValueChange"> {
  icons?: boolean;
  disabled?: boolean;
  longLabels?: boolean;
  orientation?: TabListProps["orientation"];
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
      {destinations.map((destination) => (
        <TabPanel key={destination.value} value={destination.value}>
          <div className="tabs-story-panel">
            <h2>{destination.label}</h2>
            <p>{destination.content}</p>
          </div>
        </TabPanel>
      ))}
    </Tabs>
  );
}

function NavigationDemo() {
  const [current, setCurrent] = useState("calendar");
  return (
    <div className="tabs-story">
      <TabNav aria-label="Explore views">
        {destinations.map((destination) => (
          <ExternalLinkTab
            key={destination.value}
            href={`#${destination.value}`}
            icon={<MdSymbol>{destination.icon}</MdSymbol>}
            aria-current={current === destination.value ? "page" : undefined}
            onClick={(event) => {
              event.preventDefault();
              setCurrent(destination.value);
            }}
          >
            {destination.label}
          </ExternalLinkTab>
        ))}
      </TabNav>
      <div className="tabs-story-panel">
        <h2>{destinations.find((destination) => destination.value === current)?.label}</h2>
        <p>
          Native links use Tab and Enter, not arrow keys. This preview intercepts navigation; use
          InternalLinkTab for typed application routes and automatic current-page state.
        </p>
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
    layout: "padded",
    docs: {
      description: {
        component:
          "Primary and secondary MD3 tabs adapted from EskiMojo14/eskimojo. Tabs/TabList/Tab/TabPanel switch local content with automatic keyboard activation; TabNav with ExternalLinkTab or InternalLinkTab navigates using native links. Primary indicators follow content width; secondary indicators span the tab. Supports controlled or uncontrolled values, disabled items, horizontal/vertical orientation, RTL, scrollable overflow, and optional content-width tabs from 905px. Uses shared ripple, density, typography with tracking, spring transitions, and static indicators when CSS anchors are unavailable. Route content keeps the existing global navigation transition.",
      },
    },
  },
});

export const Primary = meta.story({});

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
