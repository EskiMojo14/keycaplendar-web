import { useState } from "react";
import { fn } from "storybook/test";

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
        props.onValueChange(next);
      }}
    />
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

export const Month = meta.story({});

export const Quarter = meta.story({
  args: { precision: "quarter", value: "2024-01-01" },
});

export const Year = meta.story({
  args: { precision: "year", value: "2024-01-01" },
});

export const MonthWithLeadingIcon = Month.extend({
  args: { leadingIcon: <MdSymbol>calendar_month</MdSymbol> },
});
export const Outlined = Month.extend({ args: { textFieldVariant: "outlined" } });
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
