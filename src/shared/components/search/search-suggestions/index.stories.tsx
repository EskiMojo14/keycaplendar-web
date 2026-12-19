import { useState } from "react";
import { expect, fn, waitFor } from "storybook/test";

import { Avatar } from "#/shared/components/avatar";
import { Button } from "#/shared/components/buttons/button";
import { MenuGroup } from "#/shared/components/menu";
import {
  ExternalLinkNavigationItem,
  NavigationRail,
  NavigationRailLayout,
} from "#/shared/components/navigation-rail";
import { MdSymbol } from "#/shared/components/symbol";
import { TopAppBar } from "#/shared/components/top-app-bar";
import { normalizeSearchText } from "#/shared/lib/search-text";
import preview from "#storybook/preview";

import { SearchSuggestions } from ".";
import type { SearchSuggestionsProps } from ".";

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
    value: "",
    onChange: fn(),
    onSelect: fn(),
    onRemove: fn(),
  },
  argTypes: {
    value: { control: false },
    onChange: { control: false },
    suggestions: { control: false },
    children: { control: false },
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

export const CatalogueSuggestions = meta.story({
  args: {
    suggestions: [{ value: "Peach", icon: <MdSymbol>history</MdSymbol> }],
    suggestionsLabel: "Recent searches",
    suggestionGroups: [
      {
        label: "Keyset suggestions",
        suggestions: [
          { value: "Cherry Peach", icon: <MdSymbol>search</MdSymbol>, removable: false },
        ],
      },
    ],
  },
  play: async ({ canvas, userEvent, args }) => {
    const input = canvas.getByRole("searchbox", { name: "Search keycap sets" });
    await userEvent.click(input);
    await userEvent.type(input, "Peach");
    await expect(canvas.getByRole("group", { name: "Recent searches" })).toBeVisible();
    await expect(canvas.getByRole("group", { name: "Keyset suggestions" })).toBeVisible();
    await expect(canvas.getByRole("button", { name: "Cherry Peach" })).toBeVisible();
    await expect(
      canvas.queryByRole("button", { name: "Remove Cherry Peach from suggestions" }),
    ).not.toBeInTheDocument();
    await userEvent.keyboard("{ArrowDown}{ArrowDown}{ArrowDown}{Enter}");
    await expect(input).toHaveValue("Cherry Peach");
    await expect(args.onSelect).toHaveBeenCalledWith(
      expect.objectContaining({ value: "Cherry Peach" }),
    );
    await expect(args.onRemove).not.toHaveBeenCalled();
  },
});

export const Empty = meta.story({
  args: { suggestions: [] },
  play: async ({ canvas, userEvent }) => {
    const input = canvas.getByRole("searchbox", { name: "Search keycap sets" });
    await userEvent.click(input);
    await expect(input).not.toHaveAttribute("aria-controls");
    await expect(
      canvas.queryByRole("list", { name: "Search suggestions" }),
    ).not.toBeInTheDocument();
  },
});

export const GroupedWithExtraContent = meta.story({
  args: {
    suggestions: [
      { value: "Peach", icon: <MdSymbol>history</MdSymbol> },
      { value: "Cherry profile", icon: <MdSymbol>search</MdSymbol> },
    ],
    children: (query) => {
      const contacts = ["Alex", "Charlie", "Sam"].filter((name) =>
        normalizeSearchText(name).includes(normalizeSearchText(query.trim())),
      );
      if (!contacts.length) return null;
      return (
        <MenuGroup label="Contacts">
          <div style={{ display: "flex", gap: 8, overflowX: "auto", padding: 8 }}>
            {contacts.map((name) => (
              <Button key={name} color="text" size="small" icon={<Avatar name={name} />}>
                {name}
              </Button>
            ))}
          </div>
        </MenuGroup>
      );
    },
  },
  play: async ({ canvas, userEvent }) => {
    const input = canvas.getByRole("searchbox", { name: "Search keycap sets" });
    await userEvent.click(input);
    await waitFor(() =>
      expect(canvas.getByRole("list", { name: "Search suggestions" })).toBeVisible(),
    );
    await expect(canvas.getByRole("group", { name: "Contacts" })).toBeVisible();
    await userEvent.type(input, "char");
    await expect(canvas.getByRole("button", { name: "Charlie" })).toBeVisible();
    await expect(
      canvas.queryByRole("list", { name: "Search suggestions" }),
    ).not.toBeInTheDocument();
  },
});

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
