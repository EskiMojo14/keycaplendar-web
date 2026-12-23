import { useState } from "react";
import { expect, fn } from "storybook/test";

import { Button } from "#/shared/components/buttons/button";
import { MdSymbol } from "#/shared/components/symbol";
import preview from "#storybook/preview";

import { PrecisionDatePicker } from ".";
import type { PrecisionDatePickerProps } from ".";

function ControlledPrecisionDatePicker(props: PrecisionDatePickerProps) {
  const [value, setValue] = useState(props.value);
  const [precision, setPrecision] = useState(props.precision);

  return (
    <PrecisionDatePicker
      {...props}
      value={value}
      onValueChange={(next) => {
        setValue(next);
        props.onValueChange(next);
      }}
      precision={precision}
      onPrecisionChange={(next) => {
        setPrecision(next);
        props.onPrecisionChange(next);
      }}
    />
  );
}

function ValidationForm(props: PrecisionDatePickerProps) {
  return (
    <form
      style={{ display: "grid", gap: 16 }}
      onSubmit={(event) => {
        event.preventDefault();
      }}
    >
      <ControlledPrecisionDatePicker {...props} />
      <div>
        <Button type="submit">Save arrival</Button>
      </div>
    </form>
  );
}

const meta = preview.meta({
  title: "Components/Date and time pickers/Precision date picker",
  component: PrecisionDatePicker,
  render: (args) => <ControlledPrecisionDatePicker {...args} />,
  args: {
    value: "2026-03-18",
    precision: "day",
    label: "Estimated arrival",
    onValueChange: fn(),
    onPrecisionChange: fn(),
  },
  argTypes: {
    value: { table: { disable: true } },
    precision: { table: { disable: true } },
    onValueChange: { table: { disable: true } },
    onPrecisionChange: { table: { disable: true } },
    leadingIcon: { control: false },
    textFieldVariant: { control: "inline-radio", options: ["outlined", "filled"] },
  },
  parameters: {
    controls: { include: ["label", "textFieldVariant", "disabled", "required", "error"] },
  },
  decorators: [
    (Story) => (
      <div style={{ inlineSize: "min(360px, calc(100vw - 32px))" }}>
        <Story />
      </div>
    ),
  ],
});

export const Day = meta.story({});

export const Compact = meta.story({
  render: (args) => (
    <div style={{ inlineSize: "min(220px, 100%)" }}>
      <ControlledPrecisionDatePicker {...args} />
    </div>
  ),
  play: async ({ canvas }) => {
    for (const abbreviation of [/^D$/, /^M$/, /^Q$/, /^Y$/]) {
      await expect(canvas.getByText(abbreviation)).toBeVisible();
    }
  },
});

export const Month = meta.story({
  args: { precision: "month" },
});
export const Outlined = Month.extend({ args: { textFieldVariant: "outlined" } });

export const WithLeadingIcon = Day.extend({
  args: { leadingIcon: <MdSymbol>calendar_month</MdSymbol> },
});

export const Quarter = meta.story({
  args: { precision: "quarter" },
});

export const Year = meta.story({
  args: { precision: "year" },
});

export const Empty = meta.story({ args: { value: null } });
export const Required = meta.story({
  args: { value: null, precision: "month", required: true },
  render: (args) => <ValidationForm {...args} />,
});
export const Disabled = meta.story({
  args: { disabled: true, precision: "year" },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("button", { name: "Day" })).toBeDisabled();
    await expect(canvas.getByRole("button", { name: "Month" })).toBeDisabled();
    await expect(canvas.getByRole("button", { name: "Quarter" })).toBeDisabled();
    await expect(canvas.getByRole("button", { name: "Year" })).toBeDisabled();
    await expect(canvas.getByRole("textbox", { name: "Year" })).toBeDisabled();
  },
});
export const ErrorState = meta.story({
  args: { precision: "quarter", error: "Choose an arrival date after the order date." },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("textbox", { name: "Year" })).toHaveAccessibleDescription(
      "Choose an arrival date after the order date.",
    );
  },
});
