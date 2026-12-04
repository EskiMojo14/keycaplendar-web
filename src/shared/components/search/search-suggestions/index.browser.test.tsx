import { useState } from "react";
import { expect, test, vi } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";

import { MenuGroup } from "#/shared/components/menu";

import { SearchSuggestions } from "./index";
import type { SearchSuggestion } from "./index";

const suggestions = [{ value: "Peach" }, { value: "Botanical" }];

test("suggestions support keyboard selection and Escape restores the search input", async () => {
  const onSelect = vi.fn<(suggestion: SearchSuggestion) => void>();
  await page.render(
    <SearchSuggestions
      label="Search keysets"
      suggestions={suggestions}
      onSelect={onSelect}
      onRemove={() => {}}
    />,
  );
  const input = page.getByRole("searchbox", { name: "Search keysets" });
  await input.click();
  await expect.element(page.getByRole("list", { name: "Search suggestions" })).toBeVisible();
  await userEvent.keyboard("{ArrowDown}{ArrowDown}{ArrowDown}{Enter}");
  await expect.element(input).toHaveValue("Botanical");
  await expect.element(input).toHaveFocus();
  await expect
    .element(page.getByRole("list", { name: "Search suggestions" }))
    .not.toBeInTheDocument();
  expect(onSelect).toHaveBeenCalledWith({ value: "Botanical" });
  await input.click();
  await userEvent.keyboard("{ArrowDown}{Escape}");
  await expect.element(input).toHaveFocus();
  await expect
    .element(page.getByRole("list", { name: "Search suggestions" }))
    .not.toBeInTheDocument();
  await userEvent.keyboard("{Backspace}");
  await expect.element(page.getByRole("list", { name: "Search suggestions" })).toBeVisible();
});

function ControlledSearch() {
  const [value, setValue] = useState("");
  return (
    <SearchSuggestions
      label="Search keysets"
      suggestions={suggestions}
      value={value}
      onChange={(event) => setValue(event.currentTarget.value)}
      onSelect={() => {}}
      onRemove={() => {}}
    />
  );
}

test("selection updates a controlled input and clicking outside dismisses suggestions", async () => {
  const outsideClick = vi.fn<() => void>();
  await page.render(
    <>
      <button type="button" onClick={outsideClick}>
        Outside
      </button>
      <ControlledSearch />
    </>,
  );
  const input = page.getByRole("searchbox", { name: "Search keysets" });
  await input.click();
  await page.getByRole("button", { name: "Peach" }).click();
  await expect.element(input).toHaveValue("Peach");
  await input.click();
  await page.getByRole("button", { name: "Outside" }).click();
  expect(outsideClick).toHaveBeenCalledOnce();
  await expect
    .element(page.getByRole("list", { name: "Search suggestions" }))
    .not.toBeInTheDocument();
});

test("remove actions request removal without selecting and keep search open", async () => {
  const onRemove = vi.fn<(suggestion: SearchSuggestion) => void>();
  const onSelect = vi.fn<(suggestion: SearchSuggestion) => void>();
  function SearchWithRemoval() {
    const [remaining, setRemaining] = useState(suggestions);
    return (
      <SearchSuggestions
        label="Search keysets"
        suggestions={remaining}
        onSelect={onSelect}
        onRemove={(suggestion) => {
          onRemove(suggestion);
          setRemaining((items) => items.filter((item) => item.value !== suggestion.value));
        }}
      />
    );
  }
  await page.render(<SearchWithRemoval />);
  const input = page.getByRole("searchbox", { name: "Search keysets" });
  await input.click();
  await userEvent.keyboard("{ArrowDown}{ArrowDown}{Enter}");
  expect(onRemove).toHaveBeenCalledWith({ value: "Peach" });
  expect(onSelect).not.toHaveBeenCalled();
  await expect.element(input).toHaveFocus();
  await expect.element(input).toHaveValue("");
  await expect
    .element(page.getByRole("button", { name: "Peach", exact: true }))
    .not.toBeInTheDocument();
  await page.getByRole("button", { name: "Remove Botanical from suggestions" }).click();
  expect(onRemove).toHaveBeenCalledWith({ value: "Botanical" });
  expect(onSelect).not.toHaveBeenCalled();
  await expect.element(input).toHaveFocus();
  await expect.element(page.getByRole("status")).toHaveTextContent("No suggestions");
});

test("filtering follows the uncontrolled input, clearing and external form reset", async () => {
  await page.render(
    <>
      <form id="search-form">
        <button type="reset">Reset</button>
      </form>
      <SearchSuggestions
        label="Search keysets"
        form="search-form"
        defaultValue="caf"
        suggestions={[{ value: "Café" }, { value: "Peach" }]}
        onSelect={() => {}}
        onRemove={() => {}}
      />
    </>,
  );
  const input = page.getByRole("searchbox", { name: "Search keysets" });
  await input.click();
  await expect.element(page.getByRole("button", { name: "Café", exact: true })).toBeVisible();
  await expect
    .element(page.getByRole("button", { name: "Peach", exact: true }))
    .not.toBeInTheDocument();
  await input.fill(" EAc ");
  await expect.element(page.getByRole("button", { name: "Peach", exact: true })).toBeVisible();
  await expect
    .element(page.getByRole("button", { name: "Café", exact: true }))
    .not.toBeInTheDocument();
  await input.fill("nothing");
  await expect.element(page.getByRole("status")).toHaveTextContent("No suggestions");
  await page.getByRole("button", { name: "Clear search" }).click();
  await expect.element(page.getByRole("button", { name: "Café", exact: true })).toBeVisible();
  await expect.element(page.getByRole("button", { name: "Peach", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Reset" }).click();
  await expect.element(input).toHaveValue("caf");
  await input.click();
  await expect.element(page.getByRole("button", { name: "Café", exact: true })).toBeVisible();
  await expect
    .element(page.getByRole("button", { name: "Peach", exact: true }))
    .not.toBeInTheDocument();
});

test("filtering follows controlled value changes", async () => {
  const rendered = await page.render(
    <SearchSuggestions
      label="Search keysets"
      suggestions={suggestions}
      value="pe"
      onChange={() => {}}
      onSelect={() => {}}
      onRemove={() => {}}
    />,
  );
  const input = page.getByRole("searchbox", { name: "Search keysets" });
  await input.click();
  await expect.element(page.getByRole("button", { name: "Peach", exact: true })).toBeVisible();
  await rendered.rerender(
    <SearchSuggestions
      label="Search keysets"
      suggestions={suggestions}
      value="ANI"
      onChange={() => {}}
      onSelect={() => {}}
      onRemove={() => {}}
    />,
  );
  await expect.element(page.getByRole("button", { name: "Botanical", exact: true })).toBeVisible();
  await expect
    .element(page.getByRole("button", { name: "Peach", exact: true }))
    .not.toBeInTheDocument();
});

test("extra content receives the input and remains accessible without matching suggestions", async () => {
  const rendered = await page.render(
    <SearchSuggestions
      label="Search keysets"
      suggestions={[{ value: "Peach" }]}
      onSelect={() => {}}
      onRemove={() => {}}
    >
      {(query) =>
        "Botanical".toLowerCase().includes(query.toLowerCase()) ? (
          <MenuGroup label="Designers">
            <a href="#botanical">Botanical designer</a>
          </MenuGroup>
        ) : null
      }
    </SearchSuggestions>,
  );
  const input = page.getByRole("searchbox", { name: "Search keysets" });
  await input.click();
  await expect.element(page.getByRole("group", { name: "Search suggestions" })).toBeVisible();
  await expect.element(page.getByRole("group", { name: "Designers" })).toBeVisible();
  await input.fill("bot");
  await expect.element(page.getByRole("link", { name: "Botanical designer" })).toBeVisible();
  await expect.element(page.getByRole("status")).not.toBeInTheDocument();
  await userEvent.keyboard("{ArrowDown}");
  await expect.element(page.getByRole("link", { name: "Botanical designer" })).toHaveFocus();
  await input.fill("nothing");
  await expect.element(page.getByRole("status")).toHaveTextContent("No suggestions");
  await rendered.rerender(
    <SearchSuggestions
      label="Search keysets"
      suggestions={[]}
      onSelect={() => {}}
      onRemove={() => {}}
    >
      <button type="button">Browse designers</button>
    </SearchSuggestions>,
  );
  await expect.element(page.getByRole("button", { name: "Browse designers" })).toBeVisible();
});

test("an empty suggestion list is announced and read-only search does not open it", async () => {
  const rendered = await page.render(
    <SearchSuggestions
      label="Search keysets"
      suggestions={[]}
      onSelect={() => {}}
      onRemove={() => {}}
    />,
  );
  await page.getByRole("searchbox").click();
  await expect.element(page.getByRole("status")).toHaveTextContent("No suggestions");
  await rendered.rerender(
    <SearchSuggestions
      label="Search keysets"
      suggestions={suggestions}
      onSelect={() => {}}
      onRemove={() => {}}
      readOnly
    />,
  );
  await expect
    .element(page.getByRole("list", { name: "Search suggestions" }))
    .not.toBeInTheDocument();
});
