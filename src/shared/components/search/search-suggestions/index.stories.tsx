import { useState } from "react";
import { expect, fn, waitFor } from "storybook/test";

import {
  ExternalLinkNavigationItem,
  NavigationRail,
  NavigationRailLayout,
} from "#/shared/components/navigation-rail";
import { MdSymbol } from "#/shared/components/symbol";
import { TopAppBar } from "#/shared/components/top-app-bar";
import preview from "#storybook/preview";

import { SearchSuggestions } from "./index";
import type { SearchSuggestionsProps } from "./index";

function SearchDemo({ suggestions, onSelect, onRemove, ...props }: SearchSuggestionsProps) {
  const [query, setQuery] = useState("");
  const [removed, setRemoved] = useState<Array<string>>([]);
  const remaining = suggestions.filter((suggestion) => !removed.includes(suggestion.value));
  return (
    <NavigationRailLayout
      navigation={
        <NavigationRail aria-label="Primary">
          <ExternalLinkNavigationItem href="#calendar" icon={<MdSymbol>calendar_month</MdSymbol>}>
            Calendar
          </ExternalLinkNavigationItem>
          <ExternalLinkNavigationItem
            href="#search"
            icon={<MdSymbol>search</MdSymbol>}
            aria-current="page"
          >
            Search
          </ExternalLinkNavigationItem>
          <ExternalLinkNavigationItem href="#sets" icon={<MdSymbol>favorite</MdSymbol>}>
            My sets
          </ExternalLinkNavigationItem>
        </NavigationRail>
      }
      header={
        <TopAppBar
          search={
            <SearchSuggestions
              {...props}
              suggestions={remaining}
              value={query}
              onChange={(event) => setQuery(event.currentTarget.value)}
              onSelect={onSelect}
              onRemove={(suggestion) => {
                setRemoved((values) => [...values, suggestion.value]);
                onRemove(suggestion);
              }}
            />
          }
        />
      }
      contentProps={{ "aria-label": "Search page" }}
    >
      <p style={{ padding: 24 }}>Search for your next favourite keycap set.</p>
    </NavigationRailLayout>
  );
}

const meta = preview.meta({
  title: "Components/Search/Search suggestions",
  component: SearchSuggestions,
  args: {
    label: "Search keycap sets",
    suggestions: [
      { value: "Peach", icon: <MdSymbol>history</MdSymbol> },
      { value: "Botanical", icon: <MdSymbol>history</MdSymbol> },
      { value: "Cherry profile", icon: <MdSymbol>history</MdSymbol> },
    ],
    onSelect: fn(),
    onRemove: fn(),
  },
  argTypes: {
    suggestions: { control: false },
    onSelect: { control: false },
    onRemove: { control: false },
  },
  parameters: {
    layout: "fullscreen",
    controls: { include: ["label", "disabled", "readOnly"] },
  },
  render: (args) => <SearchDemo {...args} />,
});

export const Default = meta.story({});

export const Empty = meta.story({ args: { suggestions: [] } });

export const Interaction = meta.story({
  tags: ["!dev"],
  play: async ({ canvas, userEvent, args }) => {
    const input = canvas.getByRole("searchbox", { name: "Search keycap sets" });
    await userEvent.click(input);
    await waitFor(() =>
      expect(canvas.getByRole("list", { name: "Search suggestions" })).toBeVisible(),
    );
    await userEvent.click(canvas.getByRole("button", { name: "Remove Peach from suggestions" }));
    await expect(args.onRemove).toHaveBeenCalledWith(expect.objectContaining({ value: "Peach" }));
    await expect(input).toHaveFocus();
    await userEvent.keyboard("{ArrowDown}{Enter}");
    await expect(input).toHaveValue("Botanical");
    await expect(input).toHaveFocus();
    await expect(args.onSelect).toHaveBeenCalledWith(
      expect.objectContaining({ value: "Botanical" }),
    );
    await waitFor(() =>
      expect(canvas.queryByRole("list", { name: "Search suggestions" })).not.toBeInTheDocument(),
    );
  },
});
