import { useState } from "react";
import { expect, test, vi } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";

import { ImpreciseDatePicker } from "./index";
import type { ImpreciseDatePickerProps } from "./index";

function PickerHarness(props: ImpreciseDatePickerProps) {
  const [value, setValue] = useState(props.value);
  return (
    <ImpreciseDatePicker
      {...props}
      value={value}
      onValueChange={(next) => {
        setValue(next);
        props.onValueChange?.(next);
      }}
    />
  );
}

test("month selection survives incomplete years and emits a first-of-month ISO date", async () => {
  const onValueChange = vi.fn<NonNullable<ImpreciseDatePickerProps["onValueChange"]>>();
  await page.render(<PickerHarness precision="month" value={null} onValueChange={onValueChange} />);
  const month = page.getByRole("combobox", { name: "Month" });
  await userEvent.click(month);
  await userEvent.keyboard("March{ArrowDown}{Enter}");
  await expect.element(month).toHaveValue("March");
  expect(onValueChange).toHaveBeenLastCalledWith(null);

  const year = page.getByRole("textbox", { name: "Year" });
  await userEvent.fill(year, "2026");
  expect(onValueChange).toHaveBeenLastCalledWith("2026-03-01");
  await userEvent.clear(year);
  await expect.element(month).toHaveValue("March");
  expect(onValueChange).toHaveBeenLastCalledWith(null);
  await userEvent.fill(year, "2027");
  expect(onValueChange).toHaveBeenLastCalledWith("2027-03-01");
});

test("a year can be entered before choosing a quarter", async () => {
  const onValueChange = vi.fn<NonNullable<ImpreciseDatePickerProps["onValueChange"]>>();
  await page.render(
    <PickerHarness precision="quarter" value={null} onValueChange={onValueChange} />,
  );
  await userEvent.fill(page.getByRole("textbox", { name: "Year" }), "2024");
  await userEvent.click(page.getByRole("combobox", { name: "Quarter" }));
  await userEvent.click(page.getByRole("option", { name: "Q4" }));
  expect(onValueChange).toHaveBeenLastCalledWith("2024-10-01");
});

test("year precision uses January and rejects zero, short and non-numeric years", async () => {
  const onValueChange = vi.fn<NonNullable<ImpreciseDatePickerProps["onValueChange"]>>();
  await page.render(
    <PickerHarness precision="year" value="2024-01-01" onValueChange={onValueChange} />,
  );
  await expect.element(page.getByRole("combobox")).not.toBeInTheDocument();
  const year = page.getByRole("textbox", { name: "Year" });
  for (const invalid of ["0000", "24", "abcd", "10000"]) {
    await userEvent.fill(year, invalid);
    await userEvent.tab();
    expect(onValueChange).toHaveBeenLastCalledWith(null);
    await expect.element(year).toHaveAttribute("aria-invalid", "true");
    await expect
      .element(year)
      .toHaveAccessibleDescription("Enter a four-digit year from 0001 to 9999.");
  }
  await userEvent.fill(year, "0001");
  expect(onValueChange).toHaveBeenLastCalledWith("0001-01-01");
  await expect.element(year).not.toHaveAttribute("aria-invalid", "true");
});

test("external values and precision changes replace partial entries", async () => {
  const onValueChange = vi.fn<NonNullable<ImpreciseDatePickerProps["onValueChange"]>>();
  const { rerender } = await page.render(
    <ImpreciseDatePicker precision="month" value="2026-03-01" onValueChange={onValueChange} />,
  );
  await userEvent.fill(page.getByRole("textbox", { name: "Year" }), "20");
  await rerender(
    <ImpreciseDatePicker precision="quarter" value="2028-08-01" onValueChange={onValueChange} />,
  );
  await expect.element(page.getByRole("combobox", { name: "Quarter" })).toHaveValue("Q3");
  await expect.element(page.getByRole("textbox", { name: "Year" })).toHaveValue("2028");
});

interface PickerFormProps extends ImpreciseDatePickerProps {
  onSubmit: (data: FormData) => void;
}

function PickerForm({ onSubmit, ...props }: PickerFormProps) {
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        onSubmit(data);
      }}
    >
      <ImpreciseDatePicker {...props} name="arrival" />
      <button type="submit">Save arrival</button>
      <button type="reset">Reset arrival</button>
    </form>
  );
}

test("native forms submit one ISO value without controlled state and reset to the default", async () => {
  const submitted = vi.fn<(data: FormData) => void>();
  await page.render(
    <PickerForm precision="quarter" defaultValue="2024-01-01" required onSubmit={submitted} />,
  );
  await userEvent.click(page.getByRole("combobox", { name: "Quarter" }));
  await userEvent.click(page.getByRole("option", { name: "Q2" }));
  await userEvent.fill(page.getByRole("textbox", { name: "Year" }), "2026");
  await userEvent.click(page.getByRole("button", { name: "Save arrival" }));
  const expectedFormData = new FormData();
  expectedFormData.append("arrival", "2026-04-01");
  expect(submitted.mock.calls[0]![0]).toEqual(expectedFormData);

  await userEvent.click(page.getByRole("button", { name: "Reset arrival" }));
  await expect.element(page.getByRole("combobox", { name: "Quarter" })).toHaveValue("Q1");
  await expect.element(page.getByRole("textbox", { name: "Year" })).toHaveValue("2024");
  await userEvent.click(page.getByRole("button", { name: "Save arrival" }));
  expect(submitted.mock.calls[1]![0].get("arrival")).toBe("2024-01-01");
});

test("optional dates allow empty submission but reject either incomplete field", async () => {
  const submitted = vi.fn<(data: FormData) => void>();
  await page.render(<PickerForm precision="month" onSubmit={submitted} />);
  const save = page.getByRole("button", { name: "Save arrival" });
  const year = page.getByRole("textbox", { name: "Year" });
  const month = page.getByRole("combobox", { name: "Month" });
  await userEvent.click(save);
  expect(submitted.mock.calls[0]![0].get("arrival")).toBe("");
  submitted.mockClear();

  await userEvent.fill(year, "2026");
  await userEvent.click(save);
  expect(submitted).not.toHaveBeenCalled();
  await expect.element(month).toHaveFocus();
  await expect.element(month).toHaveAttribute("aria-invalid", "true");
  await userEvent.click(page.getByRole("option", { name: "March" }));
  await userEvent.click(save);
  expect(submitted.mock.calls[0]![0].get("arrival")).toBe("2026-03-01");
  submitted.mockClear();

  await userEvent.clear(year);
  await userEvent.click(save);
  expect(submitted).not.toHaveBeenCalled();
  await expect.element(year).toHaveFocus();
  await expect
    .element(year)
    .toHaveAccessibleDescription("Enter a four-digit year from 0001 to 9999.");
  await userEvent.click(page.getByRole("button", { name: "Reset arrival" }));
  await expect.element(year).toHaveValue("");
  await expect.element(month).toHaveValue("");
  await expect.element(year).not.toHaveAttribute("aria-invalid", "true");
  await userEvent.click(save);
  expect(submitted.mock.calls[0]![0].get("arrival")).toBe("");
});

test("required year-only forms validate on submit and reset invalid drafts", async () => {
  const submitted = vi.fn<(data: FormData) => void>();
  await page.render(<PickerForm precision="year" required onSubmit={submitted} />);
  const year = page.getByRole("textbox", { name: "Year" });
  await userEvent.click(page.getByRole("button", { name: "Save arrival" }));
  expect(submitted).not.toHaveBeenCalled();
  await expect.element(year).toHaveFocus();
  await expect.element(year).toHaveAttribute("aria-invalid", "true");
  await userEvent.fill(year, "0000");
  await userEvent.click(page.getByRole("button", { name: "Save arrival" }));
  expect(submitted).not.toHaveBeenCalled();
  await userEvent.click(page.getByRole("button", { name: "Reset arrival" }));
  await expect.element(year).toHaveValue("");
  await expect.element(year).not.toHaveAttribute("aria-invalid", "true");
  await userEvent.fill(year, "2024");
  await userEvent.click(page.getByRole("button", { name: "Save arrival" }));
  expect(submitted.mock.calls[0]![0].get("arrival")).toBe("2024-01-01");
});

test("external forms respect cancelled resets and disabled fieldsets", async () => {
  const submitted = vi.fn<(data: FormData) => void>();
  const renderForm = (cancel: boolean, disabled: boolean) => (
    <>
      <fieldset disabled={disabled}>
        <legend>Delivery</legend>
        <ImpreciseDatePicker
          precision="month"
          name="arrival"
          form="delivery"
          defaultValue="2026-03-01"
          required
        />
      </fieldset>
      <form
        id="delivery"
        onReset={(event) => {
          if (cancel) event.preventDefault();
        }}
        onSubmit={(event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          submitted(data);
        }}
      >
        <button type="submit">Save arrival</button>
        <button type="reset">Reset arrival</button>
      </form>
    </>
  );
  const { rerender } = await page.render(renderForm(true, false));
  const year = page.getByRole("textbox", { name: "Year" });
  await userEvent.fill(year, "2028");
  await userEvent.click(page.getByRole("button", { name: "Reset arrival" }));
  await expect.element(year).toHaveValue("2028");
  await userEvent.click(page.getByRole("button", { name: "Save arrival" }));
  expect(submitted.mock.calls[0]![0].get("arrival")).toBe("2028-03-01");
  await rerender(renderForm(false, false));
  await userEvent.click(page.getByRole("button", { name: "Reset arrival" }));
  await expect.element(year).toHaveValue("2026");
  await userEvent.click(page.getByRole("button", { name: "Reset arrival" }));
  await userEvent.click(page.getByRole("button", { name: "Save arrival" }));
  expect(submitted.mock.calls[1]![0].get("arrival")).toBe("2026-03-01");
  await rerender(renderForm(false, true));
  await expect.element(year).toBeDisabled();
  await userEvent.click(page.getByRole("button", { name: "Save arrival" }));
  expect(submitted.mock.calls[2]![0]).toEqual(new FormData());
});

test("controlled values remain authoritative when their form resets", async () => {
  const submitted = vi.fn<(data: FormData) => void>();
  const changed = vi.fn<NonNullable<ImpreciseDatePickerProps["onValueChange"]>>();
  await page.render(
    <PickerForm
      precision="month"
      value="2026-03-01"
      defaultValue="2024-01-01"
      onValueChange={changed}
      onSubmit={submitted}
    />,
  );
  const month = page.getByRole("combobox", { name: "Month" });
  const year = page.getByRole("textbox", { name: "Year" }).element();
  await userEvent.click(month);
  await userEvent.keyboard("Nov");
  if (!(year instanceof HTMLInputElement) || !year.form) {
    throw new Error("Missing year form control.");
  }
  year.form.reset();
  await expect.element(month).toHaveValue("March");
  await expect.element(page.getByRole("textbox", { name: "Year" })).toHaveValue("2026");
  expect(changed).not.toHaveBeenCalled();
  await userEvent.click(page.getByRole("button", { name: "Save arrival" }));
  expect(submitted.mock.calls[0]![0].get("arrival")).toBe("2026-03-01");
});
