import { useState } from "react";

import * as copy from "#/routes/(keysets)/search/-copy";
import {
  ExternalLinkNavigationItem,
  NavigationRail,
  NavigationRailLayout,
} from "#/shared/components/navigation-rail";
import { SearchBar } from "#/shared/components/search/search-bar";
import { MdSymbol } from "#/shared/components/symbol";
import { TabPanels } from "#/shared/components/tabs";
import { TopAppBar } from "#/shared/components/top-app-bar";
import preview from "#storybook/preview";

import { SearchEmptyState } from ".";

function StorySearchBar({ label }: { label: string }) {
  const [value, setValue] = useState("");
  return (
    <SearchBar
      label={label}
      value={value}
      onChange={(event) => setValue(event.currentTarget.value)}
    />
  );
}

const meta = preview.meta({
  title: "Features/Search/Empty state",
  component: SearchEmptyState,
  parameters: {
    layout: "fullscreen",
    controls: { disable: true },
  },
  decorators: [
    (Story) => (
      <NavigationRailLayout
        navigation={
          <NavigationRail aria-label="Primary">
            <ExternalLinkNavigationItem
              href="/search"
              aria-current="page"
              icon={<MdSymbol>search</MdSymbol>}
            >
              Search
            </ExternalLinkNavigationItem>
          </NavigationRail>
        }
        header={<TopAppBar search={<StorySearchBar label={copy.searchLabel} />} />}
      >
        <Story />
      </NavigationRailLayout>
    ),
  ],
});

export const Default = meta.story({});

export const AfterClearingSearch = meta.story({
  args: { emphasizeTitle: false },
});

export const NoResults = meta.story({
  args: { query: "Peach" },
});

export const InTabPanel = meta.story({
  render: () => (
    <TabPanels>
      <SearchEmptyState />
    </TabPanels>
  ),
});

export const NoResultsInTabPanel = meta.story({
  render: () => (
    <TabPanels>
      <SearchEmptyState query="Peach" />
    </TabPanels>
  ),
});
