import { radEventListeners } from "rad-event-listeners";
import { Fragment, useEffect, useEffectEvent, useId, useMemo, useRef, useState } from "react";
import type { KeyboardEventHandler, ReactNode } from "react";
import { mergeProps } from "react-aria/mergeProps";
import { useButton } from "react-aria/useButton";
import { useComboBox } from "react-aria/useComboBox";
import { setInteractionModality, useFocusVisible } from "react-aria/useFocusVisible";
import { useListBox, useOption } from "react-aria/useListBox";
import { useOverlay } from "react-aria/useOverlay";
import BEMHelper from "react-bem-helper";
import { Item } from "react-stately/Item";
import { useComboBoxState } from "react-stately/useComboBoxState";
import type { ComboBoxState } from "react-stately/useComboBoxState";

import { IconButton } from "#/shared/components/buttons/icon-button";
import type { MenuColor } from "#/shared/components/menu";
import { useRipple } from "#/shared/components/ripple";
import { MdSymbol } from "#/shared/components/symbol";
import { TextField } from "#/shared/components/text-field/text-field";
import type { SingleLineTextFieldProps } from "#/shared/components/text-field/text-field";
import { WillEmphasize } from "#/shared/components/will-emphasize";
import { useHapticFeedback } from "#/shared/lib/feedback/haptics";
import { useSoundEffect } from "#/shared/lib/feedback/sounds";
import { mergeRefs } from "#/shared/lib/merge-refs";
import { isPopoverOpen, positionPopover } from "#/shared/lib/popover";
import { normalizeSearchText } from "#/shared/lib/search-text";

import * as copy from "./copy";

const autocompleteFieldBem = BEMHelper("autocomplete-field");

export interface AutocompleteFieldOption<TValue extends string = string> {
  value: TValue;
  label: string;
  group?: string;
  disabled?: boolean;
  icon?: ReactNode;
}

export type AutocompleteFieldSelectedOption<TValue extends string = string> = Pick<
  AutocompleteFieldOption<TValue>,
  "value" | "label"
>;

interface AutocompleteFieldAppearance<TValue extends string> extends Omit<
  SingleLineTextFieldProps,
  | "value"
  | "color"
  | "defaultValue"
  | "onChange"
  | "onInvalid"
  | "autoComplete"
  | "pattern"
  | "minLength"
  | "min"
  | "max"
  | "step"
  | "type"
  | "multiline"
  | "readOnly"
  | "trailingIcon"
  | "role"
  | "aria-controls"
  | "aria-expanded"
  | "aria-activedescendant"
  | "aria-autocomplete"
  | "aria-haspopup"
  | "aria-required"
> {
  options: ReadonlyArray<AutocompleteFieldOption<TValue>>;
  emptyText?: string;
  color?: MenuColor;
}

type AutocompleteFieldSelection<TValue extends string> =
  | {
      multiple?: false;
      value?: NoInfer<TValue> | "";
      defaultValue?: NoInfer<TValue> | "";
      onValueChange?: (value: NoInfer<TValue> | "") => void;
      formatSelection?: never;
    }
  | {
      multiple: true;
      value?: ReadonlyArray<NoInfer<TValue>>;
      defaultValue?: ReadonlyArray<NoInfer<TValue>>;
      onValueChange?: (values: ReadonlyArray<NoInfer<TValue>>) => void;
      formatSelection?: (
        selected: ReadonlyArray<AutocompleteFieldSelectedOption<NoInfer<TValue>>>,
      ) => string;
    };

export type AutocompleteFieldProps<TValue extends string = string> =
  AutocompleteFieldAppearance<TValue> &
    (
      | ({ allowUnknown?: false } & AutocompleteFieldSelection<TValue>)
      | ({ allowUnknown: true } & AutocompleteFieldSelection<string>)
    );

type AutocompleteState = ComboBoxState<AutocompleteFieldOption, "single" | "multiple">;

interface AutocompleteFieldOptionItemProps {
  option: AutocompleteFieldOption;
  state: AutocompleteState;
}

function AutocompleteFieldOptionItem({ option, state }: AutocompleteFieldOptionItemProps) {
  const ref = useRef<HTMLButtonElement>(null);
  const { optionProps, labelProps, isSelected, isDisabled, isFocused } = useOption(
    { key: option.value },
    state,
    ref,
  );
  const { handlers, ripple } = useRipple<HTMLButtonElement>({
    disabled: isDisabled,
    releaseOnBlur: true,
  });
  const interactionProps = mergeProps(optionProps, handlers);
  return (
    <button
      {...interactionProps}
      {...autocompleteFieldBem({ element: "option", extra: "menu-item" })}
      ref={ref}
      type="button"
      disabled={isDisabled}
      data-active={isFocused || undefined}
    >
      {ripple}
      <span
        {...autocompleteFieldBem({
          element: "icon",
          modifiers: { checkmark: !option.icon },
          extra: "menu-item__icon",
        })}
        aria-hidden="true"
      >
        {option.icon && !isSelected ? option.icon : <MdSymbol>check</MdSymbol>}
      </span>
      <WillEmphasize {...labelProps} className="menu-item__label">
        {option.label}
      </WillEmphasize>
    </button>
  );
}

export function AutocompleteField<const TValue extends string = string>(
  props: AutocompleteFieldProps<TValue>,
) {
  const {
    "aria-describedby": describedBy,
    "aria-disabled": ariaDisabled,
    allowUnknown = false,
    className,
    color = "standard",
    defaultValue: _defaultValue,
    dir,
    disabled,
    emptyText = copy.empty,
    error,
    formatSelection: _formatSelection,
    form,
    id: idProp,
    label,
    multiple = false,
    name,
    onBlur,
    onClick,
    onFocus,
    onKeyDown,
    onValueChange: _onValueChange,
    options,
    placeholder = multiple ? copy.multiplePlaceholder : copy.singlePlaceholder,
    ref,
    required,
    style,
    value: _value,
    ...fieldProps
  } = props;
  const generatedId = useId();
  const playSoundEffect = useSoundEffect();
  const triggerHaptic = useHapticFeedback();
  const id = idProp ?? generatedId;
  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const popupRef = useRef<HTMLDivElement>(null);
  const nativeRef = useRef<HTMLSelectElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const resetting = useRef(false);
  const mergedRef = useMemo(() => mergeRefs(inputRef, ref), [inputRef, ref]);
  const controlled = props.value !== undefined;
  const blocked = disabled || ariaDisabled === true || ariaDisabled === "true";
  const defaults = useMemo(
    () =>
      props.multiple
        ? [...(props.defaultValue ?? [])]
        : props.defaultValue
          ? [props.defaultValue]
          : [],
    [props.multiple, props.defaultValue],
  );
  const [uncontrolledValues, setUncontrolledValues] = useState(defaults);
  const [query, setQuery] = useState<string | null>(null);
  const [validationMessage, setValidationMessage] = useState<string | null>(null);
  const { isFocusVisible } = useFocusVisible();
  const values = useMemo(() => {
    if (props.value === undefined) return uncontrolledValues;
    if (props.multiple) return [...props.value];
    return props.value ? [props.value] : [];
  }, [props.value, props.multiple, uncontrolledValues]);
  const optionMap = new Map<string, AutocompleteFieldOption<TValue>>();
  for (const option of options) {
    if (!option.value || !option.label.trim() || optionMap.has(option.value)) {
      throw new Error(
        "AutocompleteField options require unique, non-empty values and meaningful labels.",
      );
    }
    optionMap.set(option.value, option);
  }
  if (new Set(values).size !== values.length || values.includes("")) {
    throw new Error("AutocompleteField values must be unique and non-empty.");
  }
  const labels: Array<string> = [];
  const selectedOptions: Array<AutocompleteFieldSelectedOption> = [];
  const knownSelected: Array<AutocompleteFieldSelectedOption<TValue>> = [];
  for (const key of values) {
    const option = optionMap.get(key);
    if (!option && !allowUnknown) {
      throw new Error("AutocompleteField values must be unique and match an option.");
    }
    const optionLabel = option ? option.label : key;
    labels.push(optionLabel);
    selectedOptions.push({ value: key, label: optionLabel });
    if (option) knownSelected.push({ value: option.value, label: optionLabel });
  }
  const feedback =
    error || (!blocked && required && !values.length ? validationMessage : undefined);
  let selectedLabels = labels.join(", ");
  if (props.multiple && props.formatSelection) {
    selectedLabels = props.allowUnknown
      ? props.formatSelection(selectedOptions)
      : props.formatSelection(knownSelected);
  }
  const unknownValues = values.filter((value) => !optionMap.has(value));
  const disabledKeys = options.filter((option) => option.disabled).map((option) => option.value);
  const optionGroups = new Map<string | undefined, Array<AutocompleteFieldOption<TValue>>>();
  for (const option of options) {
    const group = optionGroups.get(option.group) ?? [];
    group.push(option);
    optionGroups.set(option.group, group);
  }
  const orderedOptions = [...optionGroups.values()].flat();
  const firstEnabledOption = orderedOptions.find((option) => !option.disabled);
  const state = useComboBoxState<AutocompleteFieldOption, "single" | "multiple">({
    defaultItems: orderedOptions,
    // this is a function, not a component
    // oxlint-disable-next-line react/no-unstable-nested-components
    children: (option) => (
      <Item key={option.value} textValue={option.label}>
        {option.label}
      </Item>
    ),
    disabledKeys,
    selectionMode: multiple ? "multiple" : "single",
    value: multiple ? values : (values[0] ?? null),
    inputValue: query ?? selectedLabels,
    menuTrigger: "manual",
    onChange: (selection) => {
      if (resetting.current) return;
      const next = selection === null ? [] : Array.isArray(selection) ? selection : [selection];
      const nextValues = next.map((key) => {
        if (typeof key !== "string") throw new TypeError("Autocomplete values must be strings.");
        return key;
      });
      if (nextValues.length === values.length && nextValues.every((key, i) => key === values[i]))
        return;
      changeSelection(nextValues);
      setQuery(null);
      triggerHaptic("selection");
      playSoundEffect(nextValues.length < values.length ? "toggleOff" : "toggleOn");
      if (!multiple) state.close();
    },
    onOpenChange: (open, trigger) => {
      if (!open) setQuery(null);
      else if (trigger === "manual") {
        state.selectionManager.setFocusedKey(firstEnabledOption?.value ?? null);
      }
    },
    defaultFilter: (text, input) =>
      query === null || normalizeSearchText(text).includes(normalizeSearchText(input.trim())),
    allowsEmptyCollection: true,
    isDisabled: disabled,
    isReadOnly: blocked,
  });
  const { inputProps, buttonProps, listBoxProps } = useComboBox(
    {
      id,
      "aria-label": label,
      "aria-describedby": describedBy,
      inputRef,
      buttonRef,
      listBoxRef: popupRef,
      popoverRef: rootRef,
      isDisabled: disabled,
      isReadOnly: blocked,
      shouldFocusWrap: false,
      onFocus,
      onBlur: (event) => {
        onBlur?.(event);
        finalizeQuery();
      },
    },
    state,
  );
  const { buttonProps: triggerProps } = useButton(buttonProps, buttonRef);
  const { listBoxProps: popupProps } = useListBox(
    {
      ...listBoxProps,
      "aria-label": label,
      "aria-labelledby": undefined,
      // The popover stays mounted for exit motion; opening sets MD3's initial virtual focus.
      autoFocus: false,
    },
    state,
    popupRef,
  );
  const visibleGroups = new Map<string | undefined, Array<AutocompleteFieldOption>>();
  for (const item of state.collection) {
    if (!item.value) continue;
    const group = item.value.group;
    const items = visibleGroups.get(group) ?? [];
    items.push(item.value);
    visibleGroups.set(group, items);
  }
  const { overlayProps } = useOverlay(
    {
      isOpen: state.isOpen,
      isDismissable: true,
      isKeyboardDismissDisabled: true,
      onClose: finalizeQuery,
    },
    rootRef,
  );

  function canInteract() {
    return !blocked && !inputRef.current?.matches(":disabled, [aria-disabled='true']");
  }

  function openMenu() {
    if (!canInteract()) return;
    state.open(null, "manual");
  }

  function closeMenu() {
    state.close();
    setQuery(null);
  }

  function changeSelection(next: Array<string>) {
    const selectedValues: Array<TValue> = [];
    for (const key of next) {
      const option = optionMap.get(key);
      if (!option && !allowUnknown) {
        throw new Error("AutocompleteField values must be unique and match an option.");
      }
      if (option) selectedValues.push(option.value);
    }
    if (props.value === undefined) setUncontrolledValues(next);
    if (props.allowUnknown) {
      if (props.multiple) props.onValueChange?.(next);
      else props.onValueChange?.(next[0] ?? "");
      return;
    }
    if (props.multiple) props.onValueChange?.(selectedValues);
    else props.onValueChange?.(selectedValues[0] ?? "");
  }

  function finalizeQuery() {
    if (query !== null && canInteract()) {
      const normalizedQuery = normalizeSearchText(query.trim());
      const matches = options.filter(
        (option) =>
          !option.disabled && normalizeSearchText(option.label.trim()) === normalizedQuery,
      );
      const match = matches.length === 1 ? matches[0] : undefined;
      const knownLabel = options.some(
        (option) => normalizeSearchText(option.label.trim()) === normalizedQuery,
      );
      const freeform =
        allowUnknown && !knownLabel && !optionMap.get(query)?.disabled ? query : undefined;
      const value = match?.value ?? freeform;
      if (!normalizedQuery && !multiple && values.length) {
        changeSelection([]);
      } else if (value && !values.includes(value)) {
        const next = multiple ? [...values, value] : [value];
        changeSelection(next);
      }
    }
    closeMenu();
  }

  const handleKeyDown: KeyboardEventHandler<HTMLInputElement> = (event) => {
    onKeyDown?.(event);
    if (
      event.defaultPrevented ||
      event.nativeEvent.isComposing ||
      event.ctrlKey ||
      event.metaKey ||
      !canInteract()
    )
      return;
    if (
      props.multiple &&
      props.formatSelection &&
      query === null &&
      selectedLabels &&
      (event.key === "Backspace" || event.key === "Delete")
    ) {
      event.currentTarget.select();
    }
    if (["ArrowDown", "ArrowUp", "PageDown", "PageUp", "Enter"].includes(event.key)) {
      // Text-input arrows do not enable React Aria's focus ring automatically.
      setInteractionModality("keyboard");
    }
    if (event.key === "Escape" && (state.isOpen || query !== null)) {
      event.preventDefault();
      event.stopPropagation();
      closeMenu();
      return;
    }
    if (event.key === "Tab") {
      finalizeQuery();
      return;
    }
    if (
      event.key === "Enter" &&
      allowUnknown &&
      query !== null &&
      !state.selectionManager.focusedKey
    ) {
      event.preventDefault();
      finalizeQuery();
      return;
    }
    if (event.key === "Enter" && !state.isOpen) {
      event.preventDefault();
      state.open("first", "manual");
      return;
    }
    inputProps.onKeyDown?.(event);
  };

  useEffect(() => {
    const popup = popupRef.current;
    if (!popup) return;
    popup.inert = !state.isOpen;
    if (state.isOpen && !isPopoverOpen(popup)) popup.showPopover();
    else if (!state.isOpen && isPopoverOpen(popup)) popup.hidePopover();
    const field = rootRef.current?.querySelector<HTMLElement>(".text-field");
    if (field) positionPopover(popup, field, "start", { constrainToAnchorSide: true });
  }, [state.isOpen, popupRef, rootRef]);

  useEffect(() => {
    const popup = popupRef.current;
    const field = rootRef.current?.querySelector<HTMLElement>(".text-field");
    if (!popup || !field) return undefined;
    const anchorName = `--autocomplete-field-${generatedId.replace(/[^a-zA-Z0-9_-]/g, "-")}`;
    field.style.anchorName = anchorName;
    popup.style.positionAnchor = anchorName;
    const position = () => positionPopover(popup, field, "start", { constrainToAnchorSide: true });
    const observer = new ResizeObserver(position);
    observer.observe(field);
    observer.observe(popup);
    popup.inert = !isPopoverOpen(popup);
    const listeners = new AbortController();
    const { signal } = listeners;
    radEventListeners(popup, { toggle: position }, { signal });
    radEventListeners(
      document,
      {
        scroll: [position, true],
      },
      { signal },
    );
    radEventListeners(window, { resize: position }, { signal });
    return () => {
      observer.disconnect();
      field.style.removeProperty("anchor-name");
      listeners.abort();
    };
  }, [generatedId, popupRef, rootRef]);

  if (blocked && state.isOpen) closeMenu();

  useEffect(() => {
    const input = inputRef.current;
    if (query === null && input === document.activeElement) {
      input?.setSelectionRange(0, selectedLabels.length);
    }
  }, [selectedLabels, query]);

  const restoreAfterReset = useEffectEvent((event: Event) => {
    const native = nativeRef.current;
    if (event.defaultPrevented || !native || event.target !== native.form) return;
    const popup = popupRef.current;
    if (popup && isPopoverOpen(popup)) popup.hidePopover();
    // Native reset changes DOM selection even when controlled React values stay the same.
    const restored = controlled ? values : defaults;
    if (multiple) {
      for (const option of native.options) option.selected = restored.includes(option.value);
    } else {
      native.value = restored[0] ?? "";
    }
    if (!controlled) setUncontrolledValues(defaults);
    closeMenu();
    setValidationMessage(null);
  });

  useEffect(() => {
    const eventRoot = nativeRef.current?.getRootNode();
    if (!eventRoot) return undefined;
    const pending = new Set<number>();
    const reset = (event: Event) => {
      if (event.target !== nativeRef.current?.form) return;
      // React Aria also observes reset; the native bridge owns cancelable resets here.
      resetting.current = true;
      // Microtasks can run between listeners, before cancellation and native reset finish.
      const timer = window.setTimeout(() => {
        pending.delete(timer);
        restoreAfterReset(event);
        resetting.current = false;
      }, 0);
      pending.add(timer);
    };
    eventRoot.addEventListener("reset", reset, true);
    return () => {
      eventRoot.removeEventListener("reset", reset, true);
      for (const timer of pending) window.clearTimeout(timer);
    };
  }, [nativeRef]);

  return (
    <div
      {...overlayProps}
      {...autocompleteFieldBem({ extra: className ?? "" })}
      ref={rootRef}
      dir={dir}
      style={style}
    >
      <TextField
        {...fieldProps}
        {...inputProps}
        type="text"
        id={id}
        label={label}
        ref={mergedRef}
        disabled={disabled}
        aria-disabled={ariaDisabled}
        aria-required={required}
        aria-describedby={describedBy}
        autoComplete="off"
        autoCorrect="off"
        autoCapitalize="none"
        spellCheck={false}
        placeholder={placeholder}
        error={feedback || undefined}
        value={query ?? selectedLabels}
        onChange={(event) => {
          if (!canInteract()) return;
          setQuery(event.currentTarget.value);
          state.open(null, "input");
        }}
        onFocus={(event) => {
          inputProps.onFocus?.(event);
          if (!event.defaultPrevented && query === null) event.currentTarget.select();
        }}
        onBeforeInput={(event) => {
          fieldProps.onBeforeInput?.(event);
          if (
            !event.defaultPrevented &&
            props.multiple &&
            props.formatSelection &&
            query === null &&
            selectedLabels
          ) {
            // A summary is not a search query, even if a click moved the caret into it.
            event.currentTarget.select();
          }
        }}
        onClick={(event) => {
          onClick?.(event);
          if (event.defaultPrevented) return;
          if (!state.isOpen) openMenu();
          if (query === null) event.currentTarget.select();
        }}
        onKeyDown={handleKeyDown}
        trailingIcon={
          <IconButton
            {...triggerProps}
            {...autocompleteFieldBem({ element: "expand" })}
            color="standard"
            tooltip={copy.toggleOptions(label)}
            ref={buttonRef}
            disabled={blocked}
            icon={<MdSymbol>arrow_drop_down</MdSymbol>}
          />
        }
      />
      <div
        {...popupProps}
        {...autocompleteFieldBem({
          element: "popup",
          extra: `menu-sheet menu menu--color-${color}`,
        })}
        ref={popupRef}
        // The displayed field and its arrow remain part of the non-modal picker.
        popover="manual"
        tabIndex={-1}
        aria-hidden={!state.isOpen}
        data-keyboard-navigation={state.isOpen ? isFocusVisible : undefined}
      >
        {Array.from(visibleGroups, ([group, items], index) => (
          <Fragment key={group === undefined ? "ungrouped" : `group:${group}`}>
            {index > 0 && (
              <hr {...autocompleteFieldBem({ element: "divider" })} aria-hidden="true" />
            )}
            {group === undefined ? (
              items.map((option) => (
                <AutocompleteFieldOptionItem key={option.value} option={option} state={state} />
              ))
            ) : (
              <fieldset {...autocompleteFieldBem({ element: "group" })}>
                <legend {...autocompleteFieldBem({ element: "group-label" })}>{group}</legend>
                {items.map((option) => (
                  <AutocompleteFieldOptionItem key={option.value} option={option} state={state} />
                ))}
              </fieldset>
            )}
          </Fragment>
        ))}
        {!state.collection.size && (
          <output {...autocompleteFieldBem({ element: "empty" })}>{emptyText}</output>
        )}
      </div>
      <select
        ref={nativeRef}
        name={name}
        form={form}
        multiple={multiple}
        value={multiple ? values : (values[0] ?? "")}
        required={required}
        disabled={blocked}
        aria-hidden="true"
        aria-label={label}
        inert
        hidden
        onChange={(event) => {
          if (!canInteract()) return;
          const selected = [...event.currentTarget.selectedOptions];
          const next = selected.map((option) => option.value).filter(Boolean);
          changeSelection(next);
        }}
        onInvalid={(event) => {
          event.preventDefault();
          setValidationMessage(event.currentTarget.validationMessage);
          const owner = event.currentTarget.form;
          const first =
            owner &&
            [...owner.elements].find(
              (control) =>
                "willValidate" in control &&
                control.willValidate === true &&
                control.matches(":invalid"),
            );
          if (!owner || first === event.currentTarget) {
            window.setTimeout(() => {
              const native = nativeRef.current;
              if (!native?.willValidate || native.validity.valid) return;
              inputRef.current?.focus();
              openMenu();
            }, 0);
          }
        }}
      >
        {!multiple && <option value="">{placeholder || label}</option>}
        {options.map((option) => (
          <option key={option.value} value={option.value} disabled={option.disabled}>
            {option.label}
          </option>
        ))}
        {unknownValues.map((value) => (
          <option key={value} value={value}>
            {value}
          </option>
        ))}
      </select>
    </div>
  );
}
