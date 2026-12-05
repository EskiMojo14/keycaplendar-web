import { isAfter, isBefore, isSameYear } from "date-fns";
import { useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import BEMHelper from "react-bem-helper";

import { Button } from "#/shared/components/buttons/button";
import { IconButton } from "#/shared/components/buttons/icon-button";
import { Dialog } from "#/shared/components/dialog";
import { MdSymbol } from "#/shared/components/symbol";
import { TextField } from "#/shared/components/text-field";
import { useHapticFeedback } from "#/shared/lib/feedback/haptics";

import * as copy from "./copy";
import {
  dateInputFormat,
  formatInputDate,
  formatRangeHeadline,
  getDateBounds,
  parseInputDate,
  parseIsoDate,
  toIsoDate,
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
  min?: IsoDate;
  max?: IsoDate;
  isDateDisabled?: (date: IsoDate) => boolean;
}

type RangeInputError = {
  field: "start" | "end" | "range";
  message: string;
};

function getToday() {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  return today;
}

export function DateRangePicker({ open, ...props }: DateRangePickerProps) {
  return (
    <Dialog
      open={open}
      variant="standard"
      density="medium"
      className="date-range-dialog"
      aria-label={copy.rangeTitle}
      onClose={() => props.onOpenChange(false)}
    >
      {open && <DateRangePickerContent {...props} />}
    </Dialog>
  );
}

type DateRangePickerContentProps = Pick<
  DateRangePickerProps,
  "value" | "onOpenChange" | "onValueChange" | "leadingIcon" | "min" | "max" | "isDateDisabled"
>;

function DateRangePickerContent({
  value,
  onOpenChange,
  onValueChange,
  leadingIcon,
  min,
  max,
  isDateDisabled,
}: DateRangePickerContentProps) {
  const triggerHaptic = useHapticFeedback();
  const [draft, setDraft] = useState(value);
  const [mode, setMode] = useState<"calendar" | "input">("calendar");
  const rootRef = useRef<HTMLDivElement>(null);
  const [startText, setStartText] = useState(() => {
    const date = parseIsoDate(value.start);

    return date ? formatInputDate(date) : "";
  });
  const [endText, setEndText] = useState(() => {
    const date = parseIsoDate(value.end);

    return date ? formatInputDate(date) : "";
  });
  const [error, setError] = useState<RangeInputError>();
  const [today] = useState(getToday);
  const bounds = useMemo(() => getDateBounds(min, max), [max, min]);
  const constraints = useMemo<DateConstraints>(
    () => ({ bounds, isDateDisabled }),
    [bounds, isDateDisabled],
  );
  const startDate = parseIsoDate(draft.start);
  const endDate = parseIsoDate(draft.end);
  const crossesYears = startDate && endDate ? !isSameYear(startDate, endDate) : false;
  const headline =
    startDate && endDate
      ? `${formatRangeHeadline(startDate, crossesYears)} – ${formatRangeHeadline(endDate, crossesYears)}`
      : startDate
        ? formatRangeHeadline(startDate)
        : copy.rangeTitle;

  const updateDraft = (next: DateRangeValue) => {
    setDraft(next);
    const nextStartDate = parseIsoDate(next.start);
    const nextEndDate = parseIsoDate(next.end);
    setStartText(nextStartDate ? formatInputDate(nextStartDate) : "");
    setEndText(nextEndDate ? formatInputDate(nextEndDate) : "");
    setError(undefined);
  };
  const chooseDate = (date: Date) => {
    const isoDate = toIsoDate(date);

    if (!startDate || endDate) {
      updateDraft({ start: isoDate, end: null });
      return;
    }

    if (isBefore(date, startDate)) {
      updateDraft({ start: isoDate, end: null });
      return;
    }

    updateDraft({ start: draft.start, end: isoDate });
  };
  const updateFromInputs = () => {
    const startResult = parseInputDate(startText, constraints);
    const endResult = parseInputDate(endText, constraints);

    if (startResult.status === "invalid") {
      setError({ field: "start", message: startResult.message });
      return null;
    }

    if (endResult.status === "invalid") {
      setError({ field: "end", message: endResult.message });
      return null;
    }

    if (startResult.status !== "valid" || endResult.status !== "valid") {
      setError({ field: "range", message: copy.validation.rangeRequired });
      return null;
    }

    if (isAfter(startResult.date, endResult.date)) {
      setError({ field: "range", message: copy.validation.rangeOrder });
      return null;
    }

    setDraft({ start: toIsoDate(startResult.date), end: toIsoDate(endResult.date) });
    setError(undefined);
    return { start: toIsoDate(startResult.date), end: toIsoDate(endResult.date) };
  };
  const syncInputs = () => {
    const startResult = parseInputDate(startText, constraints);
    const endResult = parseInputDate(endText, constraints);

    if (startResult.status === "invalid") {
      setError({ field: "start", message: startResult.message });
      return false;
    }

    if (endResult.status === "invalid") {
      setError({ field: "end", message: endResult.message });
      return false;
    }

    const start = startResult.status === "valid" ? startResult.date : null;
    const end = endResult.status === "valid" ? endResult.date : null;
    if ((!start && end) || (!start && !end)) {
      setError({ field: "range", message: copy.validation.rangeRequired });
      return false;
    }

    if (start && end && isAfter(start, end)) {
      setError({ field: "range", message: copy.validation.rangeOrder });
      return false;
    }

    updateDraft({ start: start && toIsoDate(start), end: end && toIsoDate(end) });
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
            aria-label={copy.cancel}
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
          icon={<MdSymbol size={24}>{mode === "input" ? "calendar_month" : "edit"}</MdSymbol>}
          tooltip={mode === "input" ? copy.switchToCalendar : copy.switchToTextInput}
          tooltipAsLabel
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
              leadingIcon={leadingIcon}
              value={startText}
              autoComplete="off"
              inputMode="numeric"
              placeholder={dateInputFormat.placeholder}
              supportingText={error?.field === "start" ? error.message : copy.input.format}
              error={error?.field === "start" ? error.message : undefined}
              onChange={(event) => {
                setStartText(event.currentTarget.value);
                setError(undefined);
              }}
            />
            <TextField
              label={copy.range.endDate}
              leadingIcon={leadingIcon}
              value={endText}
              autoComplete="off"
              inputMode="numeric"
              placeholder={dateInputFormat.placeholder}
              supportingText={error?.field === "end" ? error.message : copy.input.format}
              error={error?.field === "end" ? error.message : undefined}
              onChange={(event) => {
                setEndText(event.currentTarget.value);
                setError(undefined);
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
          today={today}
          constraints={constraints}
          onChooseDate={chooseDate}
        />
      )}
    </div>
  );
}
