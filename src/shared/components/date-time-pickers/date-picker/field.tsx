import { useState } from "react";
import BEMHelper from "react-bem-helper";

import { IconButton } from "#/shared/components/buttons/icon-button";
import { MdSymbol } from "#/shared/components/symbol";
import { TextField } from "#/shared/components/text-field";

import * as copy from "./copy";
import { formatInputDate, parseIsoDate } from "./lib";
import type { IsoDate } from "./lib";
import { ModalDatePicker } from "./modal";

const bem = BEMHelper("date-field");

export interface DateFieldProps {
  value: IsoDate | null;
  onValueChange: (value: IsoDate) => void;
  label?: string;
  min?: IsoDate;
  max?: IsoDate;
  isDateDisabled?: (date: IsoDate) => boolean;
  disabled?: boolean;
  className?: string;
}

export function DateField({
  value,
  onValueChange,
  label = copy.date,
  min,
  max,
  isDateDisabled,
  disabled,
  className,
}: DateFieldProps) {
  const [open, setOpen] = useState(false);
  const date = parseIsoDate(value);
  const formattedValue = date ? formatInputDate(date) : "";

  return (
    <div {...bem({ extra: className })}>
      <TextField
        label={label}
        value={formattedValue}
        readOnly
        disabled={disabled}
        supportingText={copy.dateFormat}
        trailingIcon={
          <IconButton
            color="standard"
            size="small"
            icon={<MdSymbol size={24}>calendar_month</MdSymbol>}
            aria-label={copy.dateField}
            disabled={disabled}
            onClick={() => setOpen(true)}
          />
        }
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
      />
      <ModalDatePicker
        open={open}
        value={value}
        onOpenChange={setOpen}
        onValueChange={onValueChange}
        label={label}
        min={min}
        max={max}
        isDateDisabled={isDateDisabled}
      />
    </div>
  );
}
