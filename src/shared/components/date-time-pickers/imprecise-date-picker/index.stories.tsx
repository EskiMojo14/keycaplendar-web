import { useState } from "react";
import { expect, fn } from "storybook/test";

import { Button } from "#/shared/components/buttons/button";
import { MdSymbol } from "#/shared/components/symbol";
import preview from "#storybook/preview";

import { ImpreciseDatePicker } from ".";
import type { ImpreciseDatePickerProps } from ".";

function ControlledPicker(props: ImpreciseDatePickerProps) {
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

function NativeFormDemo(props: ImpreciseDatePickerProps) {
  const [submitted, setSubmitted] = useState("");

  return (
    <form
      style={{ display: "grid", gap: 16, inlineSize: "min(360px, calc(100vw - 32px))" }}
      onReset={() => setSubmitted("")}
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        const arrival = data.get("arrival");
        if (typeof arrival !== "string") throw new Error("Missing arrival form value.");
        setSubmitted(arrival);
      }}
    >
      <ImpreciseDatePicker {...props} name="arrival" />
      <div style={{ display: "flex", gap: 8 }}>
        <Button type="submit">Save arrival</Button>
        <Button type="reset" color="outlined">
          Reset
        </Button>
      </div>
      <output aria-label="Submitted arrival">{submitted}</output>
    </form>
  );
}

const meta = preview.meta({
  title: "Components/Date and time pickers/Imprecise date picker",
  component: ImpreciseDatePicker,
  render: (args) => <ControlledPicker {...args} />,
  args: {
    precision: "month",
    value: "2026-03-01",
    label: "Estimated arrival",
    onValueChange: fn(),
  },
  argTypes: {
    value: { table: { disable: true } },
    defaultValue: { table: { disable: true } },
    onValueChange: { table: { disable: true } },
    leadingIcon: { control: false },
    textFieldVariant: { control: "inline-radio", options: ["outlined", "filled"] },
    precision: { control: "select", options: ["month", "quarter", "year"] },
  },
  parameters: {
    controls: {
      include: ["precision", "label", "textFieldVariant", "disabled", "required", "error"],
    },
  },
});

export const Month = meta.story({
  play: async ({ args, canvas, userEvent }) => {
    const field = canvas.getByRole("combobox", { name: "Month" });
    await expect(field).toHaveAccessibleDescription("January to December");
    await expect(canvas.getByRole("textbox", { name: "Year" })).toHaveAccessibleDescription("YYYY");
    await userEvent.click(field);
    await userEvent.keyboard("Nov{ArrowDown}{Enter}");
    await expect(field).toHaveValue("November");
    await expect(args.onValueChange).toHaveBeenLastCalledWith("2026-11-01");
  },
});

export const Quarter = meta.story({
  args: { precision: "quarter", value: "2024-01-01" },
  play: async ({ args, canvas, userEvent }) => {
    await expect(canvas.getByRole("combobox", { name: "Quarter" })).toHaveAccessibleDescription(
      "Q1 to Q4",
    );
    await userEvent.click(canvas.getByRole("combobox", { name: "Quarter" }));
    await userEvent.click(canvas.getByRole("option", { name: "Q2" }));
    await expect(args.onValueChange).toHaveBeenLastCalledWith("2024-04-01");
  },
});

export const Year = meta.story({
  args: { precision: "year", value: "2024-01-01" },
  play: async ({ args, canvas, userEvent }) => {
    const year = canvas.getByRole("textbox", { name: "Year" });
    await expect(year).toHaveAccessibleDescription("YYYY");
    await userEvent.clear(year);
    await userEvent.type(year, "2028");
    await expect(year).toHaveValue("2028");
    await expect(args.onValueChange).toHaveBeenLastCalledWith("2028-01-01");
  },
});

export const MonthWithLeadingIcon = Month.extend({
  args: { leadingIcon: <MdSymbol>calendar_month</MdSymbol> },
});
export const Filled = Month.extend({ args: { textFieldVariant: "filled" } });
export const QuarterWithLeadingIcon = Quarter.extend({
  args: { leadingIcon: <MdSymbol>calendar_month</MdSymbol> },
});
export const YearWithLeadingIcon = Year.extend({
  args: { leadingIcon: <MdSymbol>calendar_month</MdSymbol> },
});

export const Empty = meta.story({ args: { value: null } });
export const Required = meta.story({ args: { value: null, required: true } });
export const Disabled = meta.story({ args: { disabled: true } });
export const ErrorState = meta.story({
  args: { error: "Choose an arrival date after the order date." },
});
export const InvalidYear = meta.story({
  play: async ({ args, canvas, userEvent }) => {
    const year = canvas.getByRole("textbox", { name: "Year" });
    await userEvent.clear(year);
    await userEvent.type(year, "0000");
    await userEvent.tab();
    await expect(year).toHaveAccessibleDescription("Enter a four-digit year from 0001 to 9999.");
    await expect(args.onValueChange).toHaveBeenLastCalledWith(null);
  },
});

export const NativeForm = meta.story({
  args: {
    precision: "quarter",
    value: undefined,
    defaultValue: "2024-01-01",
    required: true,
  },
  render: (args) => <NativeFormDemo {...args} />,
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("combobox", { name: "Quarter" }));
    await userEvent.click(canvas.getByRole("option", { name: "Q2" }));
    const year = canvas.getByRole("textbox", { name: "Year" });
    await userEvent.clear(year);
    await userEvent.click(canvas.getByRole("button", { name: "Save arrival" }));
    await expect(year).toHaveFocus();
    await expect(year).toHaveAttribute("aria-invalid", "true");
    await expect(canvas.getByRole("status", { name: "Submitted arrival" })).toBeEmptyDOMElement();
    await userEvent.type(year, "2026");
    await userEvent.click(canvas.getByRole("button", { name: "Save arrival" }));
    await expect(canvas.getByRole("status", { name: "Submitted arrival" })).toHaveTextContent(
      "2026-04-01",
    );
    await expect(args.onValueChange).toHaveBeenLastCalledWith("2026-04-01");
    await userEvent.click(canvas.getByRole("button", { name: "Reset" }));
    await expect(year).toHaveValue("2024");
    await expect(canvas.getByRole("combobox", { name: "Quarter" })).toHaveValue("Q1");
    await expect(year).not.toHaveAttribute("aria-invalid", "true");
  },
});
