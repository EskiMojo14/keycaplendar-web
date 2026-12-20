import { createRef, useState } from "react";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { expect, onTestFinished, test, vi } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";

import { Button } from "#/shared/components/buttons/button";
import { code } from "#/utils";

import { AutocompleteField } from ".";
import type { AutocompleteFieldOption, AutocompleteFieldProps } from ".";

function StatefulAutocomplete(props: AutocompleteFieldProps) {
  const [singleValue, setSingleValue] = useState(props.multiple ? "" : props.value);
  const [multipleValues, setMultipleValues] = useState(props.multiple ? props.value : []);
  if (props.multiple) {
    const { onValueChange } = props;
    return (
      <AutocompleteField
        {...props}
        multiple
        value={multipleValues}
        onValueChange={(next) => {
          setMultipleValues(next);
          onValueChange(next);
        }}
      />
    );
  }
  const { onValueChange } = props;
  return (
    <AutocompleteField
      {...props}
      multiple={false}
      value={singleValue}
      onValueChange={(next) => {
        setSingleValue(next);
        onValueChange(next);
      }}
    />
  );
}

const noop = () => {};

const options: ReadonlyArray<AutocompleteFieldOption> = [
  { value: "cherry", label: "Cherry" },
  { value: "gmk", label: "GMK" },
  { value: "kat", label: "KAT", disabled: true },
  { value: "cafe", label: "Café" },
];

test("hydrates without a mismatch after pointer interaction and supports keyboard navigation", async () => {
  const container = document.createElement("div");
  document.body.append(container);
  onTestFinished(() => container.remove());
  const field = (
    <StatefulAutocomplete label="Profile" options={options} value="" onValueChange={noop} />
  );
  container.innerHTML = renderToString(field);
  document.body.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }));
  using consoleError = vi.spyOn(console, "error");
  const root = hydrateRoot(container, field);
  onTestFinished(() => root.unmount());
  const input = page.getByRole("combobox", { name: "Profile" });
  await input.click();
  await userEvent.keyboard("{ArrowDown}{Enter}");
  await expect.element(input).toHaveValue("GMK");
  expect(consoleError).not.toHaveBeenCalled();
});

test("the editable field retains its label while open and reports the chosen option", async () => {
  const inputRef = createRef<HTMLInputElement>();
  using changed = vi.fn<(value: string) => void>();
  await page.render(
    <StatefulAutocomplete
      label="Profile"
      options={options}
      value="cherry"
      ref={inputRef}
      onValueChange={changed}
    />,
  );
  const input = page.getByRole("combobox", { name: "Profile" });
  expect(inputRef.current).toBe(input.element());
  await expect.element(input).not.toHaveAttribute("readonly");
  await expect.element(input).toHaveAttribute("aria-autocomplete", "list");
  await input.click();
  await expect.element(input).toHaveValue("Cherry");
  await expect.element(page.getByRole("option", { name: "Café" })).toBeVisible();
  await expect.element(page.getByRole("option", { name: "Cherry" })).toBeVisible();
  await expect.element(page.getByRole("button", { name: "Toggle Profile options" })).toBeVisible();
  await page.getByRole("option", { name: "Café" }).click();
  await expect.element(input).toHaveValue("Café");
  await expect.element(input).toHaveFocus();
  await expect.element(input).not.toBeExpanded();
  expect(changed).toHaveBeenCalledExactlyOnceWith("cafe");
});

test("clearing an optional selection commits an empty value on blur", async () => {
  using changed = vi.fn<(value: string) => void>();
  await page.render(
    <StatefulAutocomplete
      label="Manufacturer"
      options={options}
      value="gmk"
      onValueChange={changed}
    />,
  );
  const input = page.getByRole("combobox", { name: "Manufacturer" });
  await input.click();
  await userEvent.clear(input);
  await userEvent.tab();
  await expect.element(input).toHaveValue("");
  expect(changed).toHaveBeenLastCalledWith("");
});

test("the open suggestion list leaves supporting text unobscured", async () => {
  await page.render(
    <AutocompleteField
      onValueChange={noop}
      value=""
      label="Profile"
      options={options}
      supportingText="Choose a profile."
    />,
  );
  const input = page.getByRole("combobox", { name: "Profile" });
  await input.click();
  const listbox = page.getByRole("listbox", { name: "Profile" });
  await expect.element(listbox).toBeVisible();

  const supportingText = page.getByText("Choose a profile.");
  await expect.element(input).toHaveAccessibleDescription("Choose a profile.");
  await expect
    .poll(() => {
      const popupTop = listbox.element().getBoundingClientRect().top;
      const supportingBottom = supportingText.element().getBoundingClientRect().bottom;

      return popupTop - supportingBottom;
    })
    .toBeGreaterThanOrEqual(0);
});

test("the toggle opens a long list without covering the field or selecting an option", async () => {
  using changed = vi.fn<(value: string) => void>();
  const manyOptions = Array.from({ length: 30 }, (_, index) => ({
    value: `profile-${index}`,
    label: `Profile ${index}`,
  }));
  await page.render(
    <div data-testid="field" style={{ position: "fixed", top: "45vh", left: 16 }}>
      <AutocompleteField value="" label="Profile" options={manyOptions} onValueChange={changed} />
    </div>,
  );
  const input = page.getByRole("combobox", { name: "Profile" });
  await page.getByRole("button", { name: "Toggle Profile options" }).click();
  await expect.element(input).toHaveValue("");
  expect(changed).not.toHaveBeenCalled();
  const listbox = page.getByRole("listbox", { name: "Profile" });
  await expect.element(listbox).toBeVisible();
  const fieldBounds = page.getByTestId("field").element().getBoundingClientRect();
  const popupBounds = listbox.element().getBoundingClientRect();
  expect(popupBounds.bottom <= fieldBounds.top || popupBounds.top >= fieldBounds.bottom).toBe(true);
});

test("a long list is capped at eight rows and scrolls to later choices", async () => {
  await page.viewport(1000, 900);
  const manyOptions = Array.from({ length: 20 }, (_, index) => ({
    value: `profile-${index}`,
    label: `Profile ${index}`,
  }));
  await page.render(
    <div style={{ position: "fixed", top: 24, left: 16 }}>
      <StatefulAutocomplete onValueChange={noop} value="" label="Profile" options={manyOptions} />
    </div>,
  );
  const input = page.getByRole("combobox", { name: "Profile" });
  await input.click();
  const listbox = page.getByRole("listbox", { name: "Profile" });
  await expect.element(listbox).toBeVisible();
  const popupBounds = listbox.element().getBoundingClientRect();
  const firstBounds = page
    .getByRole("option", { name: "Profile 0", exact: true })
    .element()
    .getBoundingClientRect();
  const ninthBounds = page
    .getByRole("option", { name: "Profile 8", exact: true })
    .element()
    .getBoundingClientRect();
  expect(popupBounds.height).toBeLessThanOrEqual(firstBounds.height * 8 + 4);
  expect(ninthBounds.top).toBeGreaterThanOrEqual(popupBounds.bottom - 2);
  await userEvent.keyboard(
    "{ArrowDown}{ArrowDown}{ArrowDown}{ArrowDown}{ArrowDown}{ArrowDown}{ArrowDown}{ArrowDown}{Enter}",
  );
  await expect.element(input).toHaveValue("Profile 8");
});

function renderedOptions() {
  return document.querySelectorAll('[role="option"]').length;
}

function activeOption(input: Element) {
  const id = input.getAttribute("aria-activedescendant");
  return id ? document.getElementById(id) : null;
}

test("large lists render only nearby options and keep the active option rendered", async () => {
  await page.viewport(1000, 900);
  const manyOptions = Array.from({ length: 1000 }, (_, index) => ({
    value: `designer-${index}`,
    label: `Designer ${index}`,
  }));
  await page.render(
    <div style={{ position: "fixed", top: 24, left: 16 }}>
      <StatefulAutocomplete onValueChange={noop} value="" label="Designer" options={manyOptions} />
    </div>,
  );
  expect(renderedOptions()).toBeLessThan(30);

  const input = page.getByRole("combobox", { name: "Designer" });
  await input.click();
  const listbox = page.getByRole("listbox", { name: "Designer" });
  await expect.element(listbox).toBeVisible();
  await expect.element(page.getByRole("option", { name: "Designer 7", exact: true })).toBeVisible();
  expect(renderedOptions()).toBeLessThan(30);

  for (let step = 0; step < 20; step += 1) await userEvent.keyboard("{PageDown}");
  const active = activeOption(input.element());
  expect(active).not.toBeNull();
  const position = Number(active?.getAttribute("aria-posinset"));
  expect(position).toBeGreaterThan(100);
  expect(active).toHaveAttribute("aria-setsize", "1000");
  await expect
    .poll(() => {
      const popupBounds = listbox.element().getBoundingClientRect();
      const activeBounds = active?.getBoundingClientRect();
      return (
        !!activeBounds &&
        activeBounds.top >= popupBounds.top - 1 &&
        activeBounds.bottom <= popupBounds.bottom + 1
      );
    })
    .toBe(true);
  expect(renderedOptions()).toBeLessThan(40);

  await userEvent.keyboard("{Enter}");
  await expect.element(input).toHaveValue(`Designer ${position - 1}`);
});

test("virtualized options stay in their labelled group", async () => {
  await page.viewport(1000, 900);
  const groupedOptions = ["Alpha", "Beta", "Gamma"].flatMap((group) =>
    Array.from({ length: 100 }, (_, index) => ({
      value: `${group}-${index}`,
      label: `${group} ${index}`,
      group,
    })),
  );
  await page.render(
    <div style={{ position: "fixed", top: 24, left: 16 }}>
      <StatefulAutocomplete onValueChange={noop} value="" label="Colour" options={groupedOptions} />
    </div>,
  );
  const input = page.getByRole("combobox", { name: "Colour" });
  await input.click();
  await expect
    .element(page.getByRole("group", { name: "Alpha" }).getByRole("option", { name: "Alpha 0" }))
    .toBeVisible();

  for (let step = 0; step < 20; step += 1) await userEvent.keyboard("{PageDown}");
  const active = activeOption(input.element());
  expect(active).toHaveAccessibleName(/^Beta/);
  expect(active?.closest('[role="group"]')).toHaveAccessibleName("Beta");
});

test("scrolling a group keeps its rendered options mounted", async () => {
  await page.viewport(1000, 900);
  const groupedOptions = Array.from({ length: 100 }, (_, index) => ({
    value: `alpha-${index}`,
    label: `Alpha ${index}`,
    group: "Alpha",
  }));
  await page.render(
    <div style={{ position: "fixed", top: 24, left: 16 }}>
      <StatefulAutocomplete onValueChange={noop} value="" label="Colour" options={groupedOptions} />
    </div>,
  );
  await page.getByRole("combobox", { name: "Colour" }).click();
  const listbox = page.getByRole("listbox", { name: "Colour" });
  const kept = page.getByRole("option", { name: "Alpha 12", exact: true });
  await expect.element(kept).toBeInTheDocument();
  const before = kept.element();

  listbox.element().scrollTop = before.getBoundingClientRect().height * 10;
  // The active first option stays rendered, so wait for the next one to leave.
  await expect
    .element(page.getByRole("option", { name: "Alpha 1", exact: true }))
    .not.toBeInTheDocument();
  expect(kept.element()).toBe(before);
});

test("the hidden native select mirrors only the selected values", async () => {
  const manyOptions = Array.from({ length: 200 }, (_, index) => ({
    value: `vendor-${index}`,
    label: `Vendor ${index}`,
  }));
  const result = await page.render(
    <form>
      <StatefulAutocomplete
        onValueChange={noop}
        multiple
        value={["vendor-3", "vendor-150"]}
        label="Vendors"
        options={manyOptions}
        required
      />
    </form>,
  );
  const select = result.container.querySelector("select");
  expect([...(select?.options ?? [])].map((option) => option.value)).toEqual([
    "vendor-3",
    "vendor-150",
  ]);
  expect(select?.checkValidity()).toBe(true);
});

test("the list opens above a field near the bottom of a small viewport", async () => {
  await page.viewport(375, 500);
  const manyOptions = Array.from({ length: 20 }, (_, index) => ({
    value: `profile-${index}`,
    label: `Profile ${index}`,
  }));
  await page.render(
    <div data-testid="field" style={{ position: "fixed", bottom: 24, left: 16 }}>
      <AutocompleteField
        onValueChange={noop}
        value=""
        label="Profile"
        options={manyOptions}
        supportingText="Choose a profile."
      />
    </div>,
  );
  await page.getByRole("button", { name: "Toggle Profile options" }).click();
  const listbox = page.getByRole("listbox", { name: "Profile" });
  await expect.element(listbox).toBeVisible();
  const fieldBounds = page.getByTestId("field").element().getBoundingClientRect();
  const popupBounds = listbox.element().getBoundingClientRect();
  expect(popupBounds.bottom).toBeLessThanOrEqual(fieldBounds.top);
  expect(popupBounds.top).toBeGreaterThanOrEqual(0);
});

test("a capped list stays below when its visible height fits, including after repositioning", async () => {
  await page.viewport(1000, 1100);
  const manyOptions = Array.from({ length: 30 }, (_, index) => ({
    value: `profile-${index}`,
    label: `Profile ${index}`,
  }));
  await page.render(
    <div data-testid="field" style={{ position: "fixed", top: 800, left: 16 }}>
      <AutocompleteField onValueChange={noop} value="" label="Profile" options={manyOptions} />
    </div>,
  );
  await page.getByRole("button", { name: "Toggle Profile options" }).click();
  const field = page.getByTestId("field").element();
  const listbox = page.getByRole("listbox", { name: "Profile" });
  await expect.element(listbox).toBeVisible();
  expect(listbox.element().getBoundingClientRect().bottom).toBeLessThanOrEqual(
    field.getBoundingClientRect().top,
  );
  field.style.top = "600px";
  window.dispatchEvent(new Event("resize"));
  await expect
    .poll(
      () => listbox.element().getBoundingClientRect().top >= field.getBoundingClientRect().bottom,
    )
    .toBe(true);
});

test("the positioning fallback keeps a long list above the field without selecting on toggle", async () => {
  await page.viewport(375, 500);
  const supports = CSS.supports.bind(CSS);
  using supportMock = vi.spyOn(CSS, "supports").mockImplementation((property, value?: string) => {
    if (property === "position-area: block-end") return false;
    return value === undefined ? supports(property) : supports(property, value);
  });
  using changed = vi.fn<(value: string) => void>();
  const manyOptions = Array.from({ length: 20 }, (_, index) => ({
    value: `profile-${index}`,
    label: `Profile ${index}`,
  }));
  await page.render(
    <>
      <style>{code.css`
        .autocomplete-field__popup {
          position-area: none !important;
          left: var(--menu-left) !important;
          top: var(--menu-top) !important;
        }
      `}</style>
      <div data-testid="field" style={{ position: "fixed", bottom: 24, left: 16 }}>
        <AutocompleteField value="" label="Profile" options={manyOptions} onValueChange={changed} />
      </div>
    </>,
  );
  await page.getByRole("button", { name: "Toggle Profile options" }).click();
  const listbox = page.getByRole("listbox", { name: "Profile" });
  await expect.element(listbox).toBeVisible();
  expect(supportMock).toHaveBeenCalledWith("position-area: block-end");
  expect(changed).not.toHaveBeenCalled();
  const fieldBounds = page.getByTestId("field").element().getBoundingClientRect();
  const popupBounds = listbox.element().getBoundingClientRect();
  expect(popupBounds.bottom).toBeLessThanOrEqual(fieldBounds.top);
  expect(popupBounds.top).toBeGreaterThanOrEqual(0);
});

test("arrows skip disabled options without selecting, composing Enter is ignored, and Escape/Tab dismiss", async () => {
  using changed = vi.fn<(value: string) => void>();
  await page.render(
    <>
      <StatefulAutocomplete label="Profile" options={options} value="gmk" onValueChange={changed} />
      <Button>Next</Button>
    </>,
  );
  const input = page.getByRole("combobox", { name: "Profile" });
  await userEvent.tab();
  await expect.element(input).toHaveFocus();
  await userEvent.keyboard("{ArrowDown}{ArrowDown}{ArrowDown}");
  const disabled = page.getByRole("option", { name: "KAT" });
  await expect.element(disabled).toBeDisabled();
  const cafe = page.getByRole("option", { name: "Café" });
  await expect.element(input).toHaveAttribute("aria-activedescendant", cafe.element().id);
  await expect.element(cafe).toHaveAttribute("aria-selected", "false");
  expect(changed).not.toHaveBeenCalled();
  const composingEnter = new KeyboardEvent("keydown", {
    key: "Enter",
    bubbles: true,
    isComposing: true,
  });
  const composingEscape = new KeyboardEvent("keydown", {
    key: "Escape",
    bubbles: true,
    isComposing: true,
  });
  input.element().dispatchEvent(composingEnter);
  input.element().dispatchEvent(composingEscape);
  expect(changed).not.toHaveBeenCalled();
  await expect.element(input).toBeExpanded();
  await userEvent.keyboard("{Enter}");
  expect(changed).toHaveBeenCalledExactlyOnceWith("cafe");
  await input.click();
  await userEvent.keyboard("{ArrowUp}");
  await userEvent.keyboard("{Escape}");
  await expect.element(input).toHaveValue("Café");
  await expect.element(input).toHaveFocus();
  await expect.element(input).not.toHaveAttribute("aria-activedescendant");
  await userEvent.keyboard("{ArrowDown}");
  await userEvent.tab();
  await expect.element(page.getByRole("button", { name: "Next" })).toHaveFocus();
  await expect.element(input).not.toBeExpanded();
});

test("opening starts on the first enabled option", async () => {
  await page.render(
    <AutocompleteField
      onValueChange={noop}
      value=""
      label="Profile"
      options={[
        { value: "unavailable", label: "Unavailable", disabled: true },
        { value: "available", label: "Available" },
      ]}
    />,
  );
  const input = page.getByRole("combobox", { name: "Profile" });
  await input.click();
  const unavailable = page.getByRole("option", { name: "Unavailable" });
  const available = page.getByRole("option", { name: "Available" });
  await expect.element(unavailable).toBeDisabled();
  await expect.element(input).toHaveAttribute("aria-activedescendant", available.element().id);
});

test("multiple selection shows comma-separated labels and toggles in place", async () => {
  using changed = vi.fn<(values: ReadonlyArray<string>) => void>();
  await page.render(
    <StatefulAutocomplete
      label="Profiles"
      options={options}
      multiple
      value={[]}
      onValueChange={changed}
      color="vibrant"
    />,
  );
  const input = page.getByRole("combobox", { name: "Profiles" });
  await input.click();
  await expect
    .element(page.getByRole("listbox", { name: "Profiles" }))
    .toHaveAttribute("aria-multiselectable", "true");
  await page.getByRole("option", { name: "GMK" }).click();
  await page.getByRole("option", { name: "Cherry" }).click();
  await expect.element(input).toHaveValue("GMK, Cherry");
  await expect.element(input).toHaveFocus();
  await expect.element(input).toBeExpanded();
  await expect
    .element(page.getByRole("option", { name: "GMK" }))
    .toHaveAttribute("aria-selected", "true");
  await page.getByRole("option", { name: "Cherry" }).click();
  await expect.element(input).toBeExpanded();
  await expect
    .element(page.getByRole("option", { name: "Cherry" }))
    .toHaveAttribute("aria-selected", "false");
  await page.getByRole("option", { name: "Cherry" }).click();
  await page.getByRole("option", { name: "GMK" }).click();
  await expect.element(input).toHaveValue("Cherry");
  await page.getByRole("option", { name: "GMK" }).click();
  expect(changed).toHaveBeenLastCalledWith(["cherry", "gmk"]);
  await page.getByRole("option", { name: "Cherry" }).click();
  await page.getByRole("option", { name: "GMK" }).click();
  await expect.element(input).toHaveFocus();
  await expect.element(input).toHaveValue("");
  expect(changed).toHaveBeenLastCalledWith([]);
  await expect.element(page.getByRole("button", { name: /^Remove/ })).not.toBeInTheDocument();
});

test("a custom selection summary preserves searching and selection", async () => {
  using changed = vi.fn<(values: ReadonlyArray<string>) => void>();
  await page.render(
    <StatefulAutocomplete
      label="Profiles"
      options={options}
      multiple
      value={["cherry", "gmk"]}
      formatSelection={(selected) =>
        selected.length === 0
          ? "No profiles selected"
          : selected.length === 1
            ? selected.map((option) => option.label).join("")
            : `${selected.length} profiles selected`
      }
      onValueChange={changed}
    />,
  );
  const input = page.getByRole("combobox", { name: "Profiles" });
  await expect.element(input).toHaveValue("2 profiles selected");
  await input.click();
  await userEvent.keyboard("caf");
  await expect.element(page.getByRole("option", { name: "Café" })).toBeVisible();
  await expect.element(page.getByRole("option", { name: "Cherry" })).not.toBeInTheDocument();
  expect(changed).not.toHaveBeenCalled();
  await userEvent.keyboard("{Escape}");
  await expect.element(input).toHaveValue("2 profiles selected");
  await input.click();
  await userEvent.keyboard("{Backspace}");
  await expect.element(input).toHaveValue("");
  await userEvent.keyboard("{Escape}");
  await input.click();
  await userEvent.keyboard("caf");
  await page.getByRole("option", { name: "Café" }).click();
  await expect.element(input).toHaveValue("3 profiles selected");
  await expect.element(input).toBeExpanded();
  expect(changed).toHaveBeenLastCalledWith(["cherry", "gmk", "cafe"]);
  await page.getByRole("option", { name: "GMK" }).click();
  await page.getByRole("option", { name: "Café" }).click();
  await expect.element(input).toHaveValue("Cherry");
  await page.getByRole("option", { name: "Cherry" }).click();
  await expect.element(input).toHaveValue("No profiles selected");
  await userEvent.keyboard("caf");
  await expect.element(input).toHaveValue("caf");
  await userEvent.keyboard("{Escape}");
  await input.click();
  await userEvent.keyboard("Café{Tab}");
  await expect.element(input).toHaveValue("Café");
  expect(changed).toHaveBeenLastCalledWith(["cafe"]);
});

test("custom summaries include saved freeform values and their labels", async () => {
  await page.render(
    <StatefulAutocomplete
      onValueChange={noop}
      label="Profiles"
      options={options}
      multiple
      allowUnknown
      value={["cherry", "custom"]}
      formatSelection={(selected) =>
        selected.map((option) => `${option.label} (${option.value})`).join(" / ")
      }
    />,
  );
  const input = page.getByRole("combobox", { name: "Profiles" });
  await expect.element(input).toHaveValue("Cherry (cherry) / custom (custom)");
  await input.click();
  await userEvent.keyboard("another{Enter}");
  await expect.element(input).toHaveValue("Cherry (cherry) / custom (custom) / another (another)");
});

test("pasting a search replaces the custom selection summary", async () => {
  await page.render(
    <>
      <input
        aria-label="Search text"
        defaultValue="caf"
        onFocus={(event) => event.currentTarget.select()}
      />
      <StatefulAutocomplete
        onValueChange={noop}
        label="Profiles"
        options={options}
        multiple
        value={["cherry", "gmk"]}
        formatSelection={(selected) => `${selected.length} profiles selected`}
      />
    </>,
  );
  await page.getByRole("textbox", { name: "Search text" }).click();
  await userEvent.copy();
  const input = page.getByRole("combobox", { name: "Profiles" });
  await input.click();
  await input.click();
  await userEvent.paste();
  await expect.element(input).toHaveValue("caf");
  await expect.element(page.getByRole("option", { name: "Café" })).toBeVisible();
});

test("controlled values remain authoritative after choosing and rerendering", async () => {
  using changed = vi.fn<(value: string) => void>();
  const inputRef = createRef<HTMLInputElement>();
  const renderField = (value: string) => (
    <AutocompleteField
      label="Profile"
      options={options}
      value={value}
      ref={inputRef}
      onValueChange={changed}
    />
  );
  const { rerender } = await page.render(renderField("gmk"));
  const input = page.getByRole("combobox", { name: "Profile" });
  const original = inputRef.current;
  await input.click();
  await page.getByRole("option", { name: "Cherry" }).click();
  expect(changed).toHaveBeenCalledExactlyOnceWith("cherry");
  await expect.element(input).toHaveValue("GMK");
  await input.fill("caf");
  await rerender(renderField("cherry"));
  expect(inputRef.current).toBe(original);
  await expect.element(input).toHaveValue("Cherry");
  await userEvent.keyboard("{Escape}");
  await expect.element(input).toHaveValue("Cherry");
  expect(changed).toHaveBeenCalledTimes(1);
  await input.fill("cafe");
  await userEvent.tab();
  expect(changed).toHaveBeenLastCalledWith("cafe");
  await expect.element(input).toHaveValue("Cherry");
});

test("required selection blocks submission, shows feedback, and focuses the first field", async () => {
  const formRef = createRef<HTMLFormElement>();
  using submitted = vi.fn<() => void>();
  await page.render(
    <form
      ref={formRef}
      onSubmit={(event) => {
        event.preventDefault();
        submitted();
      }}
    >
      <StatefulAutocomplete
        label="Profile"
        options={options}
        value=""
        onValueChange={noop}
        required
      />
      <StatefulAutocomplete
        label="Another profile"
        options={options}
        value=""
        onValueChange={noop}
        required
      />
      <Button type="submit">Save</Button>
    </form>,
  );
  const input = page.getByRole("combobox", { name: "Profile" });
  await expect.element(input).not.toHaveAttribute("aria-invalid", "true");
  await expect.element(input).toHaveAttribute("aria-required", "true");
  await page.getByRole("button", { name: "Save" }).click();
  expect(submitted).not.toHaveBeenCalled();
  await expect.element(input).toHaveFocus();
  await expect.element(input).toHaveAttribute("aria-invalid", "true");
  const native = formRef.current?.querySelector("select");
  if (!native) throw new Error("Missing profile validation control.");
  await expect
    .element(input)
    .toHaveAccessibleDescription(expect.stringContaining(native.validationMessage));
  await page.getByRole("option", { name: "GMK" }).click();
  await expect.element(input).not.toHaveAttribute("aria-invalid", "true");
  const other = page.getByRole("combobox", { name: "Another profile" });
  await other.click();
  await page
    .getByRole("listbox", { name: "Another profile" })
    .getByRole("option", { name: "Cherry" })
    .click();
  await page.getByRole("button", { name: "Save" }).click();
  expect(submitted).toHaveBeenCalledOnce();
});

const renderFields = (disabled: boolean) => (
  <>
    <AutocompleteField
      label="Profile"
      options={options}
      value="gmk"
      onValueChange={noop}
      disabled={disabled}
    />
    <fieldset disabled>
      <legend>Unavailable</legend>
      <AutocompleteField label="Other" options={options} value="cherry" onValueChange={noop} />
    </fieldset>
  </>
);

test("disabling an open picker closes it and disabled fieldsets disable the field", async () => {
  const { rerender } = await page.render(renderFields(false));
  const input = page.getByRole("combobox", { name: "Profile" });
  await input.click();
  await expect.element(input).toBeExpanded();
  await rerender(renderFields(true));
  await expect.element(input).toBeDisabled();
  await expect.element(input).not.toBeExpanded();
  await expect.element(page.getByRole("combobox", { name: "Other" })).toBeDisabled();
});

test("typing filters labels by case-insensitive and accent-insensitive substrings without selecting", async () => {
  using changed = vi.fn<(value: string) => void>();
  await page.render(
    <StatefulAutocomplete
      label="Profile"
      value="gmk"
      onValueChange={changed}
      options={[
        { value: "cherry", label: "Cherry" },
        { value: "gmk", label: "GMK" },
        { value: "disabled", label: "Cannon", disabled: true },
        { value: "cafe", label: "Café" },
      ]}
    />,
  );
  const input = page.getByRole("combobox", { name: "Profile" });
  await userEvent.tab();
  await userEvent.keyboard("c");
  await expect.element(input).toHaveValue("c");
  const cafe = page.getByRole("option", { name: "Café" });
  await expect.element(page.getByRole("option", { name: "Cherry" })).toBeVisible();
  await expect.element(page.getByRole("option", { name: "Cannon" })).toBeDisabled();
  await expect.element(page.getByRole("option", { name: "GMK" })).not.toBeInTheDocument();
  await userEvent.keyboard("{ArrowDown}");
  await expect
    .element(input)
    .toHaveAttribute(
      "aria-activedescendant",
      page.getByRole("option", { name: "Cherry" }).element().id,
    );
  await userEvent.keyboard("{ArrowDown}");
  await expect.element(input).toHaveAttribute("aria-activedescendant", cafe.element().id);
  expect(changed).not.toHaveBeenCalled();
  await input.fill("AF");
  await expect.element(cafe).toBeVisible();
  await expect.element(page.getByRole("option", { name: "Cherry" })).not.toBeInTheDocument();
  await expect.element(input).not.toHaveAttribute("aria-activedescendant");
  expect(changed).not.toHaveBeenCalled();
  await input.fill("cafe");
  await userEvent.keyboard(" ");
  await expect.element(input).toHaveValue("cafe ");
  expect(changed).not.toHaveBeenCalled();
  await userEvent.keyboard("{Escape}");
  await expect.element(input).toHaveValue("GMK");
  expect(changed).not.toHaveBeenCalled();
  await userEvent.keyboard("{ArrowDown}");
  await expect
    .element(input)
    .toHaveAttribute(
      "aria-activedescendant",
      page.getByRole("option", { name: "Cherry" }).element().id,
    );
  await userEvent.keyboard("{Escape}");
  await input.fill("caf");
  await userEvent.keyboard("{ArrowDown}{Enter}");
  expect(changed).toHaveBeenCalledExactlyOnceWith("cafe");
  await expect.element(input).toHaveValue("Café");
  await expect.element(input).not.toBeExpanded();
});

test("text editing keys preserve the field while arrows open an empty menu", async () => {
  await page.render(
    <AutocompleteField onValueChange={noop} value="" label="Profile" options={[]} />,
  );
  const input = page.getByRole("combobox", { name: "Profile" });
  await userEvent.tab();
  await userEvent.keyboard("{Home}{End}");
  await expect.element(input).not.toBeExpanded();
  await userEvent.keyboard("{ArrowDown}");
  await expect.element(input).toBeExpanded();
  await expect.element(input).not.toHaveAttribute("aria-activedescendant");
  await expect.element(page.getByRole("listbox", { name: "Profile" })).toBeVisible();
  await expect.element(page.getByRole("status")).toHaveTextContent("No matching options.");
  await userEvent.keyboard("{Escape}{ArrowUp}");
  await expect.element(input).toBeExpanded();
  await expect.element(page.getByRole("listbox", { name: "Profile" })).toBeVisible();
  await userEvent.keyboard("{Escape}");
  await expect.element(input).not.toBeExpanded();
  await expect.element(input).toHaveFocus();
});

test("blur commits an exact enabled label once as its option value, not the query", async () => {
  using changed = vi.fn<(value: string) => void>();
  await page.render(
    <div style={{ display: "flex", alignItems: "flex-start", gap: 16 }}>
      <StatefulAutocomplete
        label="Profile"
        options={options}
        value=""
        required
        onValueChange={changed}
      />
      <Button>Next</Button>
    </div>,
  );
  const input = page.getByRole("combobox", { name: "Profile" });
  await input.fill("  CAFE  ");
  expect(changed).not.toHaveBeenCalled();
  await page.getByText("Next", { exact: true }).click();
  expect(changed).toHaveBeenCalledExactlyOnceWith("cafe");
  await expect.element(input).toHaveValue("Café");
  await expect.element(input).not.toBeExpanded();
});

test("blur discards partial, unknown, disabled and ambiguous labels without changing selection", async () => {
  using changed = vi.fn<(value: string) => void>();
  await page.render(
    <div style={{ display: "flex", alignItems: "flex-start", gap: 16 }}>
      <StatefulAutocomplete
        label="Profile"
        options={[...options, { value: "another-gmk", label: "GMK" }]}
        value="cherry"
        onValueChange={changed}
      />
      <Button>Next</Button>
    </div>,
  );
  const input = page.getByRole("combobox", { name: "Profile" });
  await input.fill("caf");
  await userEvent.tab();
  await expect.element(input).toHaveValue("Cherry");
  await input.fill("missing");
  await expect.element(page.getByRole("status")).toHaveTextContent("No matching options.");
  await expect.element(input).not.toHaveAttribute("aria-activedescendant");
  await page.getByText("Next", { exact: true }).click();
  await expect.element(input).toHaveValue("Cherry");
  await input.fill("KAT");
  await userEvent.tab();
  await expect.element(input).toHaveValue("Cherry");
  await input.fill("GMK");
  await userEvent.tab();
  await expect.element(input).toHaveValue("Cherry");
  expect(changed).not.toHaveBeenCalled();
});

test("multiple filtering adds exact matches on blur and clears the query after an explicit choice", async () => {
  using changed = vi.fn<(values: ReadonlyArray<string>) => void>();
  await page.render(
    <>
      <StatefulAutocomplete
        label="Profiles"
        options={options}
        multiple
        value={["cherry"]}
        onValueChange={changed}
      />
      <Button>Next</Button>
    </>,
  );
  const input = page.getByRole("combobox", { name: "Profiles" });
  await input.fill("gmk");
  expect(changed).not.toHaveBeenCalled();
  await userEvent.tab();
  expect(changed).toHaveBeenCalledExactlyOnceWith(["cherry", "gmk"]);
  await expect.element(input).toHaveValue("Cherry, GMK");
  await input.fill("GMK");
  await userEvent.tab();
  expect(changed).toHaveBeenCalledTimes(1);
  await input.fill("caf");
  await userEvent.keyboard("{ArrowDown}{Enter}");
  expect(changed).toHaveBeenLastCalledWith(["cherry", "gmk", "cafe"]);
  await expect.element(input).toHaveValue("Cherry, GMK, Café");
  await expect.element(input).toBeExpanded();
  await userEvent.keyboard("gmk");
  await expect.element(input).toHaveValue("gmk");
  await expect.element(page.getByRole("option", { name: "Café" })).not.toBeInTheDocument();
  await userEvent.keyboard("{ArrowDown}{Enter}");
  expect(changed).toHaveBeenLastCalledWith(["cherry", "cafe"]);
  await expect.element(input).toHaveValue("Cherry, Café");
});

test("freeform mode commits unknown text and resolves known labels", async () => {
  using changed = vi.fn<(value: string) => void>();
  await page.render(
    <div style={{ display: "flex", alignItems: "flex-start", gap: 16 }}>
      <StatefulAutocomplete
        label="Profile"
        options={options}
        allowUnknown
        required
        value="Custom"
        onValueChange={changed}
      />
      <Button>Next</Button>
    </div>,
  );
  const input = page.getByRole("combobox", { name: "Profile" });
  await expect.element(input).toHaveValue("Custom");
  await input.fill("Another custom");
  expect(changed).not.toHaveBeenCalled();
  await page.getByText("Next", { exact: true }).click();
  expect(changed).toHaveBeenCalledExactlyOnceWith("Another custom");
  await input.fill("KAT");
  await userEvent.keyboard("{Enter}");
  await expect.element(input).toHaveValue("Another custom");
  expect(changed).toHaveBeenCalledTimes(1);
  await input.fill("Ch");
  await expect.element(input).not.toHaveAttribute("aria-activedescendant");
  await userEvent.keyboard("{Enter}");
  expect(changed).toHaveBeenLastCalledWith("Ch");
  await expect.element(input).toHaveValue("Ch");
  await input.fill("GMK");
  await page.getByText("Next", { exact: true }).click();
  expect(changed).toHaveBeenLastCalledWith("gmk");
  await input.fill("");
  await userEvent.keyboard("{Enter}");
  expect(changed).toHaveBeenLastCalledWith("");
  await expect.element(input).toHaveValue("");
});

test("multiple freeform values commit on Enter or blur alongside known option values", async () => {
  using changed = vi.fn<(values: ReadonlyArray<string>) => void>();
  await page.render(
    <div style={{ display: "flex", alignItems: "flex-start", gap: 16 }}>
      <StatefulAutocomplete
        label="Profiles"
        options={options}
        multiple
        allowUnknown
        value={["cherry", "custom"]}
        onValueChange={changed}
      />
      <Button>Next</Button>
    </div>,
  );
  const input = page.getByRole("combobox", { name: "Profiles" });
  await input.fill("another");
  expect(changed).not.toHaveBeenCalled();
  await userEvent.keyboard("{Enter}");
  expect(changed).toHaveBeenCalledExactlyOnceWith(["cherry", "custom", "another"]);
  await expect.element(input).toHaveValue("Cherry, custom, another");
  await input.fill("CAFE");
  await page.getByText("Next", { exact: true }).click();
  expect(changed).toHaveBeenLastCalledWith(["cherry", "custom", "another", "cafe"]);
  await input.fill("custom");
  await userEvent.tab();
  expect(changed).toHaveBeenCalledTimes(2);
  await expect.element(input).toHaveValue("Cherry, custom, another, Café");
});

test("native reset keeps the current controlled selection without callbacks", async () => {
  using changed = vi.fn<(value: string) => void>();
  await page.render(
    <form>
      <StatefulAutocomplete label="Profile" options={options} value="gmk" onValueChange={changed} />
      <Button type="reset">Reset</Button>
    </form>,
  );
  const input = page.getByRole("combobox", { name: "Profile" });
  await input.click();
  await page.getByRole("option", { name: "Cherry" }).click();
  await expect.element(input).toHaveValue("Cherry");
  expect(changed).toHaveBeenCalledExactlyOnceWith("cherry");

  await page.getByRole("button", { name: "Reset" }).click();
  await expect.element(input).toHaveValue("Cherry");
  await expect.poll(() => document.querySelector("select")?.value).toBe("cherry");
  expect(changed).toHaveBeenCalledOnce();
});
