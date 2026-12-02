import { useLayoutEffect, useMemo, useRef } from "react";

import { SelectionControl } from "#/shared/components/selection-control";
import type { SelectionControlProps } from "#/shared/components/selection-control";
import { mergeRefs } from "#/shared/lib/merge-refs";

export type CheckboxProps = SelectionControlProps & {
  /** Shows a mixed state independently of the submitted checked value. */
  indeterminate?: boolean;
};

export function Checkbox({ indeterminate = false, onChange, ref, ...props }: CheckboxProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const mergedRef = useMemo(() => mergeRefs(inputRef, ref), [ref]);

  useLayoutEffect(() => {
    if (inputRef.current) inputRef.current.indeterminate = indeterminate;
  }, [indeterminate]);

  return (
    <SelectionControl
      {...props}
      ref={mergedRef}
      type="checkbox"
      onChange={(event) => {
        // Native activation clears mixed state; only the caller owns the indeterminate prop.
        if (indeterminate) event.currentTarget.indeterminate = true;
        onChange?.(event);
      }}
    />
  );
}
