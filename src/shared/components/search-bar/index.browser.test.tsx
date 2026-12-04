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
  await page.getByRole("button", { name: "Search" }).click();
  expect(onSubmit).toHaveBeenCalledWith(null);
});
