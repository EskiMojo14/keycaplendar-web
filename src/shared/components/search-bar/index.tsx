import { useId } from "react";
import type { ComponentPropsWithRef, ReactNode } from "react";
import BEMHelper from "react-bem-helper";

import { MdSymbol } from "#/shared/components/symbol";

const bem = BEMHelper("search-bar");

export interface SearchBarProps extends Omit<ComponentPropsWithRef<"input">, "type" | "size"> {
  label: string;
  trailing?: ReactNode;
}

export function SearchBar({
  label,
  trailing,
  id,
  className,
  disabled,
  placeholder = label,
  ref,
  ...inputProps
}: SearchBarProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;

  return (
    <div {...bem({ extra: className })}>
      <label {...bem("leading")} htmlFor={inputId}>
        <span {...bem("label")}>{label}</span>
        <MdSymbol aria-hidden="true">search</MdSymbol>
      </label>
      <input
        {...inputProps}
        {...bem("input")}
        id={inputId}
        ref={ref}
        type="search"
        disabled={disabled}
        placeholder={placeholder}
        enterKeyHint={inputProps.enterKeyHint ?? "search"}
      />
      {trailing && (
        <div {...bem("trailing")} inert={disabled || undefined}>
          {trailing}
        </div>
      )}
    </div>
  );
}
