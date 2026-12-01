import { radEventListeners } from "rad-event-listeners";
import { useEffect, useEffectEvent, useId, useMemo, useRef } from "react";
import type { ComponentPropsWithRef, KeyboardEvent, KeyboardEventHandler, ReactNode } from "react";
import BEMHelper from "react-bem-helper";

import { IconButton } from "#/shared/components/buttons/icon-button";
import type { MenuColor } from "#/shared/components/menu";
import { useRipple } from "#/shared/components/ripple";
import { MdSymbol } from "#/shared/components/symbol";
import { TextField } from "#/shared/components/text-field/text-field";
import type { SingleLineTextFieldProps } from "#/shared/components/text-field/text-field";
import { useLocalSlice } from "#/shared/hooks/use-local-slice";
import { useHapticFeedback } from "#/shared/lib/feedback/haptics";
import { useSoundEffect } from "#/shared/lib/feedback/sounds";
import { mergeRefs } from "#/shared/lib/merge-refs";
import { isPopoverOpen, positionPopover } from "#/shared/lib/popover";

import * as copy from "./copy";

const autocompleteFieldBem = BEMHelper("autocomplete-field");

export interface AutocompleteFieldOption<TValue extends string = string> {
  value: TValue;
  label: string;
  disabled?: boolean;
  icon?: ReactNode;
}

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
    }
  | {
      multiple: true;
      value?: ReadonlyArray<NoInfer<TValue>>;
      defaultValue?: ReadonlyArray<NoInfer<TValue>>;
      onValueChange?: (values: ReadonlyArray<NoInfer<TValue>>) => void;
    };

export type AutocompleteFieldProps<TValue extends string = string> =
  AutocompleteFieldAppearance<TValue> &
    (
      | ({ allowUnknown?: false } & AutocompleteFieldSelection<TValue>)
      | ({ allowUnknown: true } & AutocompleteFieldSelection<string>)
    );

interface AutocompleteFieldOptionItemProps extends Omit<
  ComponentPropsWithRef<"button">,
  "children" | "role" | "tabIndex" | "type"
> {
  label: string;
  icon?: ReactNode;
  selected: boolean;
}

function AutocompleteFieldOptionItem({
  label,
  icon,
  selected,
  disabled,
  onBlur,
  onKeyDown,
  onKeyUp,
  onPointerDown,
  onPointerLeave,
  ...props
}: AutocompleteFieldOptionItemProps) {
  const { handlers, ripple } = useRipple<HTMLButtonElement>({
    disabled,
    releaseOnBlur: true,
    onBlur,
    onKeyDown,
    onKeyUp,
    onPointerDown,
    onPointerLeave,
  });
  return (
    <button
      {...props}
      {...handlers}
      {...autocompleteFieldBem({ element: "option", extra: "menu-item" })}
      type="button"
      // Native option cannot supply pointer/disabled behavior outside a select.
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
      role="option"
      tabIndex={-1}
      disabled={disabled}
      aria-selected={selected}
    >
      {ripple}
      <span
        {...autocompleteFieldBem({
          element: "icon",
          modifiers: { checkmark: !icon },
          extra: "menu-item__icon",
        })}
        aria-hidden="true"
      >
        {icon && !selected ? icon : <MdSymbol>check</MdSymbol>}
      </span>
      <span className="menu-item__label">{label}</span>
    </button>
  );
}

interface AutocompleteFieldState {
  open: boolean;
  keyboardNavigation: boolean;
  activeValue: string | null;
  values: Array<string>;
  touched: boolean;
  validationMessage: string | null;
  query: string | null;
}

function optionText(text: string) {
  return text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLocaleLowerCase();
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
  const popupId = `${id}-options`;
  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const popupRef = useRef<HTMLDivElement>(null);
  const nativeRef = useRef<HTMLSelectElement>(null);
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
  const initialState: AutocompleteFieldState = {
    open: false,
    keyboardNavigation: false,
    activeValue: null,
    values: defaults,
    touched: false,
    validationMessage: null,
    query: null,
  };
  const [state, actions] = useLocalSlice({
    initialState,
    reducers: {
      focusVisibilityChanged(draft, action: useLocalSlice.PayloadAction<boolean>) {
        draft.keyboardNavigation = action.payload;
      },
      opened(draft, action: useLocalSlice.PayloadAction<string | null>) {
        draft.open = true;
        draft.activeValue = action.payload;
      },
      hidden(draft) {
        draft.open = false;
        draft.keyboardNavigation = false;
        draft.activeValue = null;
      },
      closed(draft) {
        draft.open = false;
        draft.keyboardNavigation = false;
        draft.activeValue = null;
        draft.query = null;
      },
      filtered(draft, action: useLocalSlice.PayloadAction<string>) {
        draft.open = true;
        draft.query = action.payload;
        draft.activeValue = null;
        draft.keyboardNavigation = false;
      },
      queryCleared(draft) {
        draft.query = null;
      },
      activated(draft, action: useLocalSlice.PayloadAction<string>) {
        draft.activeValue = action.payload;
      },
      changed(draft, action: useLocalSlice.PayloadAction<Array<string>>) {
        draft.values = action.payload;
        draft.touched = true;
      },
      touched(draft) {
        draft.touched = true;
      },
      invalid(draft, action: useLocalSlice.PayloadAction<string>) {
        draft.validationMessage = action.payload;
        draft.touched = true;
      },
      reset(draft, action: useLocalSlice.PayloadAction<Array<string>>) {
        draft.values = action.payload;
        draft.open = false;
        draft.keyboardNavigation = false;
        draft.query = null;
        draft.activeValue = null;
        draft.touched = false;
        draft.validationMessage = null;
      },
    },
  });
  const values = useMemo(() => {
    if (props.value === undefined) return state.values;
    if (props.multiple) return [...props.value];
    return props.value ? [props.value] : [];
  }, [props.value, props.multiple, state.values]);
  const optionMap = new Map<string, AutocompleteFieldOption<TValue>>();
  const optionIds = new Map<string, string>();
  for (const [index, option] of options.entries()) {
    if (!option.value || !option.label.trim() || optionMap.has(option.value)) {
      throw new Error(
        "AutocompleteField options require unique, non-empty values and meaningful labels.",
      );
    }
    optionMap.set(option.value, option);
    optionIds.set(option.value, `${id}-option-${index}`);
  }
  if (new Set(values).size !== values.length || values.includes("")) {
    throw new Error("AutocompleteField values must be unique and non-empty.");
  }
  const labels: Array<string> = [];
  for (const key of values) {
    const option = optionMap.get(key);
    if (!option && !allowUnknown) {
      throw new Error("AutocompleteField values must be unique and match an option.");
    }
    labels.push(option ? option.label : key);
  }
  const query = optionText(state.query?.trim() ?? "");
  const filteredOptions = options.filter((option) => optionText(option.label).includes(query));
  const enabled = filteredOptions.filter((option) => !option.disabled);
  const active =
    enabled.find((option) => option.value === state.activeValue) ??
    (!allowUnknown || state.query === null ? enabled[0] : undefined);
  const activeId = state.open && active ? optionIds.get(active.value) : undefined;
  const feedback =
    error || (!blocked && required && !values.length ? state.validationMessage : undefined);
  const selectedLabels = labels.join(", ");
  const unknownValues = values.filter((value) => !optionMap.has(value));

  function canInteract() {
    return !blocked && !inputRef.current?.matches(":disabled, [aria-disabled='true']");
  }

  function showPopup() {
    const popup = popupRef.current;
    if (!popup || !canInteract()) return;
    if (!isPopoverOpen(popup)) popup.showPopover();
    const fieldContainer = rootRef.current?.querySelector<HTMLElement>(".text-field__container");
    if (fieldContainer) positionPopover(popup, fieldContainer);
  }

  function openMenu(last = false) {
    if (!canInteract()) return;
    const selected = enabled.find((option) => values.includes(option.value));
    const next = last ? enabled.at(-1) : (selected ?? enabled[0]);
    actions.opened(next?.value ?? null);
    showPopup();
  }

  function closeMenu() {
    const popup = popupRef.current;
    if (popup && isPopoverOpen(popup)) popup.hidePopover();
    actions.closed();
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
    if (props.value === undefined) actions.changed(next);
    else actions.touched();
    if (props.allowUnknown) {
      if (props.multiple) props.onValueChange?.(next);
      else props.onValueChange?.(next[0] ?? "");
      return;
    }
    if (props.multiple) props.onValueChange?.(selectedValues);
    else props.onValueChange?.(selectedValues[0] ?? "");
  }

  function choose(option: AutocompleteFieldOption<TValue>) {
    if (option.disabled || !canInteract()) return;
    const next = multiple
      ? values.includes(option.value)
        ? values.filter((key) => key !== option.value)
        : [...values, option.value]
      : [option.value];
    const deselecting = values.includes(option.value);
    if (multiple || !deselecting) {
      triggerHaptic("selection");
      playSoundEffect(deselecting ? "toggleOff" : "toggleOn");
    }
    changeSelection(next);
    if (multiple) {
      actions.queryCleared();
      actions.activated(option.value);
    } else closeMenu();
    inputRef.current?.focus({ preventScroll: true });
  }

  function finalizeQuery() {
    if (state.query !== null && canInteract()) {
      const matches = enabled.filter((option) => optionText(option.label.trim()) === query);
      const match = matches.length === 1 ? matches[0] : undefined;
      const knownLabel = filteredOptions.some(
        (option) => optionText(option.label.trim()) === query,
      );
      const freeform =
        allowUnknown && !knownLabel && !optionMap.get(state.query)?.disabled
          ? state.query
          : undefined;
      const value = match?.value ?? freeform;
      if (value === "" && !multiple && values.length) {
        changeSelection([]);
      } else if (value && !values.includes(value)) {
        const next = multiple ? [...values, value] : [value];
        changeSelection(next);
      }
    }
    closeMenu();
  }

  function navigate(event: KeyboardEvent<HTMLElement>) {
    if (
      event.defaultPrevented ||
      event.nativeEvent.isComposing ||
      event.ctrlKey ||
      event.metaKey ||
      !canInteract()
    )
      return;
    const editing = event.currentTarget instanceof HTMLInputElement;
    const navigationKey =
      ["Enter", "ArrowDown", "ArrowUp"].includes(event.key) ||
      (!editing && ["Home", "End"].includes(event.key));
    if (navigationKey) actions.focusVisibilityChanged(true);
    if (event.key === "Tab") {
      return;
    }
    if (event.key === "Escape" && (state.open || state.query !== null)) {
      event.preventDefault();
      event.stopPropagation();
      closeMenu();
      inputRef.current?.focus();
      return;
    }
    if (event.key === "Enter") {
      event.preventDefault();
      if (allowUnknown && state.query !== null && state.activeValue === null) finalizeQuery();
      else if (state.open && active) choose(active);
      else if (!state.open) openMenu();
      else closeMenu();
      return;
    }
    if (["ArrowDown", "ArrowUp"].includes(event.key)) {
      event.preventDefault();
      if (!state.open) {
        openMenu(event.key === "ArrowUp");
        return;
      }
      const index = enabled.findIndex((option) => option.value === state.activeValue);
      const step = event.key === "ArrowUp" ? -1 : 1;
      const next =
        index < 0
          ? event.key === "ArrowUp"
            ? enabled.at(-1)
            : enabled[0]
          : enabled[Math.max(0, Math.min(index + step, enabled.length - 1))];
      if (next) actions.activated(next.value);
      inputRef.current?.focus({ preventScroll: true });
      return;
    }
    if (!editing && (event.key === "Home" || event.key === "End")) {
      event.preventDefault();
      const next = event.key === "Home" ? enabled[0] : enabled.at(-1);
      actions.opened(next?.value ?? null);
      showPopup();
      return;
    }
  }

  const handleKeyDown: KeyboardEventHandler<HTMLInputElement> = (event) => {
    onKeyDown?.(event);
    navigate(event);
  };

  useEffect(() => {
    const popup = popupRef.current;
    // Supporting text is outside this container, so the popup aligns with the outline.
    const fieldContainer = rootRef.current?.querySelector<HTMLElement>(".text-field__container");
    if (!popup || !fieldContainer) return undefined;
    const anchorName = `--autocomplete-field-${generatedId.replace(/[^a-zA-Z0-9_-]/g, "-")}`;
    fieldContainer.style.anchorName = anchorName;
    popup.style.positionAnchor = anchorName;
    const position = () => positionPopover(popup, fieldContainer);
    const beforeToggle = (event: ToggleEvent) => {
      popup.inert = event.newState === "closed";
      // Outside pointer dismissal precedes blur; keep its draft until blur finalizes it.
      if (event.newState === "closed") actions.hidden();
    };
    const outsideInteraction = (event: Event) => {
      if (event.target instanceof Node && !rootRef.current?.contains(event.target)) {
        if (isPopoverOpen(popup)) popup.hidePopover();
      }
    };
    const escape = (event: globalThis.KeyboardEvent) => {
      if (
        event.key === "Escape" &&
        !event.defaultPrevented &&
        !event.isComposing &&
        !event.ctrlKey &&
        !event.metaKey &&
        isPopoverOpen(popup)
      ) {
        popup.hidePopover();
        actions.closed();
      }
    };
    const observer = new ResizeObserver(position);
    observer.observe(fieldContainer);
    observer.observe(popup);
    popup.inert = !isPopoverOpen(popup);
    const listeners = new AbortController();
    const { signal } = listeners;
    radEventListeners(popup, { beforetoggle: beforeToggle, toggle: position }, { signal });
    radEventListeners(
      document,
      {
        focusin: outsideInteraction,
        pointerdown: outsideInteraction,
        keydown: escape,
        scroll: [position, true],
      },
      { signal },
    );
    radEventListeners(window, { resize: position }, { signal });
    return () => {
      observer.disconnect();
      fieldContainer.style.removeProperty("anchor-name");
      listeners.abort();
    };
  }, [actions, generatedId, popupRef, rootRef]);

  useEffect(() => {
    if (blocked) {
      const popup = popupRef.current;
      if (popup && isPopoverOpen(popup)) popup.hidePopover();
      actions.closed();
    }
  }, [actions, blocked, popupRef]);

  useEffect(() => {
    const input = inputRef.current;
    if (state.query === null && input === document.activeElement) {
      input?.setSelectionRange(0, selectedLabels.length);
    }
  }, [selectedLabels, state.query]);

  useEffect(() => {
    if (activeId) document.getElementById(activeId)?.scrollIntoView({ block: "nearest" });
  }, [activeId]);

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
    actions.reset(defaults);
  });

  useEffect(() => {
    const eventRoot = nativeRef.current?.getRootNode();
    if (!eventRoot) return undefined;
    const pending = new Set<number>();
    const reset = (event: Event) => {
      if (event.target !== nativeRef.current?.form) return;
      // Microtasks can run between listeners, before cancellation and native reset finish.
      const timer = window.setTimeout(() => {
        pending.delete(timer);
        restoreAfterReset(event);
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
      {...autocompleteFieldBem({ extra: className ?? "" })}
      ref={rootRef}
      dir={dir}
      style={style}
      onPointerDownCapture={() => actions.focusVisibilityChanged(false)}
      onBlur={(event) => {
        if (
          event.relatedTarget instanceof Node &&
          event.currentTarget.contains(event.relatedTarget)
        )
          return;
        finalizeQuery();
        const native = nativeRef.current;
        if (state.touched && native?.willValidate && !native.validity.valid) {
          actions.invalid(native.validationMessage);
        }
      }}
    >
      <TextField
        {...fieldProps}
        id={id}
        label={label}
        ref={mergedRef}
        disabled={disabled}
        aria-disabled={ariaDisabled}
        // TextField renders the editable native input for this combobox.
        // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
        role="combobox"
        aria-autocomplete="list"
        aria-haspopup="listbox"
        aria-expanded={state.open}
        aria-controls={popupId}
        aria-activedescendant={activeId}
        aria-required={required}
        aria-describedby={describedBy}
        autoComplete="off"
        autoCorrect="off"
        autoCapitalize="none"
        spellCheck={false}
        placeholder={placeholder}
        error={feedback || undefined}
        value={state.query ?? selectedLabels}
        onChange={(event) => {
          if (!canInteract()) return;
          actions.filtered(event.currentTarget.value);
          showPopup();
        }}
        onFocus={(event) => {
          onFocus?.(event);
          if (!event.defaultPrevented && state.query === null) event.currentTarget.select();
        }}
        onBlur={onBlur}
        onClick={(event) => {
          onClick?.(event);
          if (event.defaultPrevented) return;
          if (!state.open) openMenu();
          if (state.query === null) event.currentTarget.select();
        }}
        onKeyDown={handleKeyDown}
        trailingIcon={
          <IconButton
            {...autocompleteFieldBem({ element: "expand" })}
            color="standard"
            aria-label={copy.toggleOptions(label)}
            aria-haspopup="listbox"
            aria-expanded={state.open}
            aria-controls={popupId}
            tabIndex={-1}
            disabled={blocked}
            icon={<MdSymbol>arrow_drop_down</MdSymbol>}
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => {
              if (state.open) closeMenu();
              else openMenu();
              inputRef.current?.focus();
            }}
          />
        }
      />
      <div
        {...autocompleteFieldBem({
          element: "popup",
          extra: `menu-sheet menu menu--color-${color}`,
        })}
        ref={popupRef}
        id={popupId}
        // The displayed field and its arrow remain part of the non-modal picker.
        popover="manual"
        // Native multiple select renders a list, not an outlined dropdown across browsers.
        // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
        role="listbox"
        tabIndex={-1}
        aria-hidden={!state.open}
        aria-label={label}
        aria-multiselectable={multiple || undefined}
        // Only explicit option navigation outlines the active row, not text editing.
        data-keyboard-navigation={state.keyboardNavigation || undefined}
        onKeyDown={navigate}
      >
        {filteredOptions.map((option) => (
          <AutocompleteFieldOptionItem
            key={option.value}
            id={optionIds.get(option.value)}
            label={option.label}
            icon={option.icon}
            disabled={option.disabled}
            selected={values.includes(option.value)}
            data-active={active?.value === option.value || undefined}
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => choose(option)}
            onFocus={() => actions.activated(option.value)}
          />
        ))}
        {!filteredOptions.length && (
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
          actions.invalid(event.currentTarget.validationMessage);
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
