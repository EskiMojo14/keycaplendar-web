import { createLink } from "@tanstack/react-router";
import { createContext, useContext, useMemo, type ComponentPropsWithRef, type Ref } from "react";
import BEMHelper from "react-bem-helper";

import { useRipple } from "#/shared/components/ripple";
import { mergeRefs } from "#/shared/lib/merge-refs";

const cardBem = BEMHelper("card");
const CardContext = createContext(false);

export type CardVariant = "elevated" | "filled" | "outlined";

export interface CardProps extends ComponentPropsWithRef<"article"> {
  variant?: CardVariant;
  dragged?: boolean;
}

export function Card({
  variant = "filled",
  dragged = false,
  children,
  className,
  ...props
}: CardProps) {
  return (
    <CardContext value>
      <article
        {...props}
        {...cardBem({ modifiers: [variant, ...(dragged ? ["dragged"] : [])], extra: className })}
      >
        {children}
      </article>
    </CardContext>
  );
}

function useCardContext() {
  if (!useContext(CardContext)) {
    throw new Error("Card actions must be rendered inside a Card.");
  }
}

/**
 * Marks the card that holds the action, so its other controls can rise above it. Selecting them
 * with `:has(.card__action)` makes the browser restyle the page as unrelated elements change.
 */
function markCard(action: HTMLElement | null) {
  const card = action?.closest(".card");
  card?.setAttribute("data-has-action", "");
  return () => card?.removeAttribute("data-has-action");
}

function useCardAction<T extends HTMLElement>(ref: Ref<T> | undefined) {
  useCardContext();
  return useMemo(() => mergeRefs<T>(markCard, ref), [ref]);
}

export function CardPrimary({ className, ...props }: ComponentPropsWithRef<"div">) {
  useCardContext();

  return <div {...props} {...cardBem({ element: "primary", extra: className })} />;
}

export type CardActionProps = ComponentPropsWithRef<"button">;

export function CardAction({
  "aria-disabled": ariaDisabled,
  children,
  className,
  disabled,
  onBlur,
  onClick,
  onKeyDown,
  onKeyUp,
  onPointerDown,
  onPointerLeave,
  ref,
  type = "button",
  ...props
}: CardActionProps) {
  const actionRef = useCardAction(ref);
  const isDisabled = disabled || ariaDisabled === true || ariaDisabled === "true";
  const { handlers, ripple } = useRipple<HTMLButtonElement>({
    disabled: isDisabled,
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
      {...cardBem({ element: "action", extra: className })}
      ref={actionRef}
      disabled={disabled}
      aria-disabled={ariaDisabled}
      type={type}
      onClick={(event) => {
        if (isDisabled) {
          event.preventDefault();
          event.stopPropagation();
          return;
        }
        onClick?.(event);
      }}
    >
      {ripple}
      {children}
    </button>
  );
}

export interface ExternalLinkCardActionProps extends ComponentPropsWithRef<"a"> {
  disabled?: boolean;
}

export function ExternalLinkCardAction({
  "aria-disabled": ariaDisabled,
  children,
  className,
  disabled,
  href,
  onAuxClick,
  onBlur,
  onClick,
  onKeyDown,
  onKeyUp,
  onPointerDown,
  onPointerLeave,
  ref,
  role,
  tabIndex,
  ...props
}: ExternalLinkCardActionProps) {
  const actionRef = useCardAction(ref);
  const isDisabled = disabled || ariaDisabled === true || ariaDisabled === "true";
  const { handlers, ripple } = useRipple<HTMLAnchorElement>({
    disabled: isDisabled,
    onBlur,
    onKeyDown,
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
    <a
      {...props}
      {...handlers}
      {...cardBem({ element: "action", extra: className })}
      ref={actionRef}
      aria-disabled={isDisabled || ariaDisabled}
      href={isDisabled ? undefined : href}
      onAuxClick={isDisabled ? handleClick : onAuxClick}
      onClick={handleClick}
      role={isDisabled ? "link" : role}
      tabIndex={disabled ? -1 : (tabIndex ?? (isDisabled ? 0 : undefined))}
    >
      {ripple}
      {children}
    </a>
  );
}

export const InternalLinkCardAction = createLink(ExternalLinkCardAction);
