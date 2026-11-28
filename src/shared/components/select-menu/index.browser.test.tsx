import { createRef } from "react";
import { expect, expectTypeOf, test, vi } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";

import { Button } from "#/shared/components/button";

import { SelectMenu } from "./index";
import type { SelectMenuOption } from "./index";

const options: ReadonlyArray<SelectMenuOption> = [
  { value: "cherry", label: "Cherry" },
  { value: "gmk", label: "GMK" },
  { value: "kat", label: "KAT", disabled: true },
  { value: "cafe", label: "Café" },
];

test("the select-only field retains its label while open and submits the chosen option", async () => {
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
      <SelectMenu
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
  await expect.element(input).toHaveAttribute("readonly");
  await input.click();
  await expect.element(input).toHaveValue("Cherry");
  await expect.element(page.getByRole("option", { name: "Café" })).toBeVisible();
  await expect.element(page.getByRole("option", { name: "Cherry" })).toBeVisible();
  await page.getByRole("option", { name: "Café" }).click();
  await expect.element(input).toHaveValue("Café");
  await expect.element(input).toHaveFocus();
  await expect.element(input).toHaveAttribute("aria-expanded", "false");
  expect(changed).toHaveBeenCalledExactlyOnceWith("cafe");
  await page.getByRole("button", { name: "Save" }).click();
  expect(submitted.mock.calls[0]?.[0].get("profile")).toBe("cafe");
  expect(submitted.mock.calls[0]?.[0].getAll("profile")).toEqual(["cafe"]);
});

test("arrows skip disabled options without selecting, composing Enter is ignored, and Escape/Tab dismiss", async () => {
  const changed = vi.fn<(value: string) => void>();
  await page.render(
    <>
      <SelectMenu label="Profile" options={options} defaultValue="gmk" onValueChange={changed} />
      <Button>Next</Button>
    </>,
  );
  const input = page.getByRole("combobox", { name: "Profile" });
  await userEvent.tab();
  await expect.element(input).toHaveFocus();
  await userEvent.keyboard("{ArrowDown}{ArrowDown}");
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
  await expect.element(input).toHaveAttribute("aria-expanded", "true");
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
  await expect.element(input).toHaveAttribute("aria-expanded", "false");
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
      <SelectMenu label="Profiles" name="profiles" options={options} multiple color="vibrant" />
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
  await expect.element(input).toHaveAttribute("aria-expanded", "true");
  await expect
    .element(page.getByRole("option", { name: "GMK" }))
    .toHaveAttribute("aria-selected", "true");
  await page.getByRole("option", { name: "Cherry" }).click();
  await expect.element(input).toHaveAttribute("aria-expanded", "true");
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
      <SelectMenu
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
  await rerender(renderForm("cherry"));
  expect(inputRef.current).toBe(original);
  await expect.element(input).toHaveValue("Cherry");
  await page.getByRole("button", { name: "Reset" }).click();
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
      <SelectMenu label="Profile" name="profile" options={options} required />
      <SelectMenu label="Another profile" name="other" options={options} required />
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
      <SelectMenu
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
      <SelectMenu
        label="Profile"
        name="profile"
        options={options}
        defaultValue="gmk"
        disabled={disabled}
      />
      <fieldset disabled>
        <legend>Unavailable</legend>
        <SelectMenu label="Other" name="other" options={options} defaultValue="cherry" />
      </fieldset>
      <Button type="submit">Save</Button>
    </form>
  );
  const { rerender } = await page.render(renderForm(false));
  const input = page.getByRole("combobox", { name: "Profile" });
  await input.click();
  await expect.element(input).toHaveAttribute("aria-expanded", "true");
  await rerender(renderForm(true));
  await expect.element(input).toBeDisabled();
  await expect.element(input).toHaveAttribute("aria-expanded", "false");
  await expect.element(page.getByRole("combobox", { name: "Other" })).toBeDisabled();
  await page.getByRole("button", { name: "Save" }).click();
  expect(submitted.mock.calls[0]?.[0].has("profile")).toBe(false);
  expect(submitted.mock.calls[0]?.[0].has("other")).toBe(false);
});

test("letter-jump navigation handles prefixes, repeated letters and accents without filtering or selecting", async () => {
  const changed = vi.fn<(value: string) => void>();
  await page.render(
    <SelectMenu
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
  const cafe = page.getByRole("option", { name: "Café" });
  await expect.element(input).toHaveAttribute("aria-activedescendant", cafe.element().id);
  await expect.element(input).toHaveValue("GMK");
  await expect.element(page.getByRole("option", { name: "Cherry" })).toBeVisible();
  await userEvent.keyboard("c");
  await expect
    .element(input)
    .toHaveAttribute(
      "aria-activedescendant",
      page.getByRole("option", { name: "Cherry" }).element().id,
    );
  await userEvent.keyboard("{Escape}");
  await userEvent.keyboard("CAFE");
  await expect.element(input).toHaveAttribute("aria-activedescendant", cafe.element().id);
  expect(changed).not.toHaveBeenCalled();
  await userEvent.keyboard("{Home}");
  await expect
    .element(input)
    .toHaveAttribute(
      "aria-activedescendant",
      page.getByRole("option", { name: "Cherry" }).element().id,
    );
  await userEvent.keyboard("{End}");
  await expect.element(input).toHaveAttribute("aria-activedescendant", cafe.element().id);
  await userEvent.keyboard(" ");
  expect(changed).toHaveBeenCalledExactlyOnceWith("cafe");
  await expect.element(input).toHaveValue("Café");
  await expect.element(input).toHaveAttribute("aria-expanded", "false");
});

test("Home and End open an empty menu with consistent accessible state", async () => {
  await page.render(<SelectMenu label="Profile" options={[]} />);
  const input = page.getByRole("combobox", { name: "Profile" });
  await userEvent.tab();
  await userEvent.keyboard("{Home}");
  await expect.element(input).toHaveAttribute("aria-expanded", "true");
  await expect.element(input).not.toHaveAttribute("aria-activedescendant");
  await expect.element(page.getByRole("listbox", { name: "Profile" })).toBeVisible();
  await expect.element(page.getByText("No options available.")).toBeVisible();
  await userEvent.keyboard("{Escape}{End}");
  await expect.element(input).toHaveAttribute("aria-expanded", "true");
  await expect.element(page.getByRole("listbox", { name: "Profile" })).toBeVisible();
  await userEvent.keyboard("{Escape}");
  await expect.element(input).toHaveAttribute("aria-expanded", "false");
  await expect.element(input).toHaveFocus();
});

test("option literals infer single and multiple values without widening from selection props", async () => {
  const typedOptions = [
    { value: "cherry", label: "Cherry" },
    { value: "gmk", label: "GMK" },
  ] as const satisfies ReadonlyArray<SelectMenuOption>;
  type ProfileValue = (typeof typedOptions)[number]["value"];
  const singleChanged = vi.fn<(value: ProfileValue | "") => void>();
  const multipleChanged = vi.fn<(values: ReadonlyArray<ProfileValue>) => void>();
  const unrelatedCallback = vi.fn<(value: "other") => void>();

  // @ts-expect-error Selection cannot add a value absent from the inferred option union.
  void (<SelectMenu label="Invalid" options={typedOptions} value="other" />);
  // @ts-expect-error Defaults cannot widen the inferred option union either.
  void (<SelectMenu label="Invalid" options={typedOptions} defaultValue="other" />);
  // @ts-expect-error Multiple values must belong to the inferred option union.
  void (<SelectMenu label="Invalid" options={typedOptions} multiple value={["other"]} />);
  // @ts-expect-error Callbacks cannot widen the option union.
  void (<SelectMenu label="Invalid" options={typedOptions} onValueChange={unrelatedCallback} />);

  await page.render(
    <>
      <SelectMenu
        label="Profile"
        options={typedOptions}
        defaultValue="cherry"
        onValueChange={(value) => {
          expectTypeOf(value).toEqualTypeOf<ProfileValue | "">();
          singleChanged(value);
        }}
      />
      <SelectMenu
        label="Profiles"
        options={typedOptions}
        multiple
        defaultValue={["cherry"]}
        onValueChange={(values) => {
          expectTypeOf(values).toEqualTypeOf<ReadonlyArray<ProfileValue>>();
          multipleChanged(values);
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
});
