import type { ChangeEvent, ComponentPropsWithRef, ReactNode } from "react";
import BEMHelper from "react-bem-helper";

import { useRipple } from "#/shared/components/ripple";
import { useHapticFeedback } from "#/shared/lib/feedback/haptics";
import { useSoundEffect } from "#/shared/lib/feedback/sounds";

const switchBem = BEMHelper("switch");

type SwitchName =
  | { "aria-label": string; "aria-labelledby"?: string }
  | { "aria-label"?: string; "aria-labelledby": string };

type NativeSwitchProps = Omit<ComponentPropsWithRef<"input">, "children" | "role" | "type">;

interface SwitchOptions extends NativeSwitchProps {
  hapticFeedback?: boolean;
  onCheckedChange?: (checked: boolean) => void;
  selectedIcon?: ReactNode;
  unselectedIcon?: ReactNode;
}

export type SwitchProps = SwitchOptions & SwitchName;

export function Switch({
  className,
  disabled,
  hapticFeedback = true,
  onChange,
  onCheckedChange,
  selectedIcon,
  unselectedIcon,
  ...inputProps
}: SwitchProps) {
  // The label hosts the ripple so presses anywhere in the hit target and Space on the input both register.
  const playSoundEffect = useSoundEffect();
  const triggerHaptic = useHapticFeedback();
  const { handlers, ripple } = useRipple<HTMLLabelElement>({ disabled }, true);

  function handleChange(event: ChangeEvent<HTMLInputElement>) {
    onChange?.(event);
    onCheckedChange?.(event.currentTarget.checked);
    if (hapticFeedback) triggerHaptic("selection");
    playSoundEffect(event.currentTarget.checked ? "toggleOn" : "toggleOff");
  }

  const modifiers = unselectedIcon ? ["with-unselected-icon"] : [];

  return (
    <label {...handlers} {...switchBem({ modifiers, extra: className ?? "" })}>
      <input
        {...inputProps}
        {...switchBem({ element: "input" })}
        type="checkbox"
        // oxlint-disable-next-line jsx-a11y/role-has-required-aria-props -- Native checkboxes expose their live checked state as the switch's aria-checked.
        role="switch"
        disabled={disabled}
        onChange={handleChange}
      />
      <span {...switchBem({ element: "track" })} aria-hidden="true">
        <span {...switchBem({ element: "handle-container" })}>
          <span {...switchBem({ element: "state-layer" })}>{ripple}</span>
          <span {...switchBem({ element: "handle" })}>
            {selectedIcon && (
              <span {...switchBem({ element: "icon", modifiers: "selected" })}>{selectedIcon}</span>
            )}
            {unselectedIcon && (
              <span {...switchBem({ element: "icon", modifiers: "unselected" })}>
                {unselectedIcon}
              </span>
            )}
          </span>
        </span>
      </span>
    </label>
  );
}
