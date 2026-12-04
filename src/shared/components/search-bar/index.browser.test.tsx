import { useState } from "react";
import { expect, test, vi } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";

import { SearchBar } from "./index";

test("the search bar participates in an external form and native reset", async () => {
  const onSubmit = vi.fn<(query: FormDataEntryValue | null) => void>();
  await page.render(
    <>
      <form
        id="search-form"
        onSubmit={(event) => {
          event.preventDefault();
          onSubmit(new FormData(event.currentTarget).get("query"));
        }}
      >
        <button type="submit">Search</button>
        <button type="reset">Reset</button>
      </form>
      <SearchBar label="Search keycap sets" name="query" form="search-form" defaultValue="Peach" />
    </>,
  );
  const input = page.getByRole("searchbox", { name: "Search keycap sets" });
  await input.fill("Cream");
  await userEvent.keyboard("{Enter}");
  expect(onSubmit).toHaveBeenCalledWith("Cream");
  await page.getByRole("button", { name: "Reset" }).click();
  await expect.element(input).toHaveValue("Peach");
  await page.getByRole("button", { name: "Clear search" }).click();
  await expect.element(input).toHaveValue("");
  await expect.element(input).toHaveFocus();
  expect(onSubmit).toHaveBeenCalledOnce();
  await expect.element(page.getByRole("button", { name: "Clear search" })).not.toBeInTheDocument();
  await page.getByRole("button", { name: "Reset" }).click();
  await expect.element(input).toHaveValue("Peach");
  await expect.element(page.getByRole("button", { name: "Clear search" })).toBeVisible();
});

function ControlledSearch() {
  const [query, setQuery] = useState("");
  return (
    <SearchBar
      label="Search keycap sets"
      value={query}
      onChange={(event) => setQuery(event.currentTarget.value)}
    />
  );
}

test("controlled search text updates and remains authoritative", async () => {
  await page.render(<ControlledSearch />);
  const input = page.getByRole("searchbox", { name: "Search keycap sets" });
  await input.fill("Peach");
  await expect.element(input).toHaveValue("Peach");
  await userEvent.tab();
  await expect.element(page.getByRole("button", { name: "Clear search" })).toHaveFocus();
  await userEvent.keyboard("{Enter}");
  await expect.element(input).toHaveValue("");
  await expect.element(input).toHaveFocus();
});

test("clearing respects a controlled value when its owner rejects the change", async () => {
  const onChange = vi.fn<() => void>();
  await page.render(<SearchBar label="Search keysets" value="Peach" onChange={onChange} />);
  await page.getByRole("button", { name: "Clear search" }).click();
  expect(onChange).toHaveBeenCalledOnce();
  await expect.element(page.getByRole("searchbox")).toHaveValue("Peach");
  await expect.element(page.getByRole("button", { name: "Clear search" })).toBeVisible();
});

test("read-only inputs have no clear action and cancelled resets keep it in sync", async () => {
  const result = await page.render(
    <SearchBar label="Search keysets" defaultValue="Peach" readOnly />,
  );
  await expect.element(page.getByRole("button", { name: "Clear search" })).not.toBeInTheDocument();
  await result.rerender(
    <form onReset={(event) => event.preventDefault()}>
      <SearchBar label="Search keysets" defaultValue="" />
      <button type="reset">Reset</button>
    </form>,
  );
  await page.getByRole("searchbox").fill("Peach");
  await page.getByRole("button", { name: "Reset" }).click();
  await expect.element(page.getByRole("searchbox")).toHaveValue("Peach");
  await expect.element(page.getByRole("button", { name: "Clear search" })).toBeVisible();
});

test("disabled fieldsets disable search and omit it from submission", async () => {
  const onSubmit = vi.fn<(query: FormDataEntryValue | null) => void>();
  await page.render(
    <form
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit(new FormData(event.currentTarget).get("query"));
      }}
    >
      <fieldset disabled>
        <SearchBar label="Search keycap sets" name="query" defaultValue="Peach" />
      </fieldset>
      <button type="submit">Search</button>
    </form>,
  );
  await expect.element(page.getByRole("searchbox", { name: "Search keycap sets" })).toBeDisabled();
  await expect.element(page.getByRole("button", { name: "Clear search" })).toBeDisabled();
  await page.getByRole("button", { name: "Search" }).click();
  expect(onSubmit).toHaveBeenCalledWith(null);
});
