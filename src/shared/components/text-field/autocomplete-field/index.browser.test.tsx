import { createRef } from "react";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { expect, onTestFinished, test, vi } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";

import { Button } from "#/shared/components/buttons/button";
import { code } from "#/utils";

import { AutocompleteField } from ".";
import type { AutocompleteFieldOption } from ".";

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
  const field = <AutocompleteField label="Profile" options={options} />;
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

test("the editable field retains its label while open and submits the chosen option", async () => {
  const inputRef = createRef<HTMLInputElement>();
  const submitted = vi.fn<(data: FormData) => void>();
  const changed = vi.fn<(value: string) => void>();
  await page.render(
    <form
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        submitted(data);
      }}
    >
      <AutocompleteField
        label="Profile"
        name="profile"
        options={options}
        defaultValue="cherry"
        ref={inputRef}
        onValueChange={changed}
      />
      <Button type="submit">Save</Button>
    </form>,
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
  await page.getByRole("button", { name: "Save" }).click();
  expect(submitted.mock.calls[0]?.[0].get("profile")).toBe("cafe");
  expect(submitted.mock.calls[0]?.[0].getAll("profile")).toEqual(["cafe"]);
});

test("clearing an optional selection commits an empty value on blur", async () => {
  const changed = vi.fn<(value: string) => void>();
  await page.render(
    <AutocompleteField
      label="Manufacturer"
      options={options}
      defaultValue="gmk"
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
    <AutocompleteField label="Profile" options={options} supportingText="Choose a profile." />,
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
  const changed = vi.fn<(value: string) => void>();
  const manyOptions = Array.from({ length: 30 }, (_, index) => ({
    value: `profile-${index}`,
    label: `Profile ${index}`,
  }));
  await page.render(
    <div data-testid="field" style={{ position: "fixed", top: "45vh", left: 16 }}>
      <AutocompleteField label="Profile" options={manyOptions} onValueChange={changed} />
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
      <AutocompleteField label="Profile" options={manyOptions} />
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

test("the list opens above a field near the bottom of a small viewport", async () => {
  await page.viewport(375, 500);
  const manyOptions = Array.from({ length: 20 }, (_, index) => ({
    value: `profile-${index}`,
    label: `Profile ${index}`,
  }));
  await page.render(
    <div data-testid="field" style={{ position: "fixed", bottom: 24, left: 16 }}>
      <AutocompleteField label="Profile" options={manyOptions} supportingText="Choose a profile." />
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
      <AutocompleteField label="Profile" options={manyOptions} />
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
  const changed = vi.fn<(value: string) => void>();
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
        <AutocompleteField label="Profile" options={manyOptions} onValueChange={changed} />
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
  const changed = vi.fn<(value: string) => void>();
  await page.render(
    <>
      <AutocompleteField
        label="Profile"
        options={options}
        defaultValue="gmk"
        onValueChange={changed}
      />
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

test("multiple selection shows comma-separated labels, toggles in place, and submits repeated values", async () => {
  const submitted = vi.fn<(data: FormData) => void>();
  await page.render(
    <form
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        submitted(data);
      }}
    >
      <AutocompleteField
        label="Profiles"
        name="profiles"
        options={options}
        multiple
        color="vibrant"
      />
      <Button type="submit">Save</Button>
    </form>,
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
  await userEvent.keyboard("{Escape}");
  await page.getByRole("button", { name: "Save" }).click();
  expect(submitted.mock.calls[0]?.[0].getAll("profiles")).toEqual(["cherry", "gmk"]);
  await input.click();
  await page.getByRole("option", { name: "Cherry" }).click();
  await page.getByRole("option", { name: "GMK" }).click();
  await expect.element(input).toHaveFocus();
  await expect.element(input).toHaveValue("");
  await expect.element(page.getByRole("button", { name: /^Remove/ })).not.toBeInTheDocument();
  await userEvent.keyboard("{Escape}");
  await page.getByRole("button", { name: "Save" }).click();
  expect(submitted.mock.calls[1]?.[0].getAll("profiles")).toEqual([]);
});

test("a custom selection summary preserves searching, selection, and form values", async () => {
  const submitted = vi.fn<(data: FormData) => void>();
  const changed = vi.fn<(values: ReadonlyArray<string>) => void>();
  await page.render(
    <form
      onSubmit={(event) => {
        event.preventDefault();
        submitted(new FormData(event.currentTarget));
      }}
    >
      <AutocompleteField
        label="Profiles"
        name="profiles"
        options={options}
        multiple
        defaultValue={["cherry", "gmk"]}
        formatSelection={(selected) =>
          selected.length === 0
            ? "No profiles selected"
            : selected.length === 1
              ? selected.map((option) => option.label).join("")
              : `${selected.length} profiles selected`
        }
        onValueChange={changed}
      />
      <Button type="submit">Save</Button>
      <Button type="reset">Reset</Button>
    </form>,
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
  await page.getByRole("button", { name: "Reset" }).click();
  await expect.element(input).toHaveValue("2 profiles selected");
  await input.click();
  await userEvent.keyboard("Café{Tab}");
  await expect.element(input).toHaveValue("3 profiles selected");
  await page.getByRole("button", { name: "Save" }).click();
  expect(submitted.mock.calls[0]?.[0].getAll("profiles")).toEqual(["cherry", "gmk", "cafe"]);
});

test("custom summaries include saved freeform values and their labels", async () => {
  await page.render(
    <AutocompleteField
      label="Profiles"
      options={options}
      multiple
      allowUnknown
      defaultValue={["cherry", "custom"]}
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
      <AutocompleteField
        label="Profiles"
        options={options}
        multiple
        defaultValue={["cherry", "gmk"]}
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

test("controlled values remain authoritative after choosing, rerendering, and native reset", async () => {
  const changed = vi.fn<(value: string) => void>();
  const submitted = vi.fn<(data: FormData) => void>();
  const inputRef = createRef<HTMLInputElement>();
  const renderForm = (value: string) => (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        submitted(data);
      }}
    >
      <AutocompleteField
        label="Profile"
        name="profile"
        options={options}
        value={value}
        ref={inputRef}
        onValueChange={changed}
      />
      <Button type="reset">Reset</Button>
      <Button type="submit">Save</Button>
    </form>
  );
  const { rerender } = await page.render(renderForm("gmk"));
  const input = page.getByRole("combobox", { name: "Profile" });
  const original = inputRef.current;
  await input.click();
  await page.getByRole("option", { name: "Cherry" }).click();
  expect(changed).toHaveBeenCalledExactlyOnceWith("cherry");
  await expect.element(input).toHaveValue("GMK");
  await input.fill("caf");
  await rerender(renderForm("cherry"));
  expect(inputRef.current).toBe(original);
  await expect.element(input).toHaveValue("Cherry");
  await userEvent.keyboard("{Escape}");
  await expect.element(input).toHaveValue("Cherry");
  expect(changed).toHaveBeenCalledTimes(1);
  await page.getByRole("button", { name: "Reset" }).click();
  await expect.element(input).toHaveValue("Cherry");
  await input.fill("cafe");
  await userEvent.tab();
  expect(changed).toHaveBeenLastCalledWith("cafe");
  await expect.element(input).toHaveValue("Cherry");
  await page.getByRole("button", { name: "Save" }).click();
  expect(submitted.mock.calls[0]?.[0].get("profile")).toBe("cherry");
});

test("required selection blocks submission, shows feedback, and focuses the first field", async () => {
  const formRef = createRef<HTMLFormElement>();
  const submitted = vi.fn<(data: FormData) => void>();
  await page.render(
    <form
      ref={formRef}
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        submitted(data);
      }}
    >
      <AutocompleteField label="Profile" name="profile" options={options} required />
      <AutocompleteField label="Another profile" name="other" options={options} required />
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
  const native = formRef.current?.elements.namedItem("profile");
  if (!(native instanceof HTMLSelectElement)) throw new Error("Missing profile form control.");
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
  expect(submitted.mock.calls[0]?.[0].get("profile")).toBe("gmk");
  expect(submitted.mock.calls[0]?.[0].get("other")).toBe("cherry");
});

test("external forms reset defaults repeatedly and canceled reset preserves the current selection", async () => {
  const submitted = vi.fn<(data: FormData) => void>();
  const renderForm = (cancel: boolean) => (
    <>
      <AutocompleteField
        label="Profile"
        name="profile"
        form="external"
        options={options}
        defaultValue="cherry"
      />
      <form
        id="external"
        onReset={(event) => {
          if (cancel) event.preventDefault();
        }}
        onSubmit={(event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          submitted(data);
        }}
      >
        <Button type="reset">Reset</Button>
        <Button type="submit">Save</Button>
      </form>
    </>
  );
  const { rerender } = await page.render(renderForm(true));
  const input = page.getByRole("combobox", { name: "Profile" });
  await input.click();
  await page.getByRole("option", { name: "GMK" }).click();
  await page.getByRole("button", { name: "Reset" }).click();
  await expect.element(input).toHaveValue("GMK");
  await page.getByRole("button", { name: "Save" }).click();
  expect(submitted.mock.calls[0]?.[0].get("profile")).toBe("gmk");
  await rerender(renderForm(false));
  await page.getByRole("button", { name: "Reset" }).click();
  await expect.element(input).toHaveValue("Cherry");
  await page.getByRole("button", { name: "Reset" }).click();
  await page.getByRole("button", { name: "Save" }).click();
  expect(submitted.mock.calls[1]?.[0].get("profile")).toBe("cherry");
});

test("disabling an open picker closes it and disabled fields are omitted from form data", async () => {
  const submitted = vi.fn<(data: FormData) => void>();
  const renderForm = (disabled: boolean) => (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        submitted(data);
      }}
    >
      <AutocompleteField
        label="Profile"
        name="profile"
        options={options}
        defaultValue="gmk"
        disabled={disabled}
      />
      <fieldset disabled>
        <legend>Unavailable</legend>
        <AutocompleteField label="Other" name="other" options={options} defaultValue="cherry" />
      </fieldset>
      <Button type="submit">Save</Button>
    </form>
  );
  const { rerender } = await page.render(renderForm(false));
  const input = page.getByRole("combobox", { name: "Profile" });
  await input.click();
  await expect.element(input).toBeExpanded();
  await rerender(renderForm(true));
  await expect.element(input).toBeDisabled();
  await expect.element(input).not.toBeExpanded();
  await expect.element(page.getByRole("combobox", { name: "Other" })).toBeDisabled();
  await page.getByRole("button", { name: "Save" }).click();
  expect(submitted.mock.calls[0]?.[0].has("profile")).toBe(false);
  expect(submitted.mock.calls[0]?.[0].has("other")).toBe(false);
});

test("typing filters labels by case-insensitive and accent-insensitive substrings without selecting", async () => {
  const changed = vi.fn<(value: string) => void>();
  await page.render(
    <AutocompleteField
      label="Profile"
      defaultValue="gmk"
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
  await page.render(<AutocompleteField label="Profile" options={[]} />);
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

test("blur commits an exact enabled label once and submits its option value, not the query", async () => {
  const changed = vi.fn<(value: string) => void>();
  const submitted = vi.fn<(data: FormData) => void>();
  await page.render(
    <form
      style={{ display: "flex", alignItems: "flex-start", gap: 16 }}
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        submitted(data);
      }}
    >
      <AutocompleteField
        label="Profile"
        name="profile"
        options={options}
        required
        onValueChange={changed}
      />
      <Button type="submit">Save</Button>
    </form>,
  );
  const input = page.getByRole("combobox", { name: "Profile" });
  await input.fill("  CAFE  ");
  expect(changed).not.toHaveBeenCalled();
  await page.getByText("Save", { exact: true }).click();
  expect(changed).toHaveBeenCalledExactlyOnceWith("cafe");
  expect(submitted.mock.calls[0]?.[0].get("profile")).toBe("cafe");
  await expect.element(input).toHaveValue("Café");
  await expect.element(input).not.toBeExpanded();
});

test("blur discards partial, unknown, disabled and ambiguous labels without changing selection", async () => {
  const changed = vi.fn<(value: string) => void>();
  await page.render(
    <div style={{ display: "flex", alignItems: "flex-start", gap: 16 }}>
      <AutocompleteField
        label="Profile"
        options={[...options, { value: "another-gmk", label: "GMK" }]}
        defaultValue="cherry"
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
  const changed = vi.fn<(values: ReadonlyArray<string>) => void>();
  await page.render(
    <>
      <AutocompleteField
        label="Profiles"
        options={options}
        multiple
        defaultValue={["cherry"]}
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

test("freeform mode commits unknown text, resolves known labels and submits or resets saved values", async () => {
  const changed = vi.fn<(value: string) => void>();
  const submitted = vi.fn<(data: FormData) => void>();
  await page.render(
    <form
      style={{ display: "flex", alignItems: "flex-start", gap: 16 }}
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        submitted(data);
      }}
    >
      <AutocompleteField
        label="Profile"
        name="profile"
        options={options}
        allowUnknown
        required
        defaultValue="Custom"
        onValueChange={changed}
      />
      <Button type="submit">Save</Button>
      <Button type="reset">Reset</Button>
    </form>,
  );
  const input = page.getByRole("combobox", { name: "Profile" });
  await expect.element(input).toHaveValue("Custom");
  await input.fill("Another custom");
  expect(changed).not.toHaveBeenCalled();
  await page.getByText("Save", { exact: true }).click();
  expect(changed).toHaveBeenCalledExactlyOnceWith("Another custom");
  expect(submitted.mock.calls[0]?.[0].get("profile")).toBe("Another custom");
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
  await page.getByText("Save", { exact: true }).click();
  expect(changed).toHaveBeenLastCalledWith("gmk");
  expect(submitted.mock.calls[1]?.[0].get("profile")).toBe("gmk");
  await input.fill("");
  await userEvent.keyboard("{Enter}");
  expect(changed).toHaveBeenLastCalledWith("");
  await expect.element(input).toHaveValue("");
  await page.getByRole("button", { name: "Reset" }).click();
  await expect.element(input).toHaveValue("Custom");
  await page.getByRole("button", { name: "Save" }).click();
  expect(submitted.mock.calls[2]?.[0].get("profile")).toBe("Custom");
});

test("multiple freeform values commit on Enter or blur and submit alongside known option values", async () => {
  const changed = vi.fn<(values: ReadonlyArray<string>) => void>();
  const submitted = vi.fn<(data: FormData) => void>();
  await page.render(
    <form
      style={{ display: "flex", alignItems: "flex-start", gap: 16 }}
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        submitted(data);
      }}
    >
      <AutocompleteField
        label="Profiles"
        name="profiles"
        options={options}
        multiple
        allowUnknown
        defaultValue={["cherry", "custom"]}
        onValueChange={changed}
      />
      <Button type="submit">Save</Button>
    </form>,
  );
  const input = page.getByRole("combobox", { name: "Profiles" });
  await input.fill("another");
  expect(changed).not.toHaveBeenCalled();
  await userEvent.keyboard("{Enter}");
  expect(changed).toHaveBeenCalledExactlyOnceWith(["cherry", "custom", "another"]);
  await expect.element(input).toHaveValue("Cherry, custom, another");
  await input.fill("CAFE");
  await page.getByText("Save", { exact: true }).click();
  expect(changed).toHaveBeenLastCalledWith(["cherry", "custom", "another", "cafe"]);
  expect(submitted.mock.calls[0]?.[0].getAll("profiles")).toEqual([
    "cherry",
    "cafe",
    "custom",
    "another",
  ]);
  await input.fill("custom");
  await userEvent.tab();
  expect(changed).toHaveBeenCalledTimes(2);
  await expect.element(input).toHaveValue("Cherry, custom, another, Café");
});

test("single, multiple, and freeform selections report their values", async () => {
  const typedOptions = [
    { value: "cherry", label: "Cherry" },
    { value: "gmk", label: "GMK" },
  ] as const satisfies ReadonlyArray<AutocompleteFieldOption>;
  type ProfileValue = (typeof typedOptions)[number]["value"];
  const singleChanged = vi.fn<(value: ProfileValue | "") => void>();
  const multipleChanged = vi.fn<(values: ReadonlyArray<ProfileValue>) => void>();
  const freeformChanged = vi.fn<(value: string) => void>();
  const freeformMultipleChanged = vi.fn<(values: ReadonlyArray<string>) => void>();
  await page.render(
    <>
      <AutocompleteField
        label="Profile"
        options={typedOptions}
        defaultValue="cherry"
        onValueChange={(value) => {
          singleChanged(value);
        }}
      />
      <AutocompleteField
        label="Profiles"
        options={typedOptions}
        multiple
        defaultValue={["cherry"]}
        formatSelection={(selected) => {
          return selected.map((option) => option.label).join(", ");
        }}
        onValueChange={(values) => {
          multipleChanged(values);
        }}
      />
      <AutocompleteField
        label="Freeform profile"
        options={typedOptions}
        allowUnknown
        defaultValue="custom"
        onValueChange={(value) => {
          freeformChanged(value);
        }}
      />
      <AutocompleteField
        label="Freeform profiles"
        options={typedOptions}
        allowUnknown
        multiple
        defaultValue={["custom"]}
        formatSelection={(selected) => {
          return selected.map((option) => option.label).join(", ");
        }}
        onValueChange={(values) => {
          freeformMultipleChanged(values);
        }}
      />
    </>,
  );
  await page.getByRole("combobox", { name: "Profile", exact: true }).click();
  await page.getByRole("option", { name: "GMK" }).click();
  expect(singleChanged).toHaveBeenCalledExactlyOnceWith("gmk");
  await page.getByRole("combobox", { name: "Profiles", exact: true }).click();
  await page.getByRole("option", { name: "GMK" }).click();
  expect(multipleChanged).toHaveBeenCalledExactlyOnceWith(["cherry", "gmk"]);
  await userEvent.keyboard("{Escape}");
  await page.getByRole("combobox", { name: "Freeform profile", exact: true }).fill("another");
  await userEvent.keyboard("{Enter}");
  expect(freeformChanged).toHaveBeenCalledExactlyOnceWith("another");
  await page.getByRole("combobox", { name: "Freeform profiles", exact: true }).fill("another");
  await userEvent.keyboard("{Enter}");
  expect(freeformMultipleChanged).toHaveBeenCalledExactlyOnceWith(["custom", "another"]);
});
