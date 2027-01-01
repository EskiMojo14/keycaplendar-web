import { useId, useMemo, useRef, useState } from "react";
import type { CSSProperties, PointerEvent as ReactPointerEvent, Ref } from "react";
import BEMHelper from "react-bem-helper";
import { flushSync } from "react-dom";

import { Button } from "#/shared/components/buttons/button";
import { IconButton } from "#/shared/components/buttons/icon-button";
import { PickerButton } from "#/shared/components/date-time-pickers/picker-button";
import { Dialog } from "#/shared/components/dialog";
import { MdSymbol } from "#/shared/components/symbol";
import { TextField } from "#/shared/components/text-field";
import type { SingleLineTextFieldProps } from "#/shared/components/text-field";
import { withTooltip } from "#/shared/components/tooltip";
import { WillEmphasize } from "#/shared/components/will-emphasize";
import { useHapticFeedback } from "#/shared/lib/feedback/haptics";
import { mergeRefs } from "#/shared/lib/merge-refs";

import * as copy from "./copy";
import { focusFirstInvalid } from "./focus-first-invalid";
import { formatTime, parseTime } from "./lib";
import type { ParsedTime, TimeValue } from "./lib";

const bem = BEMHelper("time-picker");
const TimeSelectorButton = withTooltip(PickerButton);

export type HourCycle = "h12" | "h24";
type Selection = "hour" | "minute";
type TimeMode = "clock" | "input";

export interface TimePickerProps {
  open: boolean;
  value: TimeValue | null;
  onOpenChange: (open: boolean) => void;
  onValueChange: (value: TimeValue) => void;
  label?: string;
  hourCycle?: HourCycle;
  layout?: "vertical" | "horizontal";
}

export interface TimeFieldProps {
  value: TimeValue | null;
  onValueChange: (value: TimeValue | null) => void;
  required?: boolean;
  error?: string;
  ref?: Ref<HTMLInputElement>;
  label?: string;
  textFieldVariant?: SingleLineTextFieldProps["variant"];
  hourCycle?: HourCycle;
  disabled?: boolean;
  className?: string;
}

function getDisplayHour(hour: number, hourCycle: HourCycle) {
  if (hourCycle === "h24") return hour;

  return hour % 12 || 12;
}

function formatFieldTime(value: TimeValue | null, hourCycle: HourCycle) {
  const time = parseTime(value);
  if (!time) return "";
  const date = new Date(2000, 0, 1, time.hour, time.minute);

  return new Intl.DateTimeFormat(copy.enGbLocale, {
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: hourCycle === "h12" ? "h12" : "h23",
  }).format(date);
}

function pad(value: number) {
  return String(value).padStart(2, "0");
}

function getCurrentTime(): ParsedTime {
  const now = new Date();

  return { hour: now.getHours(), minute: now.getMinutes() };
}

const dialCenter = 128;
const outerRadius = 101;
const innerRadius = 69;

function dialPoint(index: number, radius: number) {
  const angle = (index / 12) * Math.PI * 2;

  return {
    left: dialCenter + Math.sin(angle) * radius,
    top: dialCenter - Math.cos(angle) * radius,
  };
}

/** Keeps the hand turning the short way round, e.g. from 55 to 0 minutes. */
function useShortestRotation(angle: number) {
  const [target, setTarget] = useState(angle);
  const [rotation, setRotation] = useState(angle);

  if (target !== angle) {
    const delta = ((((angle - rotation) % 360) + 540) % 360) - 180;
    setTarget(angle);
    setRotation(rotation + delta);
  }

  return rotation;
}

interface DialLabel {
  key: string;
  value: number;
  label: string;
  accessibleLabel: string;
  radius: number;
  index: number;
  selected: boolean;
  onSelect: () => void;
  onStep: (direction: 1 | -1) => void;
}

/**
 * A press on a label chooses it on release unless it moves first. One elsewhere on the face drags
 * straight away. A drag from a label suppresses the click that follows it.
 */
type DialGesture =
  | { phase: "idle" }
  | { phase: "pressed"; pointerId: number; label: HTMLButtonElement }
  | { phase: "dragging"; pointerId: number; fromLabel: boolean }
  | { phase: "released" };

interface DialProps {
  hour: number;
  minute: number;
  selection: Selection;
  hourCycle: HourCycle;
  onHourChange: (hour: number) => void;
  onMinuteChange: (minute: number) => void;
  onSelectionChange: (selection: Selection) => void;
}

interface DialStyle extends CSSProperties {
  "--_time-picker-rotation": string;
  "--_time-picker-radius": string;
}

function TimeDial({
  hour,
  minute,
  selection,
  hourCycle,
  onHourChange,
  onMinuteChange,
  onSelectionChange,
}: DialProps) {
  const dialRef = useRef<HTMLFieldSetElement>(null);
  const gestureRef = useRef<DialGesture>({ phase: "idle" });
  const hourLabelRefs = useRef(new Map<number, HTMLButtonElement>());
  const minuteLabelRefs = useRef(new Map<number, HTMLButtonElement>());
  const is24Hour = hourCycle === "h24";
  const selectedIndex = selection === "hour" ? hour % 12 : minute / 5;
  const selectedRadius = selection === "hour" && is24Hour && hour >= 12 ? innerRadius : outerRadius;
  const rotation = useShortestRotation(selectedIndex * 30);

  const setFromPointer = (event: ReactPointerEvent<HTMLFieldSetElement>) => {
    const dial = dialRef.current;
    if (!dial) return;
    const bounds = dial.getBoundingClientRect();
    const x = event.clientX - (bounds.left + bounds.width / 2);
    const y = event.clientY - (bounds.top + bounds.height / 2);
    const angle = (Math.atan2(x, -y) + Math.PI * 2) % (Math.PI * 2);
    const position = Math.round((angle / (Math.PI * 2)) * 12) % 12;

    if (selection === "minute") {
      const nextMinute = (Math.round(((angle / (Math.PI * 2)) * 60) / 5) * 5) % 60;
      onMinuteChange(nextMinute);
      return;
    }

    if (is24Hour) {
      const isInner = Math.hypot(x, y) < (outerRadius + innerRadius) / 2;
      onHourChange(isInner ? position + 12 : position);
      return;
    }

    onHourChange(position + (hour >= 12 ? 12 : 0));
  };

  const handlePointerDown = (event: ReactPointerEvent<HTMLFieldSetElement>) => {
    if (!event.isPrimary || event.button !== 0) return;

    const target = event.target instanceof Element ? event.target : null;
    const label = target?.closest<HTMLButtonElement>(".time-picker__dial-label") ?? null;
    if (target?.closest("button") && !label) return;
    const { pointerId } = event;
    event.currentTarget.setPointerCapture(pointerId);
    if (label) {
      gestureRef.current = { phase: "pressed", pointerId, label };
      return;
    }
    event.preventDefault();
    gestureRef.current = { phase: "dragging", pointerId, fromLabel: false };
    setFromPointer(event);
  };
  const activeGesture = (pointerId: number) => {
    const gesture = gestureRef.current;
    if (gesture.phase !== "pressed" && gesture.phase !== "dragging") return undefined;
    return gesture.pointerId === pointerId ? gesture : undefined;
  };
  const handlePointerMove = (event: ReactPointerEvent<HTMLFieldSetElement>) => {
    const { pointerId } = event;
    const gesture = activeGesture(pointerId);
    if (!gesture) return;
    if (gesture.phase === "pressed") {
      gestureRef.current = { phase: "dragging", pointerId, fromLabel: true };
    }
    setFromPointer(event);
  };
  const handlePointerUp = (event: ReactPointerEvent<HTMLFieldSetElement>) => {
    const gesture = activeGesture(event.pointerId);
    if (!gesture) return;
    gestureRef.current = { phase: "idle" };
    if (gesture.phase === "pressed") {
      gesture.label.click();
      return;
    }
    if (selection === "hour") onSelectionChange("minute");
    if (!gesture.fromLabel) return;
    const released: DialGesture = { phase: "released" };
    gestureRef.current = released;
    requestAnimationFrame(() => {
      if (gestureRef.current === released) gestureRef.current = { phase: "idle" };
    });
  };
  const handlePointerCancel = (event: ReactPointerEvent<HTMLFieldSetElement>) => {
    if (activeGesture(event.pointerId)) gestureRef.current = { phase: "idle" };
  };

  const hourLabels: Array<DialLabel> = Array.from(
    { length: is24Hour ? 24 : 12 },
    (_, labelIndex): DialLabel => {
      const index = labelIndex % 12;
      const isInner = labelIndex >= 12;
      const hourValue = is24Hour ? labelIndex : index + (hour >= 12 ? 12 : 0);
      const label = is24Hour ? pad(hourValue) : String(index || 12);

      return {
        key: is24Hour ? `hour-${hourValue}` : `hour-position-${index}`,
        value: hourValue,
        label,
        accessibleLabel: copy.hour.select(label),
        radius: isInner ? innerRadius : outerRadius,
        index,
        selected: hour === hourValue,
        onSelect: () => {
          onHourChange(hourValue);
          onSelectionChange("minute");
          const nearestMinuteLabel = (Math.round(minute / 5) * 5) % 60;
          requestAnimationFrame(() => minuteLabelRefs.current.get(nearestMinuteLabel)?.focus());
        },
        onStep: (direction) => {
          const nextHour = (hour + direction + 24) % 24;
          onHourChange(nextHour);
          requestAnimationFrame(() => hourLabelRefs.current.get(nextHour)?.focus());
        },
      };
    },
  );
  const minuteLabels = Array.from({ length: 12 }, (_, index): DialLabel => {
    const value = index * 5;

    return {
      key: `minute-${value}`,
      value,
      label: pad(value),
      accessibleLabel: copy.minute.select(pad(value)),
      radius: outerRadius,
      index,
      selected: minute === value,
      onSelect: () => onMinuteChange(value),
      onStep: (direction) => {
        const nextMinute = (minute + direction * 5 + 60) % 60;
        onMinuteChange(nextMinute);
        requestAnimationFrame(() => minuteLabelRefs.current.get(nextMinute)?.focus());
      },
    };
  });
  const labels = selection === "hour" ? hourLabels : minuteLabels;
  const dialStyle: DialStyle = {
    "--_time-picker-rotation": `${rotation}deg`,
    "--_time-picker-radius": `${selectedRadius}px`,
  };

  return (
    <fieldset
      {...bem({ element: "dial" })}
      ref={dialRef}
      style={dialStyle}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerCancel}
    >
      <legend {...bem({ element: "visually-hidden" })}>{copy.clockFace}</legend>
      <span {...bem({ element: "hand" })} aria-hidden="true">
        <span {...bem({ element: "track" })} />
        <span {...bem({ element: "handle" })} />
      </span>
      <div {...bem({ element: "face" })} key={selection}>
        {labels.map((label) => {
          const point = dialPoint(label.index, label.radius);

          return (
            <PickerButton
              {...bem({ element: "dial-label" })}
              ref={(element) => {
                if (selection === "hour") {
                  if (element) hourLabelRefs.current.set(label.value, element);
                  else hourLabelRefs.current.delete(label.value);
                  return;
                }
                if (element) minuteLabelRefs.current.set(label.value, element);
                else minuteLabelRefs.current.delete(label.value);
              }}
              key={label.key}
              type="button"
              style={point}
              aria-label={label.accessibleLabel}
              aria-pressed={label.selected}
              onClick={(event) => {
                if (gestureRef.current.phase === "released") {
                  gestureRef.current = { phase: "idle" };
                  event.preventDefault();
                  return;
                }

                label.onSelect();
              }}
              onKeyDown={(event) => {
                if (event.key === "ArrowRight" || event.key === "ArrowUp") {
                  event.preventDefault();
                  label.onStep(1);
                } else if (event.key === "ArrowLeft" || event.key === "ArrowDown") {
                  event.preventDefault();
                  label.onStep(-1);
                }
              }}
            >
              {label.label}
            </PickerButton>
          );
        })}
      </div>
      {/* Labels under the handle switch to on-primary: a copy of the face shows through a
          handle-sized window that turns with the hand, and the copy turns back by the same angle. */}
      <span {...bem({ element: "hand", modifiers: ["highlight"] })} aria-hidden="true">
        <span {...bem({ element: "highlight" })}>
          <span {...bem({ element: "highlight-face" })} key={selection}>
            {labels.map((label) => {
              const point = dialPoint(label.index, label.radius);

              return (
                <span {...bem({ element: "highlight-label" })} key={label.key} style={point}>
                  {label.label}
                </span>
              );
            })}
          </span>
        </span>
      </span>
      <span {...bem({ element: "center" })} aria-hidden="true" />
    </fieldset>
  );
}

type PeriodOrientation = "vertical" | "horizontal";

interface PeriodToggleProps {
  isPm: boolean;
  orientation: PeriodOrientation;
  spacing: "small" | "large";
  onPeriodChange: (pm: boolean) => void;
}

function PeriodToggle({ isPm, orientation, spacing, onPeriodChange }: PeriodToggleProps) {
  return (
    <fieldset {...bem({ element: "period", modifiers: [orientation, spacing] })}>
      <legend {...bem({ element: "visually-hidden" })}>{copy.amOrPm}</legend>
      <PickerButton
        {...bem({ element: "period-button", modifiers: [!isPm ? "selected" : ""] })}
        aria-pressed={!isPm}
        onClick={() => onPeriodChange(false)}
      >
        <WillEmphasize>{copy.am}</WillEmphasize>
      </PickerButton>
      <PickerButton
        {...bem({ element: "period-button", modifiers: [isPm ? "selected" : ""] })}
        aria-pressed={isPm}
        onClick={() => onPeriodChange(true)}
      >
        <WillEmphasize>{copy.pm}</WillEmphasize>
      </PickerButton>
    </fieldset>
  );
}

export function TimePicker({ open, ...props }: TimePickerProps) {
  return (
    <Dialog
      open={open}
      density="medium"
      className="time-picker-dialog"
      aria-label={props.label ?? copy.time}
      onClose={() => props.onOpenChange(false)}
    >
      {open && <TimePickerContent {...props} />}
    </Dialog>
  );
}

type TimePickerContentProps = Pick<
  TimePickerProps,
  "value" | "onOpenChange" | "onValueChange" | "hourCycle" | "layout"
>;

interface InputError {
  field: Selection;
  message: string;
}

function TimePickerContent({
  value,
  onOpenChange,
  onValueChange,
  hourCycle = "h24",
  layout = "horizontal",
}: TimePickerContentProps) {
  const triggerHaptic = useHapticFeedback();
  const [draftTime, setDraftTime] = useState(() => parseTime(value) ?? getCurrentTime());
  const { hour, minute } = draftTime;
  const [selection, setSelection] = useState<Selection>("hour");
  const [mode, setMode] = useState<TimeMode>("clock");
  const [inputHour, setInputHour] = useState(() => pad(getDisplayHour(draftTime.hour, hourCycle)));
  const [inputMinute, setInputMinute] = useState(() => pad(draftTime.minute));
  const [inputError, setInputError] = useState<InputError>();
  const hourInputRef = useRef<HTMLInputElement>(null);
  const minuteInputRef = useRef<HTMLInputElement>(null);
  const errorId = useId();
  const isPm = hour >= 12;
  const displayHour = getDisplayHour(hour, hourCycle);
  const is12Hour = hourCycle === "h12";
  // Applied by CSS only where the dial sits below the fields (vertical layout or narrow screens).
  const isWideSelector = mode === "clock" && !is12Hour;

  const updateHour = (nextHour: number) => {
    setDraftTime((current) => ({ ...current, hour: nextHour }));
    setInputHour(pad(getDisplayHour(nextHour, hourCycle)));
  };
  const updateMinute = (nextMinute: number) => {
    const normalized = ((nextMinute % 60) + 60) % 60;
    setDraftTime((current) => ({ ...current, minute: normalized }));
    setInputMinute(pad(normalized));
  };
  const setPeriod = (pm: boolean) => {
    const nextHour = pm ? (hour % 12) + 12 : hour % 12;
    setDraftTime((current) => ({ ...current, hour: nextHour }));
    if (mode === "clock") setInputHour(pad(getDisplayHour(nextHour, hourCycle)));
  };
  const reportInputError = (field: Selection, message: string) => {
    setInputError({ field, message });
    requestAnimationFrame(() => {
      (field === "hour" ? hourInputRef : minuteInputRef).current?.focus();
    });
  };
  const updateFromInputs = () => {
    const parsedHour = Number(inputHour);
    const parsedMinute = Number(inputMinute);
    const maxHour = is12Hour ? 12 : 23;
    const minHour = is12Hour ? 1 : 0;

    if (
      !inputHour ||
      !Number.isInteger(parsedHour) ||
      parsedHour < minHour ||
      parsedHour > maxHour
    ) {
      reportInputError("hour", copy.hour.invalid);
      return null;
    }

    if (!inputMinute || !Number.isInteger(parsedMinute) || parsedMinute > 59) {
      reportInputError("minute", copy.minute.invalid);
      return null;
    }

    const nextHour = is12Hour ? (parsedHour % 12) + (isPm ? 12 : 0) : parsedHour;
    const nextTime = { hour: nextHour, minute: parsedMinute };
    setDraftTime(nextTime);
    setInputError(undefined);

    return nextTime;
  };
  const save = () => {
    const nextTime = mode === "input" ? updateFromInputs() : { hour, minute };
    if (!nextTime) return;
    const nextValue = formatTime(nextTime);
    if (nextValue !== value) triggerHaptic("light");
    onValueChange(nextValue);
    onOpenChange(false);
  };
  const toggleMode = () => {
    if (mode === "input") {
      const nextTime = updateFromInputs();
      if (!nextTime) return;
      setMode("clock");
      return;
    }

    setInputHour(pad(displayHour));
    setInputMinute(pad(minute));
    setInputError(undefined);
    flushSync(() => setMode("input"));
    hourInputRef.current?.focus();
  };

  const timeSelector = (field: Selection) => {
    const text = field === "hour" ? pad(displayHour) : pad(minute);
    const selected = selection === field;

    return (
      <TimeSelectorButton
        {...bem({ element: "time-selector", modifiers: [selected ? "selected" : ""] })}
        aria-pressed={selected}
        tooltip={field === "hour" ? copy.hour.edit(text) : copy.minute.edit(text)}
        tooltipAsLabel
        onClick={() => setSelection(field)}
      >
        {text}
      </TimeSelectorButton>
    );
  };
  const timeInput = (field: Selection) => {
    const isHour = field === "hour";
    const error = inputError?.field === field ? inputError : undefined;

    return (
      <div {...bem({ element: "input-field" })}>
        <input
          {...bem({ element: "time-input", modifiers: [error ? "error" : ""] })}
          ref={isHour ? hourInputRef : minuteInputRef}
          aria-label={isHour ? copy.hour.label : copy.minute.label}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          value={isHour ? inputHour : inputMinute}
          inputMode="numeric"
          autoComplete="off"
          maxLength={2}
          onFocus={(event) => event.currentTarget.select()}
          onChange={(event) => {
            const digits = event.currentTarget.value.replace(/\D/g, "").slice(0, 2);
            setInputError(undefined);

            if (!isHour) {
              setInputMinute(digits);
              return;
            }

            setInputHour(digits);
            if (digits.length === 2) minuteInputRef.current?.focus();
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter") save();
          }}
        />
        {error && (
          <span {...bem({ element: "supporting-text" })} id={errorId}>
            {error.message}
          </span>
        )}
      </div>
    );
  };

  // The slot keeps its size across the switch between selector and input, so it can animate.
  const fieldSlot = (field: Selection) => (
    <div {...bem({ element: "field-slot", modifiers: [isWideSelector ? "wide" : ""] })}>
      {mode === "clock" ? timeSelector(field) : timeInput(field)}
    </div>
  );

  const periodOrientation: PeriodOrientation =
    mode === "clock" && layout === "horizontal" ? "horizontal" : "vertical";

  return (
    <section {...bem({ modifiers: [layout, mode] })}>
      <div {...bem({ element: "content" })}>
        <div {...bem({ element: "display", modifiers: [periodOrientation] })}>
          <fieldset {...bem({ element: "fields" })}>
            <legend {...bem({ element: "visually-hidden" })}>{copy.time}</legend>
            {fieldSlot("hour")}
            <span {...bem({ element: "separator" })} aria-hidden="true">
              :
            </span>
            {fieldSlot("minute")}
          </fieldset>
          {is12Hour && (
            <PeriodToggle
              isPm={isPm}
              orientation={periodOrientation}
              spacing={mode === "input" ? "small" : "large"}
              onPeriodChange={setPeriod}
            />
          )}
        </div>
        {/* The dial stays mounted in text mode so its slot can collapse with the dialog. */}
        <div {...bem({ element: "dial-slot" })} inert={mode === "input"}>
          <div {...bem({ element: "dial-clip" })}>
            <TimeDial
              hour={hour}
              minute={minute}
              selection={selection}
              hourCycle={hourCycle}
              onHourChange={updateHour}
              onMinuteChange={updateMinute}
              onSelectionChange={setSelection}
            />
          </div>
        </div>
      </div>
      <footer {...bem({ element: "actions" })}>
        <IconButton
          {...bem({ element: "mode-toggle" })}
          color="standard"
          icon={
            mode === "input" ? (
              <MdSymbol size={24}>schedule</MdSymbol>
            ) : (
              <MdSymbol size={24}>keyboard</MdSymbol>
            )
          }
          tooltip={mode === "input" ? copy.switchToClock : copy.switchToTextInput}
          onClick={toggleMode}
        />
        <Button color="text" onClick={() => onOpenChange(false)}>
          {copy.cancel}
        </Button>
        <Button color="text" onClick={save}>
          {copy.ok}
        </Button>
      </footer>
    </section>
  );
}

export function TimeField({
  value,
  onValueChange,
  required,
  error,
  ref,
  label = copy.time,
  textFieldVariant,
  hourCycle = "h24",
  disabled,
  className,
}: TimeFieldProps) {
  const [open, setOpen] = useState(false);
  const [validationError, setValidationError] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const mergedRef = useMemo(() => mergeRefs(inputRef, ref), [ref]);
  if (value !== null && !parseTime(value))
    throw new Error("TimeField requires a valid HH:mm time.");

  return (
    <div {...bem({ element: "field", extra: className })}>
      <TextField
        ref={mergedRef}
        label={label}
        variant={textFieldVariant}
        value={formatFieldTime(value, hourCycle)}
        readOnly
        disabled={disabled}
        aria-required={required}
        error={error || validationError}
        trailingIcon={
          <IconButton
            color="standard"
            size="small"
            icon={<MdSymbol size={24}>schedule</MdSymbol>}
            tooltip={copy.timeField}
            disabled={disabled}
            onClick={() => setOpen(true)}
          />
        }
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
      />
      <input
        type="time"
        value={value ?? ""}
        required={required}
        disabled={disabled}
        hidden
        inert
        onChange={(event) => onValueChange(event.currentTarget.value || null)}
        onInvalid={(event) => {
          event.preventDefault();
          setValidationError(event.currentTarget.validationMessage);
          focusFirstInvalid(event.currentTarget, inputRef.current);
        }}
      />
      <TimePicker
        open={open}
        value={value}
        onOpenChange={setOpen}
        onValueChange={(next) => {
          setValidationError("");
          onValueChange(next);
        }}
        label={label}
        hourCycle={hourCycle}
      />
    </div>
  );
}
