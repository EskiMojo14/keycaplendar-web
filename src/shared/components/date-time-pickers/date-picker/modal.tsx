import type { CalendarDate } from "@internationalized/date";
import { useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import BEMHelper from "react-bem-helper";

import { Button } from "#/shared/components/buttons/button";
import { IconButton } from "#/shared/components/buttons/icon-button";
import { Dialog } from "#/shared/components/dialog";
import { UnmarkedFields } from "#/shared/components/field-requirements";
import { MdSymbol } from "#/shared/components/symbol";
import { TextField } from "#/shared/components/text-field";
import type { SingleLineTextFieldProps } from "#/shared/components/text-field";
import { useHapticFeedback } from "#/shared/lib/feedback/haptics";

import { DateCalendar } from "./calendar";
import * as copy from "./copy";
import {
  dateInputPlaceholder,
  formatHeadline,
  formatInputDate,
  getDateBounds,
  getToday,
  parseInputDate,
  parseIsoDate,
} from "./lib";
import type { DateConstraints, IsoDate } from "./lib";
import { transitionDatePickerMode } from "./transition";

const bem = BEMHelper("modal-date-picker");

export interface ModalDatePickerProps {
  open: boolean;
  value: IsoDate | null;
  onOpenChange: (open: boolean) => void;
  onValueChange: (value: IsoDate) => void;
  label?: string;
  leadingIcon?: ReactNode;
  textFieldVariant?: SingleLineTextFieldProps["variant"];
  min?: IsoDate;
  max?: IsoDate;
  isDateDisabled?: (date: IsoDate) => boolean;
}

interface DateDraft {
  date: CalendarDate;
  inputValue: string;
}

export function ModalDatePicker({
  open,
  value,
  onOpenChange,
  onValueChange,
  label = copy.date,
  leadingIcon,
  textFieldVariant = "outlined",
  min,
  max,
  isDateDisabled,
}: ModalDatePickerProps) {
  return (
    <Dialog
      open={open}
      density="medium"
      className="date-picker-dialog"
      aria-label={label}
      onClose={() => onOpenChange(false)}
    >
      <UnmarkedFields>
        {open && (
          <ModalDatePickerContent
            value={value}
            onOpenChange={onOpenChange}
            onValueChange={onValueChange}
            leadingIcon={leadingIcon}
            textFieldVariant={textFieldVariant}
            min={min}
            max={max}
            isDateDisabled={isDateDisabled}
          />
        )}
      </UnmarkedFields>
    </Dialog>
  );
}

interface ModalDatePickerContentProps extends Pick<
  ModalDatePickerProps,
  | "value"
  | "onOpenChange"
  | "onValueChange"
  | "leadingIcon"
  | "textFieldVariant"
  | "min"
  | "max"
  | "isDateDisabled"
> {}

function ModalDatePickerContent({
  value,
  onOpenChange,
  onValueChange,
  leadingIcon,
  textFieldVariant,
  min,
  max,
  isDateDisabled,
}: ModalDatePickerContentProps) {
  const triggerHaptic = useHapticFeedback();
  const [draft, setDraft] = useState<DateDraft>(() => {
    const date = parseIsoDate(value) ?? getToday();

    return { date, inputValue: formatInputDate(date) };
  });
  const [mode, setMode] = useState<"calendar" | "input">("calendar");
  const [inputError, setInputError] = useState<string>();
  const rootRef = useRef<HTMLDivElement>(null);
  const bounds = useMemo(() => getDateBounds(min, max), [max, min]);
  const constraints = useMemo<DateConstraints>(
    () => ({ bounds, isDateDisabled }),
    [bounds, isDateDisabled],
  );

  const updateDate = (date: CalendarDate) => {
    setDraft({ date, inputValue: formatInputDate(date) });
    setInputError(undefined);
  };
  const commitInput = () => {
    const result = parseInputDate(draft.inputValue, constraints);
    if (result.status !== "valid") {
      setInputError(result.status === "invalid" ? result.message : copy.validation.required);
      return null;
    }

    updateDate(result.date);
    return result.date;
  };
  const validateCalendarDate = () => {
    const result = parseInputDate(formatInputDate(draft.date), constraints);
    if (result.status === "valid") return result.date;

    setInputError(result.status === "invalid" ? result.message : copy.validation.required);
    return null;
  };
  const toggleMode = () => {
    if (mode === "input" && !commitInput()) return;
    transitionDatePickerMode(rootRef.current, () =>
      setMode((current) => (current === "calendar" ? "input" : "calendar")),
    );
  };
  const confirmDate = (nextValue: IsoDate) => {
    if (nextValue !== value) triggerHaptic("light");
    onValueChange(nextValue);
    onOpenChange(false);
  };
  const commit = () => {
    const date = mode === "input" ? commitInput() : validateCalendarDate();
    if (!date) return;
    confirmDate(date.toString());
  };

  return (
    <div {...bem({ modifiers: mode === "input" ? ["input"] : [] })} ref={rootRef}>
      <div {...bem({ element: "toolbar" })}>
        <IconButton
          color="standard"
          size="small"
          icon={<MdSymbol size={24}>close</MdSymbol>}
          tooltip={copy.cancel}
          onClick={() => onOpenChange(false)}
        />
        <Button color="text" onClick={commit}>
          {copy.save}
        </Button>
      </div>
      <header {...bem({ element: "header" })}>
        <div {...bem({ element: "heading" })}>
          <div {...bem({ element: "title" })}>
            {mode === "input" ? copy.inputTitle : copy.title}
          </div>
          <div {...bem({ element: "headline" })}>{formatHeadline(draft.date)}</div>
        </div>
        <IconButton
          color="standard"
          size="small"
          icon={
            mode === "input" ? (
              <MdSymbol size={24}>calendar_month</MdSymbol>
            ) : (
              <MdSymbol size={24}>edit</MdSymbol>
            )
          }
          tooltip={mode === "input" ? copy.switchToCalendar : copy.switchToTextInput}
          onClick={toggleMode}
        />
      </header>
      <div {...bem({ element: "content" })}>
        {mode === "calendar" ? (
          <DateCalendar
            value={draft.date.toString()}
            onValueChange={(nextValue) => {
              const nextDate = parseIsoDate(nextValue);
              if (nextDate) updateDate(nextDate);
            }}
            onConfirm={confirmDate}
            initialDate={value ?? undefined}
            min={min}
            max={max}
            isDateDisabled={isDateDisabled}
          />
        ) : (
          <div {...bem({ element: "input" })}>
            <TextField
              {...bem({ element: "field" })}
              label={copy.date}
              variant={textFieldVariant}
              leadingIcon={leadingIcon}
              value={draft.inputValue}
              autoComplete="off"
              inputMode="numeric"
              placeholder={dateInputPlaceholder}
              supportingText={inputError ?? copy.input.format}
              error={inputError}
              onChange={(event) => {
                const inputValue = event.currentTarget.value;
                setDraft((current) => ({ ...current, inputValue }));
                setInputError(undefined);
              }}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  if (commitInput()) {
                    transitionDatePickerMode(rootRef.current, () => setMode("calendar"));
                  }
                }
              }}
            />
          </div>
        )}
      </div>
      {mode === "calendar" && inputError && (
        <p {...bem({ element: "calendar-error" })} role="alert">
          {inputError}
        </p>
      )}
      <footer {...bem({ element: "actions" })}>
        <Button color="text" onClick={() => onOpenChange(false)}>
          {copy.cancel}
        </Button>
        <Button color="text" onClick={commit}>
          {copy.ok}
        </Button>
      </footer>
    </div>
  );
}
