import { useId, useMemo, useRef, useState } from "react";
import type { ComponentPropsWithRef, ReactNode } from "react";
import BEMHelper from "react-bem-helper";

import { IconButton } from "#/shared/components/buttons/icon-button";
import { CircularProgress } from "#/shared/components/progress/circular";
import { MdSymbol } from "#/shared/components/symbol";
import { useNativeFormReset } from "#/shared/hooks/use-native-form-value";
import { mergeRefs } from "#/shared/lib/merge-refs";

import * as copy from "./copy";

const bem = BEMHelper("search-bar");

export interface SearchBarProps extends Omit<ComponentPropsWithRef<"input">, "type" | "size"> {
  label: string;
  loading?: boolean;
  trailing?: ReactNode;
}

export function SearchBar({
  label,
  loading = false,
  trailing,
  id,
  className,
  disabled,
  readOnly,
  value,
  defaultValue,
  onChange,
  placeholder = label,
  ref,
  ...inputProps
}: SearchBarProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const inputRef = useRef<HTMLInputElement>(null);
  const mergedRef = useMemo(() => mergeRefs(inputRef, ref), [ref]);
  const [uncontrolledValue, setUncontrolledValue] = useState(defaultValue ?? "");
  const hasValue = String(value ?? uncontrolledValue).length > 0;
  const showClear = hasValue && !disabled && !readOnly;

  useNativeFormReset(inputRef, () => {
    setUncontrolledValue(inputRef.current?.value ?? "");
  });

  function clearSearch() {
    const input = inputRef.current;
    if (!input || input.matches(":disabled") || input.readOnly) return;
    const valueDescriptor = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value");
    if (!valueDescriptor?.set) throw new Error("The native input value setter is unavailable.");
    // Bypass React's value tracker so the input event reaches controlled onChange handlers.
    valueDescriptor.set.call(input, "");
    input.dispatchEvent(new Event("input", { bubbles: true }));
    input.focus();
  }

  return (
    <div {...bem({ extra: className })}>
      <label {...bem("leading")} htmlFor={inputId}>
        <span {...bem("label")}>{label}</span>
        {loading ? (
          <CircularProgress
            label={copy.searching}
            track={false}
            style={{ "--circular-progress-size": "24px" }}
          />
        ) : (
          <MdSymbol aria-hidden="true">search</MdSymbol>
        )}
      </label>
      <input
        {...inputProps}
        {...bem("input")}
        id={inputId}
        ref={mergedRef}
        type="search"
        disabled={disabled}
        readOnly={readOnly}
        value={value}
        defaultValue={defaultValue}
        onChange={(event) => {
          setUncontrolledValue(event.currentTarget.value);
          onChange?.(event);
        }}
        placeholder={placeholder}
        enterKeyHint={inputProps.enterKeyHint ?? "search"}
      />
      <div
        {...bem("trailing")}
        data-has-actions={showClear || !!trailing || undefined}
        inert={disabled || undefined}
      >
        <span
          {...bem("clear")}
          data-visible={showClear || undefined}
          aria-hidden={!showClear || undefined}
          inert={!showClear || undefined}
        >
          <IconButton
            type="button"
            color="standard"
            aria-label={copy.clearSearch}
            tooltip={copy.clearSearch}
            tooltipOpts={{ placement: "bottom" }}
            icon={<MdSymbol>close</MdSymbol>}
            disabled={!showClear}
            onClick={clearSearch}
          />
        </span>
        {trailing}
      </div>
    </div>
  );
}
