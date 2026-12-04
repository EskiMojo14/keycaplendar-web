import { expect, test, vi } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";
import { WebHaptics } from "web-haptics";

import { PrecisionDatePicker } from "./index";
import type { DatePrecision, PrecisionDatePickerProps } from "./index";

interface PickerFormProps extends PrecisionDatePickerProps {
  onSubmit: (data: FormData) => void;
}

type FormDataEntry = readonly [name: string, value: string];

function PickerForm({ onSubmit, ...props }: PickerFormProps) {
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        onSubmit(data);
      }}
    >
      <PrecisionDatePicker name="arrival" label="Estimated arrival" {...props} />
      <button type="submit">Save arrival</button>
      <button type="reset">Reset</button>
    </form>
  );
}

function formDataWithEntries(entries: Iterable<FormDataEntry>): FormData {
  const formData = new FormData();
  for (const [name, value] of entries) formData.append(name, value);
  return formData;
}

test("native forms submit both values, normalise precision changes and restore both defaults", async () => {
  const submitted = vi.fn<(data: FormData) => void>();
  const changed = vi.fn<(value: string | null) => void>();
  const precisionChanged = vi.fn<(precision: DatePrecision) => void>();
  await page.viewport(1280, 900);
  await page.render(
    <PickerForm
      defaultValue="2026-03-18"
      onSubmit={submitted}
      onValueChange={changed}
      onPrecisionChange={precisionChanged}
    />,
  );
  await expect
    .element(page.getByRole("group", { name: "Estimated arrival", exact: true }))
    .toBeVisible();
  await expect.element(page.getByText("Estimated arrival", { exact: true }).first()).toBeVisible();
  const save = page.getByRole("button", { name: "Save arrival" });
  await save.click();
  expect(submitted.mock.lastCall![0]).toEqual(
    formDataWithEntries([
      ["arrival", "2026-03-18"],
      ["arrival_precision", "day"],
    ]),
  );
  await page.getByRole("button", { name: "Month", exact: true }).click();
  await expect.element(page.getByRole("combobox", { name: "Month" })).toHaveValue("March");
  expect(changed).toHaveBeenLastCalledWith("2026-03-01");
  expect(precisionChanged).toHaveBeenLastCalledWith("month");
  expect(submitted).toHaveBeenCalledTimes(1);
  await save.click();
  expect(submitted.mock.lastCall![0]).toEqual(
    formDataWithEntries([
      ["arrival", "2026-03-01"],
      ["arrival_precision", "month"],
    ]),
  );
  await page.getByRole("button", { name: "Quarter", exact: true }).click();
  await expect.element(page.getByRole("combobox", { name: "Quarter" })).toHaveValue("Q1");
  expect(changed).toHaveBeenLastCalledWith("2026-01-01");
  await save.click();
  expect(submitted.mock.lastCall![0]).toEqual(
    formDataWithEntries([
      ["arrival", "2026-01-01"],
      ["arrival_precision", "quarter"],
    ]),
  );
  await page.getByRole("button", { name: "Year", exact: true }).click();
  await expect.element(page.getByRole("combobox")).not.toBeInTheDocument();
  await expect.element(page.getByRole("textbox", { name: "Year" })).toHaveValue("2026");
  await save.click();
  expect(submitted.mock.lastCall![0]).toEqual(
    formDataWithEntries([
      ["arrival", "2026-01-01"],
      ["arrival_precision", "year"],
    ]),
  );
  expect(changed).toHaveBeenCalledTimes(2);
  changed.mockClear();
  precisionChanged.mockClear();
  await page.getByRole("button", { name: "Reset", exact: true }).click();
  await expect
    .element(page.getByRole("button", { name: "Day", exact: true }))
    .toHaveAttribute("aria-pressed", "true");
  await expect.element(page.getByRole("textbox", { name: "Day" })).toHaveValue("18/03/2026");
  await save.click();
  expect(submitted.mock.lastCall![0]).toEqual(
    formDataWithEntries([
      ["arrival", "2026-03-18"],
      ["arrival_precision", "day"],
    ]),
  );
  expect(changed).not.toHaveBeenCalled();
  expect(precisionChanged).not.toHaveBeenCalled();
});

test("finer precision preserves the normalised date and reselecting it stays silent", async () => {
  using trigger = vi.spyOn(WebHaptics.prototype, "trigger").mockResolvedValue();
  const submitted = vi.fn<(data: FormData) => void>();
  const changed = vi.fn<(value: string | null) => void>();
  const precisionChanged = vi.fn<(precision: DatePrecision) => void>();
  await page.render(
    <PickerForm
      defaultPrecision="quarter"
      defaultValue="2026-03-18"
      onSubmit={submitted}
      onValueChange={changed}
      onPrecisionChange={precisionChanged}
    />,
  );
  const quarter = page.getByRole("button", { name: "Quarter", exact: true });
  await quarter.click();
  expect(trigger).not.toHaveBeenCalled();
  expect(changed).not.toHaveBeenCalled();
  expect(precisionChanged).not.toHaveBeenCalled();
  await userEvent.keyboard("{ArrowLeft}");
  const month = page.getByRole("button", { name: "Month", exact: true });
  await expect.element(month).toHaveFocus();
  await userEvent.keyboard(" ");
  await expect.element(month).toHaveAttribute("aria-pressed", "true");
  await expect.element(page.getByRole("combobox", { name: "Month" })).toHaveValue("January");
  expect(trigger).toHaveBeenCalledExactlyOnceWith("selection");
  expect(changed).toHaveBeenCalledExactlyOnceWith("2026-01-01");
  await page.getByRole("button", { name: "Day", exact: true }).click();
  await expect.element(page.getByRole("textbox", { name: "Day" })).toHaveValue("01/01/2026");
  await page.getByRole("button", { name: "Save arrival" }).click();
  expect(submitted.mock.lastCall![0]).toEqual(
    formDataWithEntries([
      ["arrival", "2026-01-01"],
      ["arrival_precision", "day"],
    ]),
  );
});

test("empty and partial dates retain native validation when switching precision", async () => {
  const submitted = vi.fn<(data: FormData) => void>();
  await page.render(<PickerForm onSubmit={submitted} />);
  const save = page.getByRole("button", { name: "Save arrival" });
  await save.click();
  expect(submitted.mock.lastCall![0]).toEqual(
    formDataWithEntries([
      ["arrival", ""],
      ["arrival_precision", "day"],
    ]),
  );
  submitted.mockClear();
  await page.getByRole("button", { name: "Month", exact: true }).click();
  await page.getByRole("textbox", { name: "Year" }).fill("2026");
  await save.click();
  expect(submitted).not.toHaveBeenCalled();
  await expect.element(page.getByRole("combobox", { name: "Month" })).toHaveFocus();
  await page.getByRole("option", { name: "March", exact: true }).click();
  await save.click();
  expect(submitted.mock.lastCall![0].get("arrival")).toBe("2026-03-01");
  await page.getByRole("textbox", { name: "Year" }).fill("20");
  await save.click();
  expect(submitted).toHaveBeenCalledTimes(1);
  await expect
    .element(page.getByRole("textbox", { name: "Year" }))
    .toHaveAttribute("aria-invalid", "true");
  await page.getByRole("button", { name: "Year", exact: true }).click();
  await expect.element(page.getByRole("textbox", { name: "Year" })).toHaveValue("");
  await save.click();
  expect(submitted.mock.lastCall![0]).toEqual(
    formDataWithEntries([
      ["arrival", ""],
      ["arrival_precision", "year"],
    ]),
  );
});

test("external forms support a custom precision name, cancelled resets and disabled omission", async () => {
  const submitted = vi.fn<(data: FormData) => void>();
  const changed = vi.fn<(value: string | null) => void>();
  const precisionChanged = vi.fn<(precision: DatePrecision) => void>();
  let cancelReset = true;
  const renderForm = (disabled: boolean, fieldsetDisabled: boolean) => (
    <>
      <fieldset disabled={fieldsetDisabled}>
        <legend>Delivery</legend>
        <PrecisionDatePicker
          name="arrival"
          precisionName="granularity"
          form="delivery"
          defaultPrecision="quarter"
          defaultValue="2024-04-01"
          disabled={disabled}
          onValueChange={changed}
          onPrecisionChange={precisionChanged}
        />
      </fieldset>
      <form
        id="delivery"
        onReset={(event) => {
          if (cancelReset) event.preventDefault();
        }}
        onSubmit={(event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          submitted(data);
        }}
      >
        <button type="submit">Save arrival</button>
        <button type="reset">Reset</button>
      </form>
    </>
  );
  const { rerender } = await page.render(renderForm(false, false));
  await page.getByRole("button", { name: "Year", exact: true }).click();
  await page.getByRole("textbox", { name: "Year" }).fill("2028");
  changed.mockClear();
  precisionChanged.mockClear();
  const reset = page.getByRole("button", { name: "Reset", exact: true });
  const save = page.getByRole("button", { name: "Save arrival" });
  await reset.click();
  await expect.element(page.getByRole("textbox", { name: "Year" })).toHaveValue("2028");
  await save.click();
  expect(submitted.mock.lastCall![0]).toEqual(
    formDataWithEntries([
      ["arrival", "2028-01-01"],
      ["granularity", "year"],
    ]),
  );
  cancelReset = false;
  await reset.click();
  await expect.element(page.getByRole("combobox", { name: "Quarter" })).toHaveValue("Q2");
  await expect.element(page.getByRole("textbox", { name: "Year" })).toHaveValue("2024");
  expect(changed).not.toHaveBeenCalled();
  expect(precisionChanged).not.toHaveBeenCalled();
  await save.click();
  expect(submitted.mock.lastCall![0]).toEqual(
    formDataWithEntries([
      ["arrival", "2024-04-01"],
      ["granularity", "quarter"],
    ]),
  );
  await rerender(renderForm(true, false));
  await expect.element(page.getByRole("button", { name: "Year", exact: true })).toBeDisabled();
  await save.click();
  expect(submitted.mock.lastCall![0]).toEqual(formDataWithEntries([]));
  await rerender(renderForm(false, true));
  await expect.element(page.getByRole("button", { name: "Year", exact: true })).toBeDisabled();
  await save.click();
  expect(submitted.mock.lastCall![0]).toEqual(formDataWithEntries([]));
});

test("controlled values and precision remain authoritative on reset and prop updates stay quiet", async () => {
  const submitted = vi.fn<(data: FormData) => void>();
  const changed = vi.fn<(value: string | null) => void>();
  const precisionChanged = vi.fn<(precision: DatePrecision) => void>();
  const { rerender } = await page.render(
    <PickerForm
      precision="quarter"
      value="2026-08-19"
      defaultPrecision="day"
      defaultValue="2020-03-18"
      onSubmit={submitted}
      onValueChange={changed}
      onPrecisionChange={precisionChanged}
    />,
  );
  await page.getByRole("button", { name: "Year", exact: true }).click();
  expect(precisionChanged).toHaveBeenCalledExactlyOnceWith("year");
  expect(changed).toHaveBeenCalledExactlyOnceWith("2026-01-01");
  await expect.element(page.getByRole("combobox", { name: "Quarter" })).toHaveValue("Q3");
  changed.mockClear();
  precisionChanged.mockClear();
  await page.getByRole("button", { name: "Reset", exact: true }).click();
  await page.getByRole("button", { name: "Save arrival" }).click();
  expect(submitted.mock.lastCall![0]).toEqual(
    formDataWithEntries([
      ["arrival", "2026-07-01"],
      ["arrival_precision", "quarter"],
    ]),
  );
  await rerender(
    <PickerForm
      precision="month"
      value="2028-11-21"
      onSubmit={submitted}
      onValueChange={changed}
      onPrecisionChange={precisionChanged}
    />,
  );
  await expect.element(page.getByRole("combobox", { name: "Month" })).toHaveValue("November");
  await expect.element(page.getByRole("textbox", { name: "Year" })).toHaveValue("2028");
  expect(changed).not.toHaveBeenCalled();
  expect(precisionChanged).not.toHaveBeenCalled();
});

test("day precision keeps its value across responsive variants and validates required dates", async () => {
  const submitted = vi.fn<(data: FormData) => void>();
  await page.viewport(1280, 900);
  await page.render(<PickerForm defaultValue="2026-03-18" required onSubmit={submitted} />);
  const field = page.getByRole("textbox", { name: "Day" });
  await field.fill("19/03/2026");
  await userEvent.tab();
  await userEvent.keyboard("{Escape}");
  await page.viewport(800, 900);
  await expect.element(field).toHaveValue("19/03/2026");
  await expect.element(field).toHaveAttribute("readonly");
  await field.click();
  await page.getByRole("button", { name: "Friday, 20 March 2026", exact: false }).click();
  await userEvent.keyboard("{Enter}");
  await page.getByRole("button", { name: "Save arrival" }).click();
  expect(submitted.mock.lastCall![0]).toEqual(
    formDataWithEntries([
      ["arrival", "2026-03-20"],
      ["arrival_precision", "day"],
    ]),
  );
  await page.getByRole("button", { name: "Year", exact: true }).click();
  await page.getByRole("textbox", { name: "Year" }).fill("");
  await page.getByRole("button", { name: "Day", exact: true }).click();
  submitted.mockClear();
  await page.getByRole("button", { name: "Save arrival" }).click();
  expect(submitted).not.toHaveBeenCalled();
  await expect.element(field).toHaveFocus();
  await expect.element(field).toHaveAttribute("aria-invalid", "true");
});
