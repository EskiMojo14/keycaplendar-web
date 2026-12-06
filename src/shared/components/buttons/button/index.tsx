import { createLink } from "@tanstack/react-router";
import type { AnyRouter, LinkComponentProps, RegisteredRouter } from "@tanstack/react-router";
import type { ComponentPropsWithRef, MouseEventHandler, ReactElement, ReactNode } from "react";
import BEMHelper from "react-bem-helper";

import { useButtonGroupItem } from "#/shared/components/buttons/button-group/context";
import * as copy from "#/shared/components/buttons/copy";
import { CircularProgress } from "#/shared/components/progress";
import type { CircularProgressProps } from "#/shared/components/progress";
import { useRipple } from "#/shared/components/ripple";
import { withTooltip } from "#/shared/components/tooltip";
import type { TooltipProps } from "#/shared/components/tooltip";
import { WillEmphasize } from "#/shared/components/will-emphasize";
import { useHapticFeedback } from "#/shared/lib/feedback/haptics";
import { useSoundEffect } from "#/shared/lib/feedback/sounds";

const buttonBem = BEMHelper("button");

type NativeButtonProps = Omit<ComponentPropsWithRef<"button">, "aria-pressed" | "color">;

export type ButtonSize = "extra-small" | "small" | "medium" | "large" | "extra-large";

export type ButtonColor = "elevated" | "filled" | "tonal" | "outlined" | "text";

interface ButtonAppearance {
  color?: ButtonColor;
  icon?: ReactNode;
  loading?: boolean;
  loadingShape?: CircularProgressProps["shape"];
  size?: ButtonSize;
}

interface ButtonOptions extends NativeButtonProps, ButtonAppearance {
  selected?: boolean;
  selectionSound?: boolean;
}

export type ButtonProps = ButtonOptions & TooltipProps;

interface ExternalLinkButtonOptions
  extends Omit<ComponentPropsWithRef<"a">, "aria-pressed" | "color">, ButtonAppearance {
  disabled?: boolean;
}

export type ExternalLinkButtonProps = ExternalLinkButtonOptions & TooltipProps;

function ButtonBase({
  "aria-disabled": ariaDisabled,
  children,
  className,
  color = "filled",
  disabled,
  icon,
  loading = false,
  loadingShape,
  onBlur,
  onClick,
  onKeyDown,
  onKeyUp,
  onPointerDown,
  onPointerLeave,
  selected,
  selectionSound = true,
  size: sizeProp,
  type = "button",
  ...buttonProps
}: ButtonOptions) {
  const { size, groupPressed } = useButtonGroupItem(sizeProp, buttonProps.id);
  const playSoundEffect = useSoundEffect();
  const triggerHaptic = useHapticFeedback();
  const { handlers, ripple } = useRipple<HTMLButtonElement>({
    disabled: disabled || loading,
    "aria-disabled": ariaDisabled,
    onBlur,
    onKeyDown,
    onKeyUp,
    onPointerDown,
    onPointerLeave,
  });
  const ariaDisabledState = ariaDisabled === true || ariaDisabled === "true";
  const handleClick: MouseEventHandler<HTMLButtonElement> = (event) => {
    if (disabled || ariaDisabledState || loading) {
      event.preventDefault();
      event.stopPropagation();

      return;
    }

    onClick?.(event);
    if (selected === undefined || event.defaultPrevented) return;
    triggerHaptic("selection");
    if (selectionSound) playSoundEffect(selected ? "toggleOff" : "toggleOn");
  };

  return (
    <button
      {...buttonProps}
      {...handlers}
      aria-busy={loading || buttonProps["aria-busy"]}
      aria-disabled={loading || ariaDisabled}
      aria-pressed={selected}
      {...buttonBem({
        modifiers: [
          `color-${color}`,
          `size-${size}`,
          ...(groupPressed ? ["group-pressed"] : []),
          ...(loading ? ["loading"] : []),
        ],
        extra: className ?? "",
      })}
      disabled={disabled}
      onClick={handleClick}
      type={type}
    >
      {ripple}
      {icon && (
        <span {...buttonBem({ element: "icon" })} aria-hidden="true">
          {icon}
        </span>
      )}
      <WillEmphasize {...buttonBem({ element: "label" })}>{children}</WillEmphasize>
      {loading && (
        <CircularProgress
          {...buttonBem({ element: "progress" })}
          label={copy.loading}
          shape={loadingShape}
          track={false}
          aria-hidden="true"
        />
      )}
    </button>
  );
}

export const Button = withTooltip(ButtonBase);

function ExternalLinkButtonBase({
  "aria-disabled": ariaDisabled,
  children,
  className,
  color = "filled",
  disabled,
  href,
  icon,
  loading = false,
  loadingShape,
  onAuxClick,
  onBlur,
  onClick,
  onKeyDown,
  onKeyUp,
  onPointerDown,
  onPointerLeave,
  role,
  size: sizeProp,
  tabIndex,
  ...linkProps
}: ExternalLinkButtonOptions) {
  const { size, groupPressed } = useButtonGroupItem(sizeProp, linkProps.id);
  const isDisabled = disabled || ariaDisabled === true || ariaDisabled === "true" || loading;
  const { handlers, ripple } = useRipple<HTMLAnchorElement>({
    disabled: isDisabled,
    onBlur,
    onKeyDown,
    onKeyUp,
    onPointerDown,
    onPointerLeave,
  });
  const handleClick: MouseEventHandler<HTMLAnchorElement> = (event) => {
    if (isDisabled) {
      event.preventDefault();
      event.stopPropagation();
      return;
    }

    onClick?.(event);
  };

  return (
    <a
      {...linkProps}
      {...handlers}
      {...buttonBem({
        modifiers: [
          `color-${color}`,
          `size-${size}`,
          ...(groupPressed ? ["group-pressed"] : []),
          ...(loading ? ["loading"] : []),
        ],
        extra: className ?? "",
      })}
      aria-busy={loading || linkProps["aria-busy"]}
      aria-disabled={isDisabled || ariaDisabled}
      href={isDisabled ? undefined : href}
      onAuxClick={isDisabled ? handleClick : onAuxClick}
      onClick={handleClick}
      role={isDisabled ? "link" : role}
      tabIndex={disabled ? -1 : (tabIndex ?? (isDisabled ? 0 : undefined))}
    >
      {ripple}
      {icon && (
        <span {...buttonBem({ element: "icon" })} aria-hidden="true">
          {icon}
        </span>
      )}
      <WillEmphasize {...buttonBem({ element: "label" })}>{children}</WillEmphasize>
      {loading && (
        <CircularProgress
          {...buttonBem({ element: "progress" })}
          label={copy.loading}
          shape={loadingShape}
          track={false}
          aria-hidden="true"
        />
      )}
    </a>
  );
}

export const ExternalLinkButton = withTooltip(ExternalLinkButtonBase);

// createLink flattens host prop unions; retain the plain/rich tooltip contract.
type InternalLinkButtonComponent = <
  TRouter extends AnyRouter = RegisteredRouter,
  const TFrom extends string = string,
  const TTo extends string | undefined = undefined,
  const TMaskFrom extends string = TFrom,
  const TMaskTo extends string = "",
>(
  props: LinkComponentProps<typeof ExternalLinkButton, TRouter, TFrom, TTo, TMaskFrom, TMaskTo> &
    TooltipProps,
) => ReactElement;

export const InternalLinkButton: InternalLinkButtonComponent = createLink(ExternalLinkButton);
