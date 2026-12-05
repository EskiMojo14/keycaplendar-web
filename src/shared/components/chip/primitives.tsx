import type { ComponentPropsWithRef, KeyboardEvent, ReactNode } from "react";
import BEMHelper from "react-bem-helper";

import { useRipple } from "#/shared/components/ripple";
import { MdSymbol } from "#/shared/components/symbol";
import { WillEmphasize } from "#/shared/components/will-emphasize";
import { useHapticFeedback, type TriggerHaptic } from "#/shared/lib/feedback/haptics";
import { useSoundEffect, type PlaySoundEffect } from "#/shared/lib/feedback/sounds";

const chipBem = BEMHelper("chip");

export type ChipRemoval =
  | { onRemove?: never; removeLabel?: never }
  | { onRemove: () => void; removeLabel: string };

export type NativeChipButtonProps = Omit<
  ComponentPropsWithRef<"button">,
  "aria-pressed" | "children"
>;

export type NativeChipLinkProps = Omit<ComponentPropsWithRef<"a">, "aria-pressed" | "children"> & {
  disabled?: boolean;
};

interface ChipContentProps {
  children: ReactNode;
  icon?: ReactNode;
  avatar?: ReactNode;
  trailingIcon?: ReactNode;
}

function ChipContent({ children, icon, avatar, trailingIcon }: ChipContentProps) {
  return (
    <>
      {avatar ? (
        <span {...chipBem({ element: "avatar" })} aria-hidden="true">
          {avatar}
        </span>
      ) : (
        icon && (
          <span {...chipBem({ element: "icon" })} aria-hidden="true">
            {icon}
          </span>
        )
      )}
      <WillEmphasize {...chipBem({ element: "label" })}>{children}</WillEmphasize>
      {trailingIcon && (
        <span {...chipBem({ element: "icon", modifiers: "trailing" })} aria-hidden="true">
          {trailingIcon}
        </span>
      )}
    </>
  );
}

function chipActions(control: HTMLElement) {
  const container = control.closest(".chip")?.parentElement;
  if (!container) return [];

  const actions = container.querySelectorAll<HTMLElement>(
    ":scope > .chip > :is(.chip__action, .chip__remove)",
  );
  return [...actions].filter(
    (action) =>
      action === control ||
      (!action.matches(":disabled, [aria-disabled='true'], a:not([href]):not([tabindex])") &&
        action.tabIndex >= 0 &&
        !action.closest("[hidden], [inert]") &&
        action.getClientRects().length > 0),
  );
}

function removeChip(
  control: HTMLElement,
  onRemove: () => void,
  playSoundEffect: PlaySoundEffect,
  triggerHaptic: TriggerHaptic,
) {
  const chip = control.closest(".chip");
  const actions = chipActions(control);
  const index = actions.indexOf(control);
  const next = actions.slice(index + 1).find((action) => !chip?.contains(action));
  const previous = actions
    .slice(0, index)
    .findLast((action) => action.matches(".chip__action") && !chip?.contains(action));

  if (chip?.contains(control.ownerDocument.activeElement)) {
    (next ?? previous)?.focus();
  }
  triggerHaptic("light");
  playSoundEffect("remove");
  onRemove();
}

function handleChipKeyDown(
  event: KeyboardEvent<HTMLElement>,
  playSoundEffect: PlaySoundEffect,
  triggerHaptic: TriggerHaptic,
  onRemove?: () => void,
) {
  if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) {
    return;
  }

  if (onRemove && (event.key === "Backspace" || event.key === "Delete")) {
    event.preventDefault();
    removeChip(event.currentTarget, onRemove, playSoundEffect, triggerHaptic);
    return;
  }

  const isRtl = getComputedStyle(event.currentTarget).direction === "rtl";
  let step = 0;
  if (event.key === "ArrowRight") step = isRtl ? -1 : 1;
  if (event.key === "ArrowLeft") step = isRtl ? 1 : -1;
  if (!step && event.key !== "Home" && event.key !== "End") return;

  const actions = chipActions(event.currentTarget);
  const index = actions.indexOf(event.currentTarget);
  if (index < 0 || actions.length < 2) return;

  let nextIndex = (index + step + actions.length) % actions.length;
  if (event.key === "Home") nextIndex = 0;
  if (event.key === "End") nextIndex = actions.length - 1;
  event.preventDefault();
  actions[nextIndex]?.focus();
}

interface ChipRemoveProps {
  disabled?: boolean;
  ariaDisabled: boolean;
  onRemove: () => void;
  removeLabel: string;
}

function ChipRemove({ disabled, ariaDisabled, onRemove, removeLabel }: ChipRemoveProps) {
  const playSoundEffect = useSoundEffect();
  const triggerHaptic = useHapticFeedback();
  const { handlers, ripple } = useRipple<HTMLButtonElement>({
    disabled,
    "aria-disabled": ariaDisabled,
    onKeyDown: (event) => {
      handleChipKeyDown(
        event,
        playSoundEffect,
        triggerHaptic,
        disabled || ariaDisabled ? undefined : onRemove,
      );
    },
  });

  return (
    <button
      {...handlers}
      {...chipBem({ element: "remove" })}
      type="button"
      disabled={disabled}
      aria-disabled={ariaDisabled || undefined}
      aria-label={removeLabel}
      onClick={(event) => {
        if (disabled || ariaDisabled) {
          event.preventDefault();
          event.stopPropagation();
          return;
        }
        removeChip(event.currentTarget, onRemove, playSoundEffect, triggerHaptic);
      }}
    >
      {ripple}
      <span {...chipBem({ element: "icon", modifiers: "trailing" })} aria-hidden="true">
        <MdSymbol>close</MdSymbol>
      </span>
    </button>
  );
}

interface ChipSurfaceProps extends ChipContentProps {
  variant: "assist" | "filter" | "input" | "suggestion";
  selected?: boolean;
  dir?: string;
  elevated?: boolean;
  disabled?: boolean;
  ariaDisabled: boolean;
  onRemove?: () => void;
  removeLabel?: string;
}

function ChipSurface({
  children,
  dir,
  variant,
  elevated,
  selected,
  disabled,
  ariaDisabled,
  icon,
  avatar,
  trailingIcon,
  onRemove,
  removeLabel,
}: ChipSurfaceProps) {
  const modifiers = [
    `variant-${variant}`,
    ...(elevated ? ["elevated"] : []),
    ...(selected ? ["selected"] : []),
    ...(disabled || ariaDisabled ? ["disabled"] : []),
    ...(icon ? ["with-icon"] : []),
    ...(avatar ? ["with-avatar"] : []),
    ...(trailingIcon ? ["with-trailing-icon"] : []),
    ...(onRemove ? ["removable"] : []),
  ];

  return (
    <span {...chipBem({ modifiers })} dir={dir}>
      {children}
      {onRemove && removeLabel !== undefined && (
        <ChipRemove
          disabled={disabled}
          ariaDisabled={ariaDisabled}
          onRemove={onRemove}
          removeLabel={removeLabel}
        />
      )}
    </span>
  );
}

type ChipButtonProps = NativeChipButtonProps & Omit<ChipSurfaceProps, "ariaDisabled">;

export function ChipButton({
  "aria-disabled": ariaDisabled,
  children,
  className,
  style,
  dir,
  variant,
  elevated,
  disabled,
  icon,
  avatar,
  trailingIcon,
  selected,
  onRemove,
  removeLabel,
  onBlur,
  onClick,
  onKeyDown,
  onKeyUp,
  onPointerDown,
  onPointerLeave,
  type = "button",
  ...buttonProps
}: ChipButtonProps) {
  const ariaDisabledState = ariaDisabled === true || ariaDisabled === "true";
  const isDisabled = disabled || ariaDisabledState;
  const appearance = { variant, selected: selected === true, icon, avatar, trailingIcon };
  const playSoundEffect = useSoundEffect();
  const triggerHaptic = useHapticFeedback();
  const { handlers, ripple } = useRipple<HTMLButtonElement>({
    disabled: isDisabled,
    onBlur,
    onKeyDown: (event) => {
      onKeyDown?.(event);
      handleChipKeyDown(event, playSoundEffect, triggerHaptic, isDisabled ? undefined : onRemove);
    },
    onKeyUp,
    onPointerDown,
    onPointerLeave,
  });

  return (
    <ChipSurface
      {...appearance}
      dir={dir}
      elevated={elevated}
      disabled={disabled}
      ariaDisabled={ariaDisabledState}
      onRemove={onRemove}
      removeLabel={removeLabel}
    >
      <button
        {...buttonProps}
        {...handlers}
        {...chipBem({ element: "action", extra: className ?? "" })}
        style={style}
        dir={dir}
        disabled={disabled}
        aria-disabled={ariaDisabled}
        aria-pressed={selected}
        type={type}
        onClick={(event) => {
          if (isDisabled) {
            event.preventDefault();
            event.stopPropagation();
            return;
          }
          onClick?.(event);
          if (selected === undefined || event.defaultPrevented) return;
          triggerHaptic("selection");
          playSoundEffect(selected ? "toggleOff" : "toggleOn");
        }}
      >
        {ripple}
        <ChipContent {...appearance}>{children}</ChipContent>
      </button>
    </ChipSurface>
  );
}

type ChipLinkProps = NativeChipLinkProps & Omit<ChipSurfaceProps, "ariaDisabled">;

export function ChipLink({
  "aria-disabled": ariaDisabled,
  "aria-current": ariaCurrent,
  children,
  className,
  style,
  dir,
  variant,
  selected,
  elevated,
  disabled,
  href,
  icon,
  avatar,
  trailingIcon,
  onRemove,
  removeLabel,
  onAuxClick,
  onBlur,
  onClick,
  onKeyDown,
  onKeyUp,
  onPointerDown,
  onPointerLeave,
  role,
  tabIndex,
  ...linkProps
}: ChipLinkProps) {
  const ariaDisabledState = ariaDisabled === true || ariaDisabled === "true";
  const isDisabled = disabled || ariaDisabledState;
  const appearance = {
    variant,
    selected,
    icon,
    avatar,
    trailingIcon,
  };
  const playSoundEffect = useSoundEffect();
  const triggerHaptic = useHapticFeedback();
  const { handlers, ripple } = useRipple<HTMLAnchorElement>({
    disabled: isDisabled,
    onBlur,
    onKeyDown: (event) => {
      onKeyDown?.(event);
      handleChipKeyDown(event, playSoundEffect, triggerHaptic, isDisabled ? undefined : onRemove);
    },
    onKeyUp,
    onPointerDown,
    onPointerLeave,
  });
  const handleClick: ComponentPropsWithRef<"a">["onClick"] = (event) => {
    if (isDisabled) {
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    onClick?.(event);
  };

  return (
    <ChipSurface
      {...appearance}
      dir={dir}
      elevated={elevated}
      disabled={disabled}
      ariaDisabled={ariaDisabledState}
      onRemove={onRemove}
      removeLabel={removeLabel}
    >
      <a
        {...linkProps}
        {...handlers}
        {...chipBem({ element: "action", extra: className ?? "" })}
        style={style}
        dir={dir}
        aria-current={ariaCurrent}
        aria-disabled={isDisabled || ariaDisabled}
        href={isDisabled ? undefined : href}
        onAuxClick={isDisabled ? handleClick : onAuxClick}
        onClick={handleClick}
        role={isDisabled ? "link" : role}
        tabIndex={disabled ? -1 : (tabIndex ?? (isDisabled ? 0 : undefined))}
      >
        {ripple}
        <ChipContent {...appearance}>{children}</ChipContent>
      </a>
    </ChipSurface>
  );
}
