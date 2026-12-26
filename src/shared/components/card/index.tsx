import { createLink } from "@tanstack/react-router";
import { createContext, useContext, useMemo, type ComponentPropsWithRef } from "react";
import BEMHelper from "react-bem-helper";

import { useRipple } from "#/shared/components/ripple";

const cardBem = BEMHelper("card");

interface CardContextValue {
  hasAction: boolean;
}

const CardContext = createContext<CardContextValue | null>(null);

export type CardVariant = "elevated" | "filled" | "outlined";

export interface CardProps extends ComponentPropsWithRef<"article"> {
  variant?: CardVariant;
  dragged?: boolean;
  /**
   * Whether the card holds a card action, so its other controls rise above that action. A prop
   * includes this in the server's HTML, and selecting those controls with `:has(.card__action)`
   * makes the browser restyle the page as unrelated elements change.
   */
  hasAction?: boolean;
}

export function Card({
  variant = "filled",
  dragged = false,
  hasAction = false,
  children,
  className,
  ...props
}: CardProps) {
  const context = useMemo(() => ({ hasAction }), [hasAction]);

  return (
    <CardContext value={context}>
      <article
        {...props}
        {...cardBem({
          modifiers: { [variant]: true, dragged, "has-action": hasAction },
          extra: className,
        })}
      >
        {children}
      </article>
    </CardContext>
  );
}

function useCardContext() {
  const context = useContext(CardContext);
  if (!context) throw new Error("Card content must be rendered inside a Card.");
  return context;
}

function useCardAction() {
  if (!useCardContext().hasAction) {
    throw new Error("Cards that hold a card action must set `hasAction`.");
  }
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
  useCardAction();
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
      ref={ref}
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
  useCardAction();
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
      ref={ref}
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
