import { radEventListeners } from "rad-event-listeners";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import BEMHelper from "react-bem-helper";

import { IconButton } from "#/shared/components/buttons/icon-button";
import { MdSymbol } from "#/shared/components/symbol";
import { TextField } from "#/shared/components/text-field";
import { useNativeFormValue } from "#/shared/hooks/use-native-form-value";
import { useHapticFeedback } from "#/shared/lib/feedback/haptics";
import { mergeRefs } from "#/shared/lib/merge-refs";
import { isPopoverOpen, positionPopover } from "#/shared/lib/popover";
import { durationInMilliseconds } from "#/shared/styles/motion/time";

import { DateCalendar } from "./calendar";
import * as copy from "./copy";
import type { DateFieldProps } from "./field";
import {
  dateInputFormat,
  formatInputDate,
  getDateBounds,
  parseInputDate,
  parseIsoDate,
  toIsoDate,
} from "./lib";
import type { DateConstraints, IsoDate } from "./lib";

const bem = BEMHelper("docked-date-picker");

export type DockedDatePickerProps = DateFieldProps;

type PopoverPlacement = "above" | "below";

function updatePlacement(popover: HTMLElement, anchor: HTMLElement): PopoverPlacement {
  const placement =
    popover.getBoundingClientRect().bottom <= anchor.getBoundingClientRect().top + 1
      ? "above"
      : "below";
  popover.dataset.placement = placement;

  return placement;
}

/** Reveals the surface from the edge next to the field, so it grows away from it. */
function revealPopover(popover: HTMLElement, placement: PopoverPlacement) {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  const style = getComputedStyle(popover);
  popover.animate(
    {
      clipPath: [
        style.getPropertyValue(`--date-picker-docked-clip-${placement}`),
        style.getPropertyValue("--date-picker-docked-clip-open"),
      ],
    },
    {
      duration: durationInMilliseconds(style, "--md-sys-motion-spring-default-spatial-duration"),
      easing: style.getPropertyValue("--md-sys-motion-spring-default-spatial").trim(),
    },
  );
}

export function DockedDatePicker({
  value: valueProp,
  defaultValue = null,
  onValueChange,
  onFocus,
  onBlur,
  name,
  form,
  required,
  error: suppliedError,
  ref,
  label = copy.date,
  leadingIcon,
  textFieldVariant,
  min,
  max,
  isDateDisabled,
  disabled,
  className,
}: DockedDatePickerProps) {
  const triggerHaptic = useHapticFeedback();
  const generatedId = useId();
  const anchorName = `--date-picker-${generatedId.replace(/[^a-zA-Z0-9_-]/g, "-")}`;
  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const mergedRef = useMemo(() => mergeRefs(inputRef, ref), [ref]);
  const popoverRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [editedInput, setEditedInput] = useState<{
    value: IsoDate | null;
    text: string;
  } | null>(null);
  const [error, setError] = useState<string>();
  const { value, setValue } = useNativeFormValue({
    ref: inputRef,
    value: valueProp,
    defaultValue,
    onValueChange,
    onReset: (restored) => {
      popoverRef.current?.hidePopover();
      setEditedInput(null);
      setError(undefined);
      const restoredDate = parseIsoDate(restored);
      if (inputRef.current)
        inputRef.current.value = restoredDate ? formatInputDate(restoredDate) : "";
    },
  });
  const selectedDate = parseIsoDate(value);
  const formattedValue = selectedDate ? formatInputDate(selectedDate) : "";
  const inputValue = editedInput?.value === value ? editedInput.text : formattedValue;
  const bounds = useMemo(() => getDateBounds(min, max), [max, min]);
  const constraints = useMemo<DateConstraints>(
    () => ({ bounds, isDateDisabled }),
    [bounds, isDateDisabled],
  );
  const inputResult = parseInputDate(inputValue, constraints);
  const inputError = inputResult.status === "invalid" ? inputResult.message : "";
  const formValue = inputResult.status === "valid" ? toIsoDate(inputResult.date) : "";
  useEffect(() => {
    inputRef.current?.setCustomValidity(inputError);
  }, [inputError]);
  useEffect(() => {
    const root = rootRef.current;
    const popover = popoverRef.current;
    const field = root?.querySelector<HTMLElement>(".text-field");
    const calendar = popover?.querySelector<HTMLElement>(".date-picker-calendar");
    if (!root || !popover || !field || !calendar) return undefined;

    const previousAnchor = field.style.anchorName;
    const previousBlockSize = popover.style.blockSize;
    field.style.anchorName =
      previousAnchor && previousAnchor !== "none" ? `${previousAnchor}, ${anchorName}` : anchorName;
    popover.style.positionAnchor = anchorName;

    const position = () => {
      positionPopover(popover, field, "end");
      updatePlacement(popover, field);
    };
    const updatePopoverSize = () => {
      const blockSize = calendar.getBoundingClientRect().height;
      if (blockSize > 0) popover.style.blockSize = `${blockSize}px`;
    };
    const toggle = () => {
      const isOpen = isPopoverOpen(popover);
      setOpen(isOpen);
      if (isOpen) {
        updatePopoverSize();
        position();
      }
    };
    const beforeToggle = (event: ToggleEvent) => {
      popover.inert = event.newState === "closed";
    };
    // The popover is manual so clicks on the field don't light-dismiss it.
    const dismissOutside = (event: Event) => {
      if (
        event.target instanceof Node &&
        !root.contains(event.target) &&
        !popover.contains(event.target) &&
        isPopoverOpen(popover)
      ) {
        popover.hidePopover();
      }
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented || !isPopoverOpen(popover)) return;
      event.preventDefault();
      event.stopPropagation();
      inputRef.current?.focus();
      popover.hidePopover();
    };
    const listeners = new AbortController();
    const { signal } = listeners;
    const unsubscribePopover = radEventListeners(
      popover,
      {
        beforetoggle: beforeToggle,
        toggle,
      },
      { signal },
    );
    const unsubscribeDocument = radEventListeners(
      document,
      {
        focusin: [dismissOutside, true],
        pointerdown: [dismissOutside, true],
        keydown: escape,
        scroll: [position, true],
      },
      { signal },
    );
    const unsubscribeWindow = radEventListeners(window, { resize: position }, { signal });
    const resizeObserver = new ResizeObserver((entries) => {
      if (entries.some(({ target }) => target === calendar)) updatePopoverSize();
      position();
    });
    resizeObserver.observe(root);
    resizeObserver.observe(field);
    resizeObserver.observe(calendar);
    resizeObserver.observe(popover);
    popover.inert = !isPopoverOpen(popover);

    return () => {
      resizeObserver.disconnect();
      listeners.abort();
      unsubscribePopover();
      unsubscribeDocument();
      unsubscribeWindow();
      field.style.anchorName = previousAnchor;
      popover.style.blockSize = previousBlockSize;
    };
  }, [anchorName]);

  const openPopover = () => {
    const popover = popoverRef.current;
    const root = rootRef.current;
    const field = root?.querySelector<HTMLElement>(".text-field");
    if (disabled || !popover || !root || !field || isPopoverOpen(popover)) return;
    popover.showPopover();
    const calendar = popover.querySelector<HTMLElement>(".date-picker-calendar");
    const blockSize = calendar?.getBoundingClientRect().height;
    if (blockSize) popover.style.blockSize = `${blockSize}px`;
    positionPopover(popover, field, "end");
    revealPopover(popover, updatePlacement(popover, field));
  };
  const togglePopover = () => {
    const popover = popoverRef.current;
    if (popover && isPopoverOpen(popover)) popover.hidePopover();
    else openPopover();
  };
  const commitInput = () => {
    const result = parseInputDate(inputValue, constraints);
    if (result.status === "empty") {
      setError(required ? copy.validation.required : undefined);
      if (!required) {
        setEditedInput({ value: null, text: "" });
        setValue(null);
      }
      return;
    }

    if (result.status === "invalid") {
      setError(result.message);
      return;
    }

    setError(undefined);
    const nextValue = toIsoDate(result.date);
    setEditedInput({ value: nextValue, text: formatInputDate(result.date) });
    setValue(nextValue);
  };
  const selectDate = (nextValue: IsoDate) => {
    if (inputRef.current?.matches(":disabled")) return;
    const date = parseIsoDate(nextValue);
    if (!date) return;
    setEditedInput({ value: nextValue, text: formatInputDate(date) });
    setError(undefined);
    if (nextValue !== value) triggerHaptic("light");
    setValue(nextValue);
    if (popoverRef.current?.contains(document.activeElement)) inputRef.current?.focus();
    popoverRef.current?.hidePopover();
  };

  return (
    <div {...bem({ extra: className })} ref={rootRef}>
      <TextField
        ref={mergedRef}
        form={form}
        required={required}
        label={label}
        variant={textFieldVariant}
        leadingIcon={leadingIcon}
        value={inputValue}
        disabled={disabled}
        autoComplete="off"
        inputMode="numeric"
        placeholder={dateInputFormat.placeholder}
        trailingIcon={
          <IconButton
            color="standard"
            size="small"
            icon={<MdSymbol size={24}>calendar_month</MdSymbol>}
            tooltip={copy.dateField}
            aria-haspopup="dialog"
            aria-expanded={open}
            aria-controls={`${generatedId}-popover`}
            disabled={disabled}
            onClick={togglePopover}
          />
        }
        supportingText={error ?? copy.input.format}
        error={suppliedError || error}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={`${generatedId}-popover`}
        onClick={openPopover}
        onChange={(event) => {
          setEditedInput({ value, text: event.currentTarget.value });
          setError(undefined);
        }}
        onFocus={onFocus}
        onBlur={(event) => {
          commitInput();
          onBlur?.(event);
        }}
        onInvalid={(event) => setError(event.currentTarget.validationMessage)}
        onKeyDown={(event) => {
          if (event.nativeEvent.isComposing) return;
          const popover = popoverRef.current;
          if (event.key === "Escape" && popover && isPopoverOpen(popover)) {
            event.preventDefault();
            popover.hidePopover();
          } else if (event.key === "Enter") {
            commitInput();
          }
        }}
      />
      {name && (
        <input type="hidden" name={name} form={form} value={formValue} disabled={disabled} />
      )}
      <div
        {...bem({ element: "popover" })}
        id={`${generatedId}-popover`}
        ref={popoverRef}
        // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- A native dialog popover takes focus from the editable field when shown.
        role="dialog"
        aria-label={copy.calendar}
        popover="manual"
        data-density="medium"
      >
        <DateCalendar
          variant="docked"
          value={value}
          onValueChange={selectDate}
          initialDate={value ?? undefined}
          min={min}
          max={max}
          isDateDisabled={isDateDisabled}
        />
      </div>
    </div>
  );
}
