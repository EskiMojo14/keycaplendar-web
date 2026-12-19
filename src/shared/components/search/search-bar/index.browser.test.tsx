import { useState } from "react";
import { expect, test, vi } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";

import { SearchBar } from ".";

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
  using onChange = vi.fn<() => void>();
  await page.render(<SearchBar label="Search keysets" value="Peach" onChange={onChange} />);
  await page.getByRole("button", { name: "Clear search" }).click();
  expect(onChange).toHaveBeenCalledOnce();
  await expect.element(page.getByRole("searchbox")).toHaveValue("Peach");
  await expect.element(page.getByRole("button", { name: "Clear search" })).toBeVisible();
});

test("read-only inputs have no clear action", async () => {
  await page.render(
    <SearchBar label="Search keysets" value="Peach" onChange={() => {}} readOnly />,
  );
  await expect.element(page.getByRole("button", { name: "Clear search" })).not.toBeInTheDocument();
});

test("disabled fieldsets disable search and its clear action", async () => {
  await page.render(
    <fieldset disabled>
      <SearchBar label="Search keycap sets" value="Peach" onChange={() => {}} />
    </fieldset>,
  );
  await expect.element(page.getByRole("searchbox", { name: "Search keycap sets" })).toBeDisabled();
  await expect.element(page.getByRole("button", { name: "Clear search" })).toBeDisabled();
});
