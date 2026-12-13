import type { RoundedPolygon } from "@kyralabs/m3e-shapes";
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
import { useHapticFeedback } from "#/shared/lib/feedback/haptics";
import { useSoundEffect } from "#/shared/lib/feedback/sounds";

import { useCustomShape } from "./custom-shape";

const iconButtonBem = BEMHelper("icon-button");

export type IconButtonColor = "filled" | "tonal" | "outlined" | "standard";
export type IconButtonSize = "extra-small" | "small" | "medium" | "large" | "extra-large";
export type IconButtonShape = "round" | "square" | RoundedPolygon;
export type IconButtonWidth = "narrow" | "default" | "wide";

function getCustomShape(
  shape: IconButtonShape,
  pressedShape: RoundedPolygon | undefined,
  selectedShape: RoundedPolygon | undefined,
) {
  if (typeof shape !== "string") return shape;
  if (pressedShape || selectedShape) {
    throw new Error("pressedShape and selectedShape require a custom polygon shape");
  }
  return undefined;
}

export type IconButtonName =
  | { "aria-label": string; "aria-labelledby"?: string }
  | { "aria-label"?: string; "aria-labelledby": string }
  | {
      tooltip: string;
      tooltipAsLabel: true;
      "aria-label"?: string;
      "aria-labelledby"?: string;
    };

type NativeIconButtonProps = Omit<
  ComponentPropsWithRef<"button">,
  "aria-pressed" | "children" | "color"
>;

interface IconButtonAppearance {
  color?: IconButtonColor;
  icon: ReactNode;
  loading?: boolean;
  loadingShape?: CircularProgressProps["shape"];
  shape?: IconButtonShape;
  pressedShape?: RoundedPolygon;
  selectedShape?: RoundedPolygon;
  size?: IconButtonSize;
  width?: IconButtonWidth;
}

interface IconButtonOptions extends NativeIconButtonProps, IconButtonAppearance {
  selected?: boolean;
  selectionSound?: boolean;
}

type IconButtonBaseProps = IconButtonOptions & IconButtonName;

export type IconButtonProps = IconButtonBaseProps & TooltipProps;

interface ExternalLinkIconButtonOptions
  extends
    Omit<ComponentPropsWithRef<"a">, "aria-pressed" | "children" | "color">,
    IconButtonAppearance {
  disabled?: boolean;
}

type ExternalLinkIconButtonBaseProps = ExternalLinkIconButtonOptions & IconButtonName;

export type ExternalLinkIconButtonProps = ExternalLinkIconButtonBaseProps & TooltipProps;

function IconButtonBase({
  "aria-disabled": ariaDisabled,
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
  pressedShape,
  selected,
  selectionSound = true,
  selectedShape,
  shape = "round",
  size: sizeProp,
  title,
  type = "button",
  width = "default",
  style,
  ...buttonProps
}: IconButtonBaseProps) {
  const { size, groupPressed } = useButtonGroupItem(sizeProp, buttonProps.id);
  const playSoundEffect = useSoundEffect();
  const triggerHaptic = useHapticFeedback();
  const ariaDisabledState = ariaDisabled === true || ariaDisabled === "true";
  const customShape = getCustomShape(shape, pressedShape, selectedShape);
  const shaped = useCustomShape<HTMLButtonElement>({
    shape: customShape,
    pressedShape,
    selectedShape,
    selected: !!selected,
    unavailable: disabled || loading || ariaDisabledState,
    handlers: {
      onBlur,
      onKeyDown,
      onKeyUp,
      onPointerDown,
      onPointerLeave,
    },
  });
  const { handlers, ripple } = useRipple<HTMLButtonElement>({
    disabled: disabled || loading,
    "aria-disabled": ariaDisabled,
    ...shaped.handlers,
  });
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
      {...iconButtonBem({
        modifiers: [
          `color-${color}`,
          `shape-${typeof shape === "string" ? shape : "custom"}`,
          `size-${size}`,
          `width-${width}`,
          ...(groupPressed ? ["group-pressed"] : []),
          ...(loading ? ["loading"] : []),
        ],
        extra: className ?? "",
      })}
      disabled={disabled}
      style={{ ...style, ...(customShape && { "--icon-button-shape-clip": shaped.clip }) }}
      onClick={handleClick}
      title={title}
      type={type}
    >
      {shaped.surface}
      {ripple}
      <span {...iconButtonBem({ element: "icon" })} aria-hidden="true">
        {icon}
      </span>
      {loading && (
        <CircularProgress
          {...iconButtonBem({ element: "progress" })}
          label={copy.loading}
          shape={loadingShape}
          track={false}
          aria-hidden="true"
        />
      )}
    </button>
  );
}

export const IconButton = withTooltip(IconButtonBase);

function ExternalLinkIconButtonBase({
  "aria-disabled": ariaDisabled,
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
  pressedShape,
  role,
  shape = "round",
  selectedShape,
  size: sizeProp,
  tabIndex,
  width = "default",
  style,
  ...linkProps
}: ExternalLinkIconButtonBaseProps) {
  const { size, groupPressed } = useButtonGroupItem(sizeProp, linkProps.id);
  const isDisabled = disabled || ariaDisabled === true || ariaDisabled === "true" || loading;
  const customShape = getCustomShape(shape, pressedShape, selectedShape);
  const shaped = useCustomShape<HTMLAnchorElement>({
    shape: customShape,
    pressedShape,
    selectedShape,
    selected: linkProps["aria-current"] === "page",
    unavailable: isDisabled,
    handlers: {
      onBlur,
      onKeyDown,
      onKeyUp,
      onPointerDown,
      onPointerLeave,
    },
  });
  const { handlers, ripple } = useRipple<HTMLAnchorElement>({
    disabled: isDisabled,
    ...shaped.handlers,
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
      {...iconButtonBem({
        modifiers: [
          `color-${color}`,
          `shape-${typeof shape === "string" ? shape : "custom"}`,
          `size-${size}`,
          `width-${width}`,
          ...(groupPressed ? ["group-pressed"] : []),
          ...(loading ? ["loading"] : []),
        ],
        extra: className ?? "",
      })}
      aria-busy={loading || linkProps["aria-busy"]}
      aria-disabled={isDisabled || ariaDisabled}
      href={isDisabled ? undefined : href}
      style={{ ...style, ...(customShape && { "--icon-button-shape-clip": shaped.clip }) }}
      onAuxClick={isDisabled ? handleClick : onAuxClick}
      onClick={handleClick}
      role={isDisabled ? "link" : role}
      tabIndex={disabled ? -1 : (tabIndex ?? (isDisabled ? 0 : undefined))}
    >
      {shaped.surface}
      {ripple}
      <span {...iconButtonBem({ element: "icon" })} aria-hidden="true">
        {icon}
      </span>
      {loading && (
        <CircularProgress
          {...iconButtonBem({ element: "progress" })}
          label={copy.loading}
          shape={loadingShape}
          track={false}
          aria-hidden="true"
        />
      )}
    </a>
  );
}

export const ExternalLinkIconButton = withTooltip(ExternalLinkIconButtonBase);

// createLink flattens host prop unions; retain required names and tooltip constraints.
type InternalLinkIconButtonComponent = <
  TRouter extends AnyRouter = RegisteredRouter,
  const TFrom extends string = string,
  const TTo extends string | undefined = undefined,
  const TMaskFrom extends string = TFrom,
  const TMaskTo extends string = "",
>(
  props: LinkComponentProps<
    typeof ExternalLinkIconButton,
    TRouter,
    TFrom,
    TTo,
    TMaskFrom,
    TMaskTo
  > &
    IconButtonName &
    TooltipProps,
) => ReactElement;

export const InternalLinkIconButton: InternalLinkIconButtonComponent =
  createLink(ExternalLinkIconButton);
