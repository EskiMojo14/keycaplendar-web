import type { ComponentPropsWithRef, ReactNode } from "react";
import BEMHelper from "react-bem-helper";

import { useRipple } from "#/shared/components/ripple";
import { useHapticFeedback } from "#/shared/lib/feedback/haptics";
import { useSoundEffect } from "#/shared/lib/feedback/sounds";

const selectionControlBem = BEMHelper("selection-control");

type SelectionControlName =
  | { children: Exclude<ReactNode, boolean | null | undefined> }
  | { children?: ReactNode; "aria-label": string }
  | { children?: ReactNode; "aria-labelledby": string };

type NativeSelectionProps = Omit<
  ComponentPropsWithRef<"input">,
  "aria-checked" | "children" | "role" | "type"
>;

export type SelectionControlProps = NativeSelectionProps & SelectionControlName;

type SelectionControlFrameProps = SelectionControlProps & { type: "checkbox" | "radio" };

export function SelectionControl({
  children,
  className,
  disabled,
  onChange,
  type,
  ...inputProps
}: SelectionControlFrameProps) {
  const { handlers, ripple } = useRipple<HTMLLabelElement>({ disabled }, true);
  const triggerHaptic = useHapticFeedback();
  const playSoundEffect = useSoundEffect();

  return (
    <label {...handlers} {...selectionControlBem({ modifiers: type, extra: className ?? "" })}>
      <span {...selectionControlBem({ element: "target" })}>
        <input
          {...inputProps}
          {...selectionControlBem({ element: "input" })}
          type={type}
          disabled={disabled}
          onChange={(event) => {
            const checked = event.currentTarget.checked;
            onChange?.(event);
            if (event.defaultPrevented || (type === "radio" && !checked)) return;
            triggerHaptic("selection");
            playSoundEffect(checked ? "toggleOn" : "toggleOff");
          }}
        />
        <span {...selectionControlBem({ element: "state-layer" })} aria-hidden="true">
          {ripple}
        </span>
        <span {...selectionControlBem({ element: "indicator" })} aria-hidden="true">
          {type === "checkbox" && (
            <svg {...selectionControlBem({ element: "marks" })} viewBox="0 0 18 18">
              <path
                {...selectionControlBem({ element: "mark", modifiers: "check" })}
                d="M4 9l3.5 3.5L14 6"
                pathLength={1}
              />
              <path
                {...selectionControlBem({ element: "mark", modifiers: "mixed" })}
                d="M4 9h10"
                pathLength={1}
              />
            </svg>
          )}
        </span>
      </span>
      {children != null && <span {...selectionControlBem({ element: "label" })}>{children}</span>}
    </label>
  );
}
