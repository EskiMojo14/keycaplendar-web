import type { RoundedPolygon } from "@kyralabs/m3e-shapes";
import { createLink } from "@tanstack/react-router";
import type { ComponentPropsWithRef, MouseEventHandler, ReactNode } from "react";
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
  /**
   * Looks selected without being a toggle, for an action such as opening a dialog. Describe the state
   * it shows to assistive technology, such as with `aria-description`.
   */
  appearsSelected?: boolean;
  selectionSound?: boolean;
}

type IconButtonTooltipProps = Pick<TooltipProps, "tooltipOpts" | "popoverRef"> & {
  tooltip: string;
  tooltipAsLabel?: boolean;
};

export type IconButtonProps = IconButtonOptions & IconButtonTooltipProps;

interface ExternalLinkIconButtonOptions
  extends
    Omit<ComponentPropsWithRef<"a">, "aria-pressed" | "children" | "color">,
    IconButtonAppearance {
  disabled?: boolean;
}

export type ExternalLinkIconButtonProps = ExternalLinkIconButtonOptions & IconButtonTooltipProps;

function IconButtonBase({
  appearsSelected = false,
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
}: IconButtonOptions) {
  const { size, groupPressed } = useButtonGroupItem(sizeProp, buttonProps.id);
  const playSoundEffect = useSoundEffect();
  const triggerHaptic = useHapticFeedback();
  const ariaDisabledState = ariaDisabled === true || ariaDisabled === "true";
  const customShape = getCustomShape(shape, pressedShape, selectedShape);
  const shaped = useCustomShape<HTMLButtonElement>({
    shape: customShape,
    pressedShape,
    selectedShape,
    selected: selected || appearsSelected,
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
          ...(appearsSelected ? ["appears-selected"] : []),
        ],
        extra: className ?? "",
      })}
      disabled={disabled}
      style={{ ...style, ...(customShape && { "--_icon-button-shape-clip": shaped.clip }) }}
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

const IconButtonWithTooltip = withTooltip(IconButtonBase);

export function IconButton({ tooltip, tooltipAsLabel = true, ...props }: IconButtonProps) {
  if (typeof tooltip !== "string" || !tooltip.trim()) {
    throw new Error("Icon buttons require a non-empty tooltip");
  }
  if (!tooltipAsLabel && !props["aria-label"] && !props["aria-labelledby"]) {
    throw new Error("Icon buttons without a tooltip label require an accessible name");
  }
  // Other controls can reference this trigger as a label; ARIA does not follow
  // nested aria-labelledby references when computing their names.
  return (
    <IconButtonWithTooltip
      {...props}
      aria-label={tooltipAsLabel ? tooltip : props["aria-label"]}
      tooltip={tooltip}
      tooltipAsLabel={tooltipAsLabel}
    />
  );
}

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
}: ExternalLinkIconButtonOptions) {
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
      style={{ ...style, ...(customShape && { "--_icon-button-shape-clip": shaped.clip }) }}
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

const ExternalLinkIconButtonWithTooltip = withTooltip(ExternalLinkIconButtonBase);

export function ExternalLinkIconButton({
  tooltip,
  tooltipAsLabel = true,
  ...props
}: ExternalLinkIconButtonProps) {
  if (typeof tooltip !== "string" || !tooltip.trim()) {
    throw new Error("Icon buttons require a non-empty tooltip");
  }
  if (!tooltipAsLabel && !props["aria-label"] && !props["aria-labelledby"]) {
    throw new Error("Icon buttons without a tooltip label require an accessible name");
  }
  return (
    <ExternalLinkIconButtonWithTooltip
      {...props}
      aria-label={tooltipAsLabel ? tooltip : props["aria-label"]}
      tooltip={tooltip}
      tooltipAsLabel={tooltipAsLabel}
    />
  );
}

export const InternalLinkIconButton = createLink(ExternalLinkIconButton);
