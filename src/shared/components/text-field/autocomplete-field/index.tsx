import {
  defaultRangeExtractor,
  observeElementRect,
  useVirtualizer,
  type VirtualItem,
} from "@tanstack/react-virtual";
import { radEventListeners } from "rad-event-listeners";
import { useEffect, useId, useMemo, useRef, useState } from "react";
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
import { useNativeFormReset } from "#/shared/hooks/use-native-form-reset";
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
  | "name"
  | "form"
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
      value: NoInfer<TValue> | "";
      onValueChange: (value: NoInfer<TValue> | "") => void;
      formatSelection?: never;
    }
  | {
      multiple: true;
      value: ReadonlyArray<NoInfer<TValue>>;
      onValueChange: (values: ReadonlyArray<NoInfer<TValue>>) => void;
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
type LayoutDelegate = NonNullable<Parameters<typeof useComboBox>[0]["layoutDelegate"]>;

/** Rows of the virtualized suggestion list: group headings and the options that follow them. */
type SuggestionRow =
  | { kind: "heading"; key: string; group: string | undefined; divider: boolean }
  | {
      kind: "option";
      key: string;
      option: AutocompleteFieldOption;
      groupStart: boolean;
      groupEnd: boolean;
    };

// Estimates only place unmeasured rows; rendered rows are measured.
const estimatedOptionSize = 48;
const estimatedHeadingSize = 36;
const estimatedDividerSize = 17;
const listPadding = 2;
// A closed popup has no size, so render the rows it shows when opened at its tallest.
const closedListHeight = 8 * 56 + 2 * listPadding;

function estimateRowSize(row: SuggestionRow | undefined) {
  if (row?.kind !== "heading") return estimatedOptionSize;
  return (
    (row.group === undefined ? 0 : estimatedHeadingSize) + (row.divider ? estimatedDividerSize : 0)
  );
}

function rowGroup(row: SuggestionRow | undefined) {
  return row?.kind === "heading" ? row.group : row?.option.group;
}

/**
 * Splits rendered rows into consecutive runs from the same group, so options keep their group.
 * Each run's key stays stable while its rows scroll, so the group's options are not remounted.
 */
function groupRuns(items: Array<VirtualItem>, rows: Array<SuggestionRow>) {
  const runs: Array<{ key: string; group: string | undefined; items: Array<VirtualItem> }> = [];
  const occurrences = new Map<string | undefined, number>();
  for (const item of items) {
    const group = rowGroup(rows[item.index]);
    const previous = runs.at(-1);
    if (previous && previous.group === group) {
      previous.items.push(item);
      continue;
    }
    const occurrence = occurrences.get(group) ?? 0;
    occurrences.set(group, occurrence + 1);
    runs.push({ key: `group:${group}:${occurrence}`, group, items: [item] });
  }
  return runs;
}

interface AutocompleteFieldOptionItemProps {
  option: AutocompleteFieldOption;
  state: AutocompleteState;
  groupStart: boolean;
  groupEnd: boolean;
}

function AutocompleteFieldOptionItem({
  option,
  state,
  groupStart,
  groupEnd,
}: AutocompleteFieldOptionItemProps) {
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
      data-group-start={groupStart || undefined}
      data-group-end={groupEnd || undefined}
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
    dir,
    disabled,
    emptyText = copy.empty,
    error,
    formatSelection: _formatSelection,
    id: idProp,
    label,
    multiple = false,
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
  const mergedRef = useMemo(() => mergeRefs(inputRef, ref), [inputRef, ref]);
  const blocked = disabled || ariaDisabled === true || ariaDisabled === "true";
  const [query, setQuery] = useState<string | null>(null);
  const [validationMessage, setValidationMessage] = useState<string | null>(null);
  const { isFocusVisible } = useFocusVisible();
  const values = useMemo(() => {
    if (props.multiple) return [...props.value];
    return props.value ? [props.value] : [];
  }, [props.value, props.multiple]);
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
  const visibleGroups = new Map<string | undefined, Array<AutocompleteFieldOption>>();
  for (const item of state.collection) {
    if (!item.value) continue;
    const group = item.value.group;
    const items = visibleGroups.get(group) ?? [];
    items.push(item.value);
    visibleGroups.set(group, items);
  }
  const rows: Array<SuggestionRow> = [];
  const rowIndexes = new Map<string, number>();
  for (const [groupIndex, [group, items]] of [...visibleGroups].entries()) {
    if (group !== undefined || groupIndex > 0) {
      rows.push({ kind: "heading", key: `group:${group ?? ""}`, group, divider: groupIndex > 0 });
    }
    for (const [index, option] of items.entries()) {
      rowIndexes.set(option.value, rows.length);
      rows.push({
        kind: "option",
        key: option.value,
        option,
        groupStart: index === 0,
        groupEnd: index === items.length - 1,
      });
    }
  }
  const focusedKey = state.selectionManager.focusedKey;
  const focusedRow = focusedKey === null ? undefined : rowIndexes.get(String(focusedKey));
  // Large option lists render only the rows near the visible part of the popup.
  // oxlint-disable-next-line react/incompatible-library -- Keep the mutable virtualizer inside this non-memoized component.
  const virtualizer = useVirtualizer<HTMLDivElement, HTMLDivElement>({
    count: rows.length,
    getScrollElement: () => popupRef.current,
    getItemKey: (index) => rows[index]?.key ?? index,
    estimateSize: (index) => estimateRowSize(rows[index]),
    paddingStart: listPadding,
    paddingEnd: listPadding,
    overscan: 6,
    // Hidden rows measure as zero, which would make every row look visible and render them all.
    measureElement: (element) =>
      element.getBoundingClientRect().height ||
      estimateRowSize(rows[Number((element as HTMLElement).dataset.index)]),
    observeElementRect: (instance, onChange) =>
      observeElementRect(instance, (rect) =>
        onChange(rect.height ? rect : { ...rect, height: closedListHeight }),
      ),
    rangeExtractor: (range) => {
      const indexes = defaultRangeExtractor(range);
      if (focusedRow === undefined || indexes.includes(focusedRow)) return indexes;
      // `aria-activedescendant` must always reference a rendered option.
      return [...indexes, focusedRow].toSorted((a, b) => a - b);
    },
  });
  // Page Up and Page Down measure rows from the virtualizer, as most rows are not rendered.
  const layoutDelegate: LayoutDelegate = {
    getItemRect: (key) => {
      const index = rowIndexes.get(String(key));
      const row = index === undefined ? undefined : virtualizer.measurementsCache[index];
      return row ? { x: 0, y: row.start, width: 0, height: row.size } : null;
    },
    getVisibleRect: () => ({
      x: 0,
      y: virtualizer.scrollOffset ?? 0,
      width: 0,
      height: virtualizer.scrollRect?.height ?? 0,
    }),
    getContentSize: () => ({ width: 0, height: virtualizer.getTotalSize() }),
  };
  const { inputProps, buttonProps, listBoxProps } = useComboBox(
    {
      id,
      "aria-label": label,
      "aria-describedby": describedBy,
      inputRef,
      buttonRef,
      listBoxRef: popupRef,
      popoverRef: rootRef,
      layoutDelegate,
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
      isVirtualized: true,
      layoutDelegate,
    },
    state,
    popupRef,
  );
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
    if (props.allowUnknown) {
      if (props.multiple) props.onValueChange(next);
      else props.onValueChange(next[0] ?? "");
      return;
    }
    if (props.multiple) props.onValueChange(selectedValues);
    else props.onValueChange(selectedValues[0] ?? "");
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

  // React Aria resets to its mount-time value; the parent owns the value instead.
  const resetting = useNativeFormReset(nativeRef, () => {
    const native = nativeRef.current;
    if (!native) return;
    const popup = popupRef.current;
    if (popup && isPopoverOpen(popup)) popup.hidePopover();
    // Native reset changes DOM selection even when the controlled values stay the same.
    if (multiple) {
      for (const option of native.options) option.selected = values.includes(option.value);
    } else {
      native.value = values[0] ?? "";
    }
    closeMenu();
    setValidationMessage(null);
  });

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
        <div
          {...autocompleteFieldBem({ element: "rows" })}
          role="presentation"
          style={{ blockSize: virtualizer.getTotalSize() }}
        >
          {groupRuns(virtualizer.getVirtualItems(), rows).map(({ key, group, items }) => {
            const rendered = items.map((item) => {
              const row = rows[item.index];
              if (!row) return null;
              return (
                <div
                  key={item.key}
                  {...autocompleteFieldBem({ element: "row" })}
                  ref={virtualizer.measureElement}
                  role="presentation"
                  data-index={item.index}
                  style={{ insetBlockStart: item.start }}
                >
                  {row.kind === "heading" ? (
                    <>
                      {row.divider && (
                        <hr {...autocompleteFieldBem({ element: "divider" })} aria-hidden="true" />
                      )}
                      {row.group !== undefined && (
                        <div
                          {...autocompleteFieldBem({ element: "group-label" })}
                          aria-hidden="true"
                        >
                          {row.group}
                        </div>
                      )}
                    </>
                  ) : (
                    <AutocompleteFieldOptionItem
                      option={row.option}
                      state={state}
                      groupStart={row.groupStart}
                      groupEnd={row.groupEnd}
                    />
                  )}
                </div>
              );
            });
            return group === undefined ? (
              rendered
            ) : (
              // Rows stay positioned by the list; the group only labels the options it contains.
              <div
                key={key}
                {...autocompleteFieldBem({ element: "group" })}
                // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- A fieldset's legend and box would break the virtual layout.
                role="group"
                aria-label={group}
              >
                {rendered}
              </div>
            );
          })}
        </div>
        {!state.collection.size && (
          <output {...autocompleteFieldBem({ element: "empty" })}>{emptyText}</output>
        )}
      </div>
      <select
        ref={nativeRef}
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
        {/* Validation only needs the selected values; mirroring every option would be costly. */}
        {selectedOptions.map(({ value: selected, label: selectedLabel }) => (
          <option key={selected} value={selected}>
            {selectedLabel}
          </option>
        ))}
      </select>
    </div>
  );
}
