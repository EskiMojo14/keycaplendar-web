import type { PayloadAction } from "@reduxjs/toolkit";
import { useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import BEMHelper from "react-bem-helper";
import { useLocalSlice } from "use-local-slice";

import { Button } from "#/shared/components/buttons/button";
import { IconButton } from "#/shared/components/buttons/icon-button";
import { Dialog } from "#/shared/components/dialog";
import { UnmarkedFields } from "#/shared/components/field-requirements";
import { MdSymbol } from "#/shared/components/symbol";
import { TextField } from "#/shared/components/text-field";
import type { SingleLineTextFieldProps } from "#/shared/components/text-field";
import { useHapticFeedback } from "#/shared/lib/feedback/haptics";

import * as copy from "./copy";
import {
  dateInputPlaceholder,
  formatInputDate,
  formatRangeHeadline,
  getDateBounds,
  parseInputDate,
  parseIsoDate,
} from "./lib";
import type { DateConstraints, IsoDate } from "./lib";
import { DateRangeCalendar } from "./range-calendar";
import { transitionDatePickerMode } from "./transition";

const bem = BEMHelper("date-range-picker");

export interface DateRangeValue {
  start: IsoDate | null;
  end: IsoDate | null;
}

export interface DateRangePickerProps {
  open: boolean;
  value: DateRangeValue;
  onOpenChange: (open: boolean) => void;
  onValueChange: (value: DateRangeValue) => void;
  leadingIcon?: ReactNode;
  textFieldVariant?: SingleLineTextFieldProps["variant"];
  min?: IsoDate;
  max?: IsoDate;
  isDateDisabled?: (date: IsoDate) => boolean;
}

type RangeInputError = {
  field: "start" | "end" | "range";
  message: string;
};

export function DateRangePicker({ open, ...props }: DateRangePickerProps) {
  return (
    <Dialog
      open={open}
      density="medium"
      className="date-range-dialog"
      aria-label={copy.rangeTitle}
      onClose={() => props.onOpenChange(false)}
    >
      <UnmarkedFields>{open && <DateRangePickerContent {...props} />}</UnmarkedFields>
    </Dialog>
  );
}

interface RangeEditingState {
  /** Empty, a start alone while the end is still to be chosen, or complete. */
  draft: DateRangeValue;
  startText: string;
  endText: string;
  error?: RangeInputError;
}

interface RangeTextEdit {
  field: "startText" | "endText";
  text: string;
}

function formatRangeInput(isoDate: DateRangeValue["start"]) {
  const date = parseIsoDate(isoDate);
  return date ? formatInputDate(date) : "";
}

function rangeEditingState(draft: DateRangeValue): RangeEditingState {
  return { draft, startText: formatRangeInput(draft.start), endText: formatRangeInput(draft.end) };
}

const rangeReducers = {
  rangeChanged(_state: RangeEditingState, { payload }: PayloadAction<DateRangeValue>) {
    return rangeEditingState(payload);
  },
  dateChosen({ draft }: RangeEditingState, { payload }: PayloadAction<IsoDate>) {
    const { start, end } = draft;
    const choosingEnd = start !== null && end === null && payload >= start;
    return rangeEditingState(choosingEnd ? { start, end: payload } : { start: payload, end: null });
  },
  textEdited(state: RangeEditingState, { payload }: PayloadAction<RangeTextEdit>) {
    state[payload.field] = payload.text;
    state.error = undefined;
  },
  inputRejected(state: RangeEditingState, { payload }: PayloadAction<RangeInputError>) {
    state.error = payload;
  },
};

type DateRangePickerContentProps = Pick<
  DateRangePickerProps,
  | "value"
  | "onOpenChange"
  | "onValueChange"
  | "leadingIcon"
  | "textFieldVariant"
  | "min"
  | "max"
  | "isDateDisabled"
>;

function DateRangePickerContent({
  value,
  onOpenChange,
  onValueChange,
  leadingIcon,
  textFieldVariant = "outlined",
  min,
  max,
  isDateDisabled,
}: DateRangePickerContentProps) {
  const triggerHaptic = useHapticFeedback();
  const [{ draft, startText, endText, error }, actions] = useLocalSlice({
    initialState: rangeEditingState(value),
    reducers: rangeReducers,
  });
  const [mode, setMode] = useState<"calendar" | "input">("calendar");
  const rootRef = useRef<HTMLDivElement>(null);
  const bounds = useMemo(() => getDateBounds(min, max), [max, min]);
  const constraints = useMemo<DateConstraints>(
    () => ({ bounds, isDateDisabled }),
    [bounds, isDateDisabled],
  );
  const startDate = parseIsoDate(draft.start);
  const endDate = parseIsoDate(draft.end);
  const crossesYears = startDate && endDate ? startDate.year !== endDate.year : false;
  const headline =
    startDate && endDate
      ? `${formatRangeHeadline(startDate, crossesYears)} – ${formatRangeHeadline(endDate, crossesYears)}`
      : startDate
        ? formatRangeHeadline(startDate)
        : copy.rangeTitle;

  const updateFromInputs = () => {
    const startResult = parseInputDate(startText, constraints);
    const endResult = parseInputDate(endText, constraints);

    if (startResult.status === "invalid") {
      actions.inputRejected({ field: "start", message: startResult.message });
      return null;
    }

    if (endResult.status === "invalid") {
      actions.inputRejected({ field: "end", message: endResult.message });
      return null;
    }

    if (startResult.status !== "valid" || endResult.status !== "valid") {
      actions.inputRejected({ field: "range", message: copy.validation.rangeRequired });
      return null;
    }

    const start = startResult.date.toString();
    const end = endResult.date.toString();
    if (start > end) {
      actions.inputRejected({ field: "range", message: copy.validation.rangeOrder });
      return null;
    }

    actions.rangeChanged({ start, end });
    return { start, end };
  };
  const syncInputs = () => {
    const startResult = parseInputDate(startText, constraints);
    const endResult = parseInputDate(endText, constraints);

    if (startResult.status === "invalid") {
      actions.inputRejected({ field: "start", message: startResult.message });
      return false;
    }

    if (endResult.status === "invalid") {
      actions.inputRejected({ field: "end", message: endResult.message });
      return false;
    }

    const start = startResult.status === "valid" ? startResult.date : null;
    const end = endResult.status === "valid" ? endResult.date : null;
    if ((!start && end) || (!start && !end)) {
      actions.inputRejected({ field: "range", message: copy.validation.rangeRequired });
      return false;
    }

    if (start && end && start.compare(end) > 0) {
      actions.inputRejected({ field: "range", message: copy.validation.rangeOrder });
      return false;
    }

    actions.rangeChanged({ start: start && start.toString(), end: end && end.toString() });
    return true;
  };
  const toggleMode = () => {
    if (mode === "input" && !syncInputs()) return;
    transitionDatePickerMode(rootRef.current, () =>
      setMode((current) => (current === "calendar" ? "input" : "calendar")),
    );
  };
  const save = () => {
    const nextRange = updateFromInputs();
    if (!nextRange) return;

    if (nextRange.start !== value.start || nextRange.end !== value.end) triggerHaptic("light");
    onValueChange(nextRange);
    onOpenChange(false);
  };

  return (
    <div {...bem({ modifiers: mode === "input" ? ["input"] : [] })} ref={rootRef}>
      <header {...bem({ element: "header" })}>
        {mode === "calendar" && (
          <IconButton
            {...bem({ element: "close" })}
            color="standard"
            size="small"
            icon={<MdSymbol size={24}>close</MdSymbol>}
            tooltip={copy.cancel}
            onClick={() => onOpenChange(false)}
          />
        )}
        {mode === "calendar" && (
          <Button {...bem({ element: "save" })} color="text" onClick={save}>
            {copy.save}
          </Button>
        )}
        <div {...bem({ element: "heading" })}>
          <div {...bem({ element: "title" })}>
            {mode === "input" ? copy.rangeInputTitle : copy.rangeTitle}
          </div>
          <div {...bem({ element: "headline" })} aria-live="polite" aria-atomic="true">
            {headline}
          </div>
        </div>
        <IconButton
          {...bem({ element: "toggle" })}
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
      {mode === "calendar" && error && (
        <p {...bem({ element: "calendar-error" })} role="alert">
          {error.message}
        </p>
      )}
      {mode === "input" ? (
        <>
          <div {...bem({ element: "input" })}>
            <TextField
              label={copy.range.startDate}
              connectedEdges={["inline-end"]}
              variant={textFieldVariant}
              leadingIcon={leadingIcon}
              value={startText}
              autoComplete="off"
              inputMode="numeric"
              placeholder={dateInputPlaceholder}
              supportingText={error?.field === "start" ? error.message : copy.input.format}
              error={error?.field === "start" ? error.message : undefined}
              onChange={(event) => {
                actions.textEdited({ field: "startText", text: event.currentTarget.value });
              }}
            />
            <TextField
              label={copy.range.endDate}
              connectedEdges={["inline-start"]}
              variant={textFieldVariant}
              leadingIcon={leadingIcon}
              value={endText}
              autoComplete="off"
              inputMode="numeric"
              placeholder={dateInputPlaceholder}
              supportingText={error?.field === "end" ? error.message : copy.input.format}
              error={error?.field === "end" ? error.message : undefined}
              onChange={(event) => {
                actions.textEdited({ field: "endText", text: event.currentTarget.value });
              }}
            />
          </div>
          {error?.field === "range" && (
            <p {...bem({ element: "calendar-error" })} role="alert">
              {error.message}
            </p>
          )}
          <footer {...bem({ element: "actions" })}>
            <Button color="text" onClick={() => onOpenChange(false)}>
              {copy.cancel}
            </Button>
            <Button color="text" onClick={save}>
              {copy.ok}
            </Button>
          </footer>
        </>
      ) : (
        <DateRangeCalendar
          key={`${min}:${max}`}
          startDate={startDate}
          endDate={endDate}
          constraints={constraints}
          onChooseDate={actions.dateChosen}
        />
      )}
    </div>
  );
}
