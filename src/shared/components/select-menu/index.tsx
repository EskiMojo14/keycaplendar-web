import { useEffect, useEffectEvent, useId, useMemo, useRef } from "react";
import type { ComponentPropsWithRef, KeyboardEvent, KeyboardEventHandler, ReactNode } from "react";
import BEMHelper from "react-bem-helper";

import { IconButton } from "#/shared/components/icon-button";
import type { MenuColor } from "#/shared/components/menu";
import { useRipple } from "#/shared/components/ripple";
import { MdSymbol } from "#/shared/components/symbol";
import { TextField } from "#/shared/components/text-field";
import type { TextFieldProps } from "#/shared/components/text-field";
import { useLocalSlice } from "#/shared/hooks/use-local-slice";
import { mergeRefs } from "#/shared/lib/merge-refs";
import { isPopoverOpen, positionPopover } from "#/shared/lib/popover";

const selectBem = BEMHelper("select-menu");

export interface SelectMenuOption<TValue extends string = string> {
  value: TValue;
  label: string;
  disabled?: boolean;
  icon?: ReactNode;
}

interface SelectMenuAppearance<TValue extends string> extends Omit<
  TextFieldProps,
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
  options: ReadonlyArray<SelectMenuOption<TValue>>;
  emptyText?: string;
  color?: MenuColor;
}

export type SelectMenuProps<TValue extends string = string> = SelectMenuAppearance<TValue> &
  (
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
      }
  );

interface SelectMenuOptionItemProps extends Omit<
  ComponentPropsWithRef<"button">,
  "children" | "role" | "tabIndex" | "type"
> {
  label: string;
  icon?: ReactNode;
  selected: boolean;
}

function SelectMenuOptionItem({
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
}: SelectMenuOptionItemProps) {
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
      {...selectBem({ element: "option", extra: "menu-item" })}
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
        {...selectBem({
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

interface SelectState {
  open: boolean;
  keyboardNavigation: boolean;
  activeValue: string | null;
  values: Array<string>;
  touched: boolean;
  validationMessage: string | null;
  typeahead: string;
  typeaheadTime: number;
}

interface TypeaheadJump {
  text: string;
  time: number;
  activeValue: string | null;
}

function optionText(text: string) {
  return text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLocaleLowerCase();
}

export function SelectMenu<const TValue extends string = string>(props: SelectMenuProps<TValue>) {
  const {
    "aria-describedby": describedBy,
    "aria-disabled": ariaDisabled,
    className,
    color = "standard",
    defaultValue: _defaultValue,
    dir,
    disabled,
    emptyText = "No options available.",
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
    placeholder = multiple ? "Select options" : "Select an option",
    ref,
    required,
    style,
    value: _value,
    ...fieldProps
  } = props;
  const generatedId = useId();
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
  const initialState: SelectState = {
    open: false,
    keyboardNavigation: false,
    activeValue: null,
    values: defaults,
    touched: false,
    validationMessage: null,
    typeahead: "",
    typeaheadTime: 0,
  };
  const [state, actions] = useLocalSlice({
    initialState,
    reducers: {
      focusVisibilityChanged(draft, action: useLocalSlice.PayloadAction<boolean>) {
        draft.keyboardNavigation = action.payload;
      },
      opened(draft, action: useLocalSlice.PayloadAction<string | null>) {
        draft.open = true;
        draft.typeahead = "";
        draft.typeaheadTime = 0;
        draft.activeValue = action.payload;
      },
      closed(draft) {
        draft.open = false;
        draft.keyboardNavigation = false;
        draft.typeahead = "";
        draft.typeaheadTime = 0;
        draft.activeValue = null;
      },
      jumped(draft, action: useLocalSlice.PayloadAction<TypeaheadJump>) {
        draft.open = true;
        draft.typeahead = action.payload.text;
        draft.typeaheadTime = action.payload.time;
        draft.activeValue = action.payload.activeValue;
      },
      activated(draft, action: useLocalSlice.PayloadAction<string>) {
        draft.activeValue = action.payload;
        draft.typeahead = "";
        draft.typeaheadTime = 0;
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
        draft.typeahead = "";
        draft.typeaheadTime = 0;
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
  const optionMap = new Map<string, SelectMenuOption<TValue>>();
  const optionIds = new Map<string, string>();
  for (const [index, option] of options.entries()) {
    if (!option.value || !option.label.trim() || optionMap.has(option.value)) {
      throw new Error("SelectMenu options require unique, non-empty values and meaningful labels.");
    }
    optionMap.set(option.value, option);
    optionIds.set(option.value, `${id}-option-${index}`);
  }
  if (new Set(values).size !== values.length) {
    throw new Error("SelectMenu values must be unique and match an option.");
  }
  const selectedOptions: Array<SelectMenuOption<TValue>> = [];
  for (const key of values) {
    const option = optionMap.get(key);
    if (!option) throw new Error("SelectMenu values must be unique and match an option.");
    selectedOptions.push(option);
  }
  const enabled = options.filter((option) => !option.disabled);
  const active = enabled.find((option) => option.value === state.activeValue) ?? enabled[0];
  const activeId = state.open && active ? optionIds.get(active.value) : undefined;
  const feedback =
    error || (!blocked && required && !values.length ? state.validationMessage : undefined);
  const selectedLabels = selectedOptions.map((option) => option.label).join(", ");

  function canInteract() {
    return !blocked && !inputRef.current?.matches(":disabled, [aria-disabled='true']");
  }

  function showPopup() {
    const popup = popupRef.current;
    if (!popup || !canInteract()) return;
    if (!isPopoverOpen(popup)) popup.showPopover();
    const anchor = rootRef.current;
    if (anchor) positionPopover(popup, anchor);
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
      if (!option) throw new Error("SelectMenu values must be unique and match an option.");
      selectedValues.push(option.value);
    }
    if (props.value === undefined) actions.changed(next);
    else actions.touched();
    if (props.multiple) props.onValueChange?.(selectedValues);
    else props.onValueChange?.(selectedValues[0] ?? "");
  }

  function choose(option: SelectMenuOption<TValue>) {
    if (option.disabled || !canInteract()) return;
    const next = multiple
      ? values.includes(option.value)
        ? values.filter((key) => key !== option.value)
        : [...values, option.value]
      : [option.value];
    changeSelection(next);
    if (multiple) actions.activated(option.value);
    else closeMenu();
    inputRef.current?.focus({ preventScroll: true });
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
    const navigationKey =
      ["Enter", " ", "ArrowDown", "ArrowUp", "Home", "End"].includes(event.key) ||
      (event.key.length === 1 && !event.altKey && enabled.length > 0);
    if (navigationKey) actions.focusVisibilityChanged(true);
    if (event.key === "Tab") {
      if (state.open) closeMenu();
      return;
    }
    if (event.key === "Escape" && state.open) {
      event.preventDefault();
      event.stopPropagation();
      closeMenu();
      inputRef.current?.focus();
      return;
    }
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      if (state.open && active) choose(active);
      else if (!state.open) openMenu();
      return;
    }
    if (["ArrowDown", "ArrowUp"].includes(event.key)) {
      event.preventDefault();
      if (!state.open) {
        openMenu(event.key === "ArrowUp");
        return;
      }
      const index = active ? enabled.indexOf(active) : -1;
      const step = event.key === "ArrowUp" ? -1 : 1;
      const next = enabled[Math.max(0, Math.min(index + step, enabled.length - 1))];
      if (next) actions.activated(next.value);
      inputRef.current?.focus({ preventScroll: true });
      return;
    }
    if (event.key === "Home" || event.key === "End") {
      event.preventDefault();
      const next = event.key === "Home" ? enabled[0] : enabled.at(-1);
      actions.opened(next?.value ?? null);
      showPopup();
      return;
    }
    if (event.key.length !== 1 || event.altKey || !enabled.length) return;
    event.preventDefault();
    const time = performance.now();
    const letter = optionText(event.key);
    const continuing = time - state.typeaheadTime < 500 && state.typeahead !== "";
    const text = (continuing ? state.typeahead : "") + letter;
    const repeated = text === letter.repeat(text.length);
    const prefix = repeated ? letter : text;
    const current = state.open
      ? enabled.findIndex((option) => option.value === active?.value)
      : enabled.findIndex((option) => values.includes(option.value));
    const start = continuing && !repeated ? 0 : 1;
    const startIndex = (current + start + enabled.length) % enabled.length;
    const candidates = [...enabled.slice(startIndex), ...enabled.slice(0, startIndex)];
    let next = active?.value ?? null;
    for (const option of candidates) {
      const trimmedLabel = option.label.trim();
      const labelText = optionText(trimmedLabel);
      if (labelText.startsWith(prefix)) {
        next = option.value;
        break;
      }
    }
    actions.jumped({ text, time, activeValue: next });
    showPopup();
  }

  const handleKeyDown: KeyboardEventHandler<HTMLInputElement> = (event) => {
    onKeyDown?.(event);
    navigate(event);
  };

  useEffect(() => {
    const popup = popupRef.current;
    const anchor = rootRef.current;
    if (!popup || !anchor) return undefined;
    const anchorName = `--select-${generatedId.replace(/[^a-zA-Z0-9_-]/g, "-")}`;
    anchor.style.anchorName = anchorName;
    popup.style.positionAnchor = anchorName;
    const position = () => positionPopover(popup, anchor);
    const beforeToggle = (event: ToggleEvent) => {
      popup.inert = event.newState === "closed";
      if (event.newState === "closed") actions.closed();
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
      }
    };
    const observer = new ResizeObserver(position);
    observer.observe(anchor);
    observer.observe(popup);
    popup.inert = !isPopoverOpen(popup);
    popup.addEventListener("beforetoggle", beforeToggle);
    popup.addEventListener("toggle", position);
    document.addEventListener("focusin", outsideInteraction);
    document.addEventListener("pointerdown", outsideInteraction);
    document.addEventListener("keydown", escape);
    document.addEventListener("scroll", position, true);
    window.addEventListener("resize", position);
    return () => {
      observer.disconnect();
      anchor.style.removeProperty("anchor-name");
      popup.removeEventListener("beforetoggle", beforeToggle);
      popup.removeEventListener("toggle", position);
      document.removeEventListener("focusin", outsideInteraction);
      document.removeEventListener("pointerdown", outsideInteraction);
      document.removeEventListener("keydown", escape);
      document.removeEventListener("scroll", position, true);
      window.removeEventListener("resize", position);
    };
  }, [actions, generatedId, popupRef, rootRef]);

  useEffect(() => {
    if (blocked) {
      const popup = popupRef.current;
      if (popup && isPopoverOpen(popup)) popup.hidePopover();
    }
  }, [blocked, popupRef]);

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
      {...selectBem({ extra: className ?? "" })}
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
        const native = nativeRef.current;
        if (state.touched && native?.willValidate && !native.validity.valid) {
          actions.invalid(native.validationMessage);
        }
        closeMenu();
      }}
    >
      <TextField
        {...fieldProps}
        id={id}
        label={label}
        ref={mergedRef}
        disabled={disabled}
        aria-disabled={ariaDisabled}
        // TextField renders the native input that displays this select-only combobox.
        // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
        role="combobox"
        aria-autocomplete="none"
        aria-haspopup="listbox"
        aria-expanded={state.open}
        aria-controls={popupId}
        aria-activedescendant={activeId}
        aria-required={required}
        aria-describedby={describedBy}
        autoComplete="off"
        placeholder={placeholder}
        error={feedback || undefined}
        readOnly
        value={selectedLabels}
        onFocus={onFocus}
        onBlur={onBlur}
        onClick={(event) => {
          onClick?.(event);
          if (event.defaultPrevented) return;
          if (state.open) closeMenu();
          else openMenu();
        }}
        onKeyDown={handleKeyDown}
        trailingIcon={
          <IconButton
            {...selectBem({ element: "expand" })}
            color="standard"
            aria-label={`Toggle ${label} options`}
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
        {...selectBem({ element: "popup", extra: `menu menu--color-${color}` })}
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
        // Read-only inputs match :focus-visible on pointer focus too.
        data-keyboard-navigation={state.keyboardNavigation || undefined}
        onKeyDown={navigate}
      >
        {options.map((option) => (
          <SelectMenuOptionItem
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
        {!options.length && <div {...selectBem({ element: "empty" })}>{emptyText}</div>}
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
      </select>
    </div>
  );
}
