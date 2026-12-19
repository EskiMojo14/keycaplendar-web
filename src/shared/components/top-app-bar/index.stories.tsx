import { useState } from "react";
import { expect, fn, screen } from "storybook/test";

import { IconButton } from "#/shared/components/buttons/icon-button";
import { PreferencesAction } from "#/shared/components/prefs/dialog";
import { SearchBar } from "#/shared/components/search/search-bar";
import { MdSymbol } from "#/shared/components/symbol";
import { Tab, TabList, TabPanel, Tabs } from "#/shared/components/tabs";
import preview from "#storybook/preview";

import { TopAppBar } from ".";

import "./stories.css";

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
  title: "Components/Top app bar",
  component: TopAppBar,
  args: {
    title: "Calendar",
    subtitle: "Upcoming sets",
    headingLevel: 1,
    navigation: (
      <IconButton
        tooltip="Go back"
        color="standard"
        icon={<MdSymbol>arrow_back</MdSymbol>}
        onClick={fn()}
      />
    ),
    actions: (
      <>
        <IconButton
          tooltip="Search"
          color="standard"
          icon={<MdSymbol>search</MdSymbol>}
          onClick={fn()}
        />
        <IconButton
          tooltip="More options"
          color="standard"
          icon={<MdSymbol>more_vert</MdSymbol>}
          onClick={fn()}
        />
      </>
    ),
  },
  argTypes: {
    title: { control: "text" },
    subtitle: { control: "text" },
    headingLevel: { control: "select", options: [1, 2, 3, 4, 5, 6] },
    navigation: { control: false },
    search: { control: false },
    actions: { control: false },
    tabs: { control: false },
  },
  parameters: {
    layout: "fullscreen",
    docs: {
      description: {
        component:
          "A small top app bar that stays visible in its scrolling container. Provide a title, search control, navigation or actions as needed; choose the heading level for the surrounding page.",
      },
    },
  },
  render: (args) => (
    // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex
    <section className="top-app-bar-story" aria-label="Scrollable page" tabIndex={0}>
      <TopAppBar {...args} />
      <div className="top-app-bar-story__content">
        <p>Scroll to see the app bar remain at the top.</p>
        <p>Page content continues below.</p>
      </div>
    </section>
  ),
});

export const Default = meta.story({ args: { title: "Calendar" } });

export const TitleOnly = meta.story({
  args: { title: "Calendar", subtitle: undefined, navigation: undefined, actions: undefined },
});

export const WithoutTitleOrSearch = meta.story({
  args: { title: undefined, subtitle: undefined },
  play: async ({ canvas, userEvent }) => {
    const navigation = canvas.getByRole("button", { name: "Go back" });
    await userEvent.click(navigation);
    await expect(navigation).toHaveFocus();
    await expect(canvas.getByRole("button", { name: "More options" })).toBeVisible();
  },
});

export const LongTitle = meta.story({
  args: { title: "A longer page title that wraps when the available space is narrow" },
});

export const WithSearch = meta.story({
  args: {
    title: undefined,
    subtitle: undefined,
    navigation: undefined,
    search: <StorySearchBar label="Search keysets" />,
    actions: (
      <>
        <IconButton
          tooltip="Sort"
          tooltipOpts={{ placement: "bottom" }}
          color="standard"
          icon={<MdSymbol>sort</MdSymbol>}
        />
        <PreferencesAction />
        <IconButton
          tooltip="Account"
          tooltipOpts={{ placement: "bottom" }}
          color="standard"
          icon={<MdSymbol>account_circle</MdSymbol>}
        />
      </>
    ),
  },
  play: async ({ canvas, userEvent }) => {
    const input = canvas.getByRole("searchbox", { name: "Search keysets" });
    await userEvent.type(input, "Peach");
    await expect(input).toHaveValue("Peach");
    await userEvent.click(canvas.getByRole("button", { name: "Preferences" }));
    const list = await screen.findByRole("button", { name: "List" });
    await userEvent.click(list);
    await expect(list).toHaveAttribute("aria-pressed", "true");
    const card = screen.getByRole("button", { name: "Card" });
    await userEvent.click(card);
    await expect(card).toHaveAttribute("aria-pressed", "true");
    await userEvent.keyboard("{Escape}");
    await expect(input).toHaveValue("Peach");
  },
});

export const PreferencesTabs = meta.story({
  args: { title: "Calendar", actions: <PreferencesAction /> },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Preferences" }));
    const seedColour = await screen.findByRole("tab", { name: "Seed colour" });
    await userEvent.click(seedColour);
    await expect(seedColour).toHaveAttribute("aria-selected", "true");
  },
});

export const WithSearchAndNavigation = meta.story({
  args: {
    title: undefined,
    subtitle: undefined,
    search: <StorySearchBar label="Search keysets" />,
    actions: (
      <IconButton tooltip="Account" color="standard" icon={<MdSymbol>account_circle</MdSymbol>} />
    ),
  },
  play: async ({ canvas, userEvent }) => {
    const navigation = canvas.getByRole("button", { name: "Go back" });
    await userEvent.click(navigation);
    await expect(navigation).toHaveFocus();
    const input = canvas.getByRole("searchbox", { name: "Search keysets" });
    await userEvent.type(input, "Peach");
    await expect(input).toHaveValue("Peach");
  },
});

export const WithTabs = meta.story({
  args: { title: "Calendar" },
  render: (args) => (
    <Tabs defaultValue="upcoming">
      {/* oxlint-disable jsx-a11y/no-noninteractive-tabindex */}
      <section
        className="top-app-bar-story top-app-bar-story--with-tabs"
        aria-label="Scrollable page"
        tabIndex={0}
      >
        {/* oxlint-enable jsx-a11y/no-noninteractive-tabindex */}
        <TopAppBar
          {...args}
          tabs={
            <TabList aria-label="Calendar views">
              <Tab value="upcoming">Upcoming</Tab>
              <Tab value="live">Live</Tab>
              <Tab value="past">Past</Tab>
              <Tab value="collections">Collections</Tab>
              <Tab value="archive">Archive</Tab>
            </TabList>
          }
        />
        <div className="top-app-bar-story__content">
          <TabPanel value="upcoming">Upcoming releases</TabPanel>
          <TabPanel value="live">Live releases</TabPanel>
          <TabPanel value="past">Past releases</TabPanel>
          <TabPanel value="collections">Collections</TabPanel>
          <TabPanel value="archive">Archived releases</TabPanel>
        </div>
      </section>
    </Tabs>
  ),
});
