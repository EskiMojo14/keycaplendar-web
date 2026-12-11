import { useState } from "react";
import { expect, fn } from "storybook/test";

import { IconButton } from "#/shared/components/buttons/icon-button";
import { MdSymbol } from "#/shared/components/symbol";
import { TopAppBar } from "#/shared/components/top-app-bar";
import preview from "#storybook/preview";

import { DataSearch } from ".";

import "#/routes/_signed-in/manage/data/-styles.css";

const meta = preview.meta({
  title: "Features/Manage/Data/Search",
  component: DataSearch,
  args: { label: "Search profiles", value: "", onChange: fn() },
  parameters: { controls: { disable: true }, layout: "fullscreen" },
  render: function SearchStory() {
    const [query, setQuery] = useState("");
    return (
      <TopAppBar
        navigation={
          <IconButton
            aria-label="Go back"
            color="standard"
            icon={<MdSymbol>arrow_back</MdSymbol>}
          />
        }
        search={<DataSearch label="Search profiles" value={query} onChange={setQuery} />}
        actions={
          <IconButton
            aria-label="Account"
            color="standard"
            icon={<MdSymbol>account_circle</MdSymbol>}
          />
        }
      />
    );
  },
});

export const Search = meta.story({
  play: async ({ canvas, userEvent }) => {
    const search = canvas.getByRole("searchbox", { name: "Search profiles" });
    await userEvent.type(search, "Cherry");
    await expect(search).toHaveValue("Cherry");
    await userEvent.click(canvas.getByRole("button", { name: "Clear search" }));
    await expect(search).toHaveValue("");
    await expect(search).toHaveFocus();
  },
});
