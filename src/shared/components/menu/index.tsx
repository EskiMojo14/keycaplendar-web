import { createLink } from "@tanstack/react-router";
import type { AnyRouter, LinkComponentProps, RegisteredRouter } from "@tanstack/react-router";
import { createContext, useContext, useId, useRef, useState } from "react";
import type {
  ComponentPropsWithRef,
  KeyboardEventHandler,
  MouseEventHandler,
  ReactNode,
} from "react";
import { FocusScope, useFocusManager } from "react-aria/FocusScope";
import { useFilter } from "react-aria/useFilter";
import BEMHelper from "react-bem-helper";

import { useRipple } from "#/shared/components/ripple";
import { MdSymbol } from "#/shared/components/symbol";
import { WillEmphasize } from "#/shared/components/will-emphasize";
import { mergeRefs } from "#/shared/lib/merge-refs";
import { isPopoverOpen as isOpen } from "#/shared/lib/popover";

import { MenuSheet } from "./menu-sheet";
import type { MenuSheetOpenChange, MenuSheetTriggerProps } from "./menu-sheet";

export { MenuSheet };
export type { MenuSheetOpenChange, MenuSheetProps, MenuSheetTriggerProps } from "./menu-sheet";

const menuBem = BEMHelper("menu");
const itemBem = BEMHelper("menu-item");
const MenuContext = createContext<(() => void) | null>(null);

export interface MenuTriggerProps extends MenuSheetTriggerProps {
  "aria-haspopup": "menu";
}

export type MenuColor = "standard" | "vibrant";

export interface MenuProps extends Omit<
  ComponentPropsWithRef<"div">,
  "children" | "role" | "color"
> {
  trigger: (props: MenuTriggerProps) => ReactNode;
  children: ReactNode;
  align?: "start" | "end";
  color?: MenuColor;
}

export interface MenuGroupProps extends Omit<ComponentPropsWithRef<"div">, "role"> {
  label?: string;
}

interface MenuItemAppearance {
  children?: ReactNode;
  icon?: ReactNode;
  trailingIcon?: ReactNode;
  trailingText?: string;
}

export interface MenuItemProps
  extends Omit<ComponentPropsWithRef<"button">, "role" | "tabIndex">, MenuItemAppearance {
  /**
   * Makes the item a choice, shown with a selected container and a checkmark. Leave out for
   * items that only perform an action.
   */
  selected?: boolean;
  /** Whether the item is one of several exclusive choices, or can be chosen alongside others. */
  selection?: "single" | "multiple";
}

export interface ExternalLinkMenuItemProps
  extends Omit<ComponentPropsWithRef<"a">, "role" | "tabIndex">, MenuItemAppearance {
  disabled?: boolean;
}

type MenuActionElement = HTMLButtonElement | HTMLAnchorElement;

const menuItemSelector = '[role="menuitem"], [role="menuitemradio"], [role="menuitemcheckbox"]';

const blockActivation: MouseEventHandler<MenuActionElement> = (event) => {
  event.preventDefault();
  event.stopPropagation();
};

export function Menu(props: MenuProps) {
  return (
    <FocusScope>
      <CommandMenu {...props} />
    </FocusScope>
  );
}

function CommandMenu({
  trigger,
  children,
  align = "end",
  color = "standard",
  id: idProp,
  className,
  ref,
  onClick,
  onAuxClick,
  onKeyDown,
  onKeyDownCapture,
  onPointerDownCapture,
  onPointerMoveCapture,
  ...props
}: MenuProps) {
  const generatedId = useId();
  const id = idProp ?? generatedId;
  const triggerId = `${id}-trigger`;
  const menuRef = useRef<HTMLDivElement>(null);
  const groupRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const typeahead = useRef({ text: "", time: 0 });
  const [keyboardNavigation, setKeyboardNavigation] = useState(false);
  const focusManager = useFocusManager();
  const { startsWith } = useFilter({ sensitivity: "base" });

  function isMenuItem(element: Element) {
    return (
      element.matches(menuItemSelector) && element.closest('[role="menu"]') === groupRef.current
    );
  }

  const handleTriggerClick: MenuTriggerProps["onClick"] = (event) => {
    if (event.defaultPrevented) return;
    setKeyboardNavigation(event.detail === 0);
  };
  const handleTriggerKeyDown: MenuTriggerProps["onKeyDown"] = (event) => {
    if (event.defaultPrevented) return;
    setKeyboardNavigation(true);
    if (event.key === "Tab" && menuRef.current && isOpen(menuRef.current)) {
      menuRef.current.hidePopover();
      return;
    }
    if (!["ArrowDown", "ArrowUp"].includes(event.key)) return;
    if (event.currentTarget.matches(":disabled, [aria-disabled='true']")) return;
    event.preventDefault();
    if (menuRef.current && isOpen(menuRef.current)) {
      const options = { accept: isMenuItem };
      const item =
        event.key === "ArrowUp"
          ? focusManager?.focusLast(options)
          : focusManager?.focusFirst(options);
      if (!item) groupRef.current?.focus();
    } else {
      event.currentTarget.click();
    }
  };
  const handleSheetOpenChange = ({ open }: MenuSheetOpenChange) => {
    typeahead.current.text = "";
    if (open && !focusManager?.focusFirst({ accept: isMenuItem })) groupRef.current?.focus();
  };
  const handleKeyDown: KeyboardEventHandler<HTMLDivElement> = (event) => {
    onKeyDown?.(event);
    if (event.defaultPrevented) return;
    const menu = event.currentTarget;
    if (event.key === "Escape" || event.key === "Tab") {
      triggerRef.current?.focus();
      menu.hidePopover();
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
      }
      return;
    }
    const options = { accept: isMenuItem, wrap: true };
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (event.key === "ArrowDown") focusManager?.focusNext(options);
      else focusManager?.focusPrevious(options);
      return;
    }
    if (event.key === "Home" || event.key === "End") {
      event.preventDefault();
      if (event.key === "Home") focusManager?.focusFirst(options);
      else focusManager?.focusLast(options);
      return;
    }
    if (
      event.key.length !== 1 ||
      event.key === " " ||
      event.ctrlKey ||
      event.metaKey ||
      event.altKey ||
      event.nativeEvent.isComposing
    )
      return;
    const now = performance.now();
    const previous = typeahead.current;
    const key = event.key.toLocaleLowerCase();
    const prefix = now - previous.time < 500 ? previous.text : "";
    const text = prefix + key;
    typeahead.current = { text, time: now };
    const repeated = text === key.repeat(text.length);
    const search = repeated ? key : text;
    const matchesSearch = (item: Element) => {
      if (!isMenuItem(item)) return false;
      const label =
        item.getAttribute("aria-label") ??
        item.querySelector(".menu-item__label, .button__label")?.textContent ??
        "";
      return startsWith(label.trim(), search);
    };
    const current = menu.ownerDocument.activeElement;
    if (
      (prefix && !repeated && current && matchesSearch(current)) ||
      focusManager?.focusNext({ accept: matchesSearch, wrap: true })
    )
      event.preventDefault();
  };
  function closeMenu() {
    const menu = menuRef.current;
    if (!menu || !isOpen(menu)) return;
    // An action may deliberately move focus elsewhere (for example, into a dialog).
    if (menu.contains(document.activeElement)) triggerRef.current?.focus();
    menu.hidePopover();
  }
  const closeOnActivation: MouseEventHandler<HTMLDivElement> = (event) => {
    if (event.defaultPrevented || !(event.target instanceof Element)) return;
    const item = event.target.closest<MenuActionElement>(menuItemSelector);
    if (!item || item.matches(":disabled, [aria-disabled='true'], a:not([href])")) return;
    closeMenu();
  };
  const handleClick: MouseEventHandler<HTMLDivElement> = (event) => {
    onClick?.(event);
    closeOnActivation(event);
  };
  const handleAuxClick: MouseEventHandler<HTMLDivElement> = (event) => {
    onAuxClick?.(event);
    if (
      event.button === 1 &&
      event.target instanceof Element &&
      event.target.closest('a[role="menuitem"]')
    ) {
      closeOnActivation(event);
    }
  };

  return (
    <MenuContext.Provider value={closeMenu}>
      <MenuSheet
        {...props}
        align={align}
        closeOnEscape={false}
        className={
          menuBem({ modifiers: [align, `color-${color}`], extra: className ?? "" }).className
        }
        id={id}
        ref={mergeRefs(menuRef, ref)}
        triggerClassName="menu-trigger menu-sheet-trigger"
        triggerRef={triggerRef}
        onOpenChange={handleSheetOpenChange}
        onTriggerClick={handleTriggerClick}
        onTriggerKeyDown={handleTriggerKeyDown}
        data-keyboard-navigation={keyboardNavigation}
        onPointerDownCapture={(event) => {
          onPointerDownCapture?.(event);
          setKeyboardNavigation(false);
        }}
        onPointerMoveCapture={(event) => {
          onPointerMoveCapture?.(event);
          if (!event.defaultPrevented && event.pointerType === "mouse") {
            setKeyboardNavigation(false);
          }
        }}
        onKeyDownCapture={(event) => {
          onKeyDownCapture?.(event);
          if (!event.defaultPrevented) setKeyboardNavigation(true);
        }}
        onClick={handleClick}
        onAuxClick={handleAuxClick}
        onKeyDown={handleKeyDown}
        trigger={(triggerProps) => trigger({ ...triggerProps, "aria-haspopup": "menu" })}
      >
        <div
          {...menuBem({ element: "items" })}
          ref={groupRef}
          aria-label={props["aria-label"]}
          aria-labelledby={
            props["aria-label"] ? undefined : (props["aria-labelledby"] ?? triggerId)
          }
          role="menu"
          tabIndex={-1}
        >
          {children}
        </div>
      </MenuSheet>
    </MenuContext.Provider>
  );
}

interface MenuItemContentProps extends MenuItemAppearance {
  selected?: boolean;
}

function MenuItemContent({
  children,
  icon,
  trailingIcon,
  trailingText,
  selected,
}: MenuItemContentProps) {
  const selectable = selected !== undefined;
  return (
    <>
      <span
        {...itemBem({ element: "icon", modifiers: { checkmark: selectable && !icon } })}
        aria-hidden="true"
      >
        {selectable && (selected || !icon) ? <MdSymbol>check</MdSymbol> : icon}
      </span>
      <WillEmphasize {...itemBem({ element: "label" })}>{children}</WillEmphasize>
      {(trailingText || trailingIcon) && (
        <span {...itemBem({ element: "trailing" })} aria-hidden="true">
          {trailingText}
          {trailingIcon && <span {...itemBem({ element: "trailing-icon" })}>{trailingIcon}</span>}
        </span>
      )}
    </>
  );
}

export function MenuItem({
  children,
  className,
  icon,
  trailingIcon,
  trailingText,
  disabled,
  onClick,
  onAuxClick,
  onBlur,
  onKeyDown,
  onKeyUp,
  onPointerDown,
  onPointerLeave,
  onPointerMove,
  type = "button",
  selected,
  selection = "single",
  ...props
}: MenuItemProps) {
  const isDisabled =
    disabled || props["aria-disabled"] === true || props["aria-disabled"] === "true";
  const { handlers, ripple } = useRipple<HTMLButtonElement>({
    disabled: isDisabled,
    releaseOnBlur: true,
    "aria-disabled": props["aria-disabled"],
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
      {...itemBem({ extra: className ?? "" })}
      type={type}
      role={
        selected === undefined
          ? "menuitem"
          : selection === "single"
            ? "menuitemradio"
            : "menuitemcheckbox"
      }
      aria-checked={selected}
      aria-disabled={isDisabled || props["aria-disabled"]}
      tabIndex={-1}
      onClick={isDisabled ? blockActivation : onClick}
      onAuxClick={isDisabled ? blockActivation : onAuxClick}
      onPointerMove={(event) => {
        onPointerMove?.(event);
        if (!event.defaultPrevented && event.pointerType === "mouse") {
          event.currentTarget.focus({ preventScroll: true });
        }
      }}
    >
      {ripple}
      <MenuItemContent
        icon={icon}
        trailingIcon={trailingIcon}
        trailingText={trailingText}
        selected={selected}
      >
        {children}
      </MenuItemContent>
    </button>
  );
}

export function ExternalLinkMenuItem({
  children,
  className,
  icon,
  trailingIcon,
  trailingText,
  disabled,
  href,
  onClick,
  onAuxClick,
  onBlur,
  onKeyDown,
  onKeyUp,
  onPointerDown,
  onPointerLeave,
  onPointerMove,
  ...props
}: ExternalLinkMenuItemProps) {
  const isDisabled =
    disabled || props["aria-disabled"] === true || props["aria-disabled"] === "true";
  const { handlers, ripple } = useRipple<HTMLAnchorElement>({
    disabled: isDisabled,
    releaseOnBlur: true,
    onBlur,
    onKeyDown,
    onKeyUp,
    onPointerDown,
    onPointerLeave,
  });
  return (
    <a
      {...props}
      {...handlers}
      {...itemBem({ extra: className ?? "" })}
      role="menuitem"
      aria-disabled={isDisabled || props["aria-disabled"]}
      href={isDisabled ? undefined : href}
      tabIndex={-1}
      onKeyDown={(event) => {
        handlers.onKeyDown?.(event);
        if (
          event.defaultPrevented ||
          event.key !== " " ||
          event.altKey ||
          event.ctrlKey ||
          event.metaKey ||
          event.nativeEvent.isComposing
        )
          return;
        event.preventDefault();
        if (!event.repeat && !isDisabled && href) event.currentTarget.click();
      }}
      onClick={isDisabled ? blockActivation : onClick}
      onAuxClick={isDisabled ? blockActivation : onAuxClick}
      onPointerMove={(event) => {
        onPointerMove?.(event);
        if (!event.defaultPrevented && event.pointerType === "mouse") {
          event.currentTarget.focus({ preventScroll: true });
        }
      }}
    >
      {ripple}
      <MenuItemContent icon={icon} trailingIcon={trailingIcon} trailingText={trailingText}>
        {children}
      </MenuItemContent>
    </a>
  );
}

const RouterMenuItem = createLink(ExternalLinkMenuItem);

export function InternalLinkMenuItem<
  TRouter extends AnyRouter = RegisteredRouter,
  const TFrom extends string = string,
  const TTo extends string | undefined = undefined,
  const TMaskFrom extends string = TFrom,
  const TMaskTo extends string = "",
>(props: LinkComponentProps<typeof ExternalLinkMenuItem, TRouter, TFrom, TTo, TMaskFrom, TMaskTo>) {
  const closeMenu = useContext(MenuContext);
  const handleClick: MouseEventHandler<HTMLAnchorElement> = (event) => {
    props.onClick?.(event);
    // Router navigation prevents the native click; dismiss before that, but after user cancellation.
    if (!event.defaultPrevented) closeMenu?.();
  };
  const routedProps = { ...props };
  routedProps.onClick = handleClick;
  return <RouterMenuItem<TRouter, TFrom, TTo, TMaskFrom, TMaskTo> {...routedProps} />;
}

export function MenuDivider(props: ComponentPropsWithRef<"hr">) {
  return <hr {...props} {...menuBem({ element: "divider", extra: props.className ?? "" })} />;
}

export function MenuGroup({ children, className, label, ...props }: MenuGroupProps) {
  const generatedId = useId();
  const labelId = `${props.id ?? generatedId}-label`;
  return (
    <div
      {...props}
      {...menuBem({ element: "group", extra: className ?? "" })}
      // Command groups share a menu focusgroup; they aren't form fieldsets.
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
      role="group"
      aria-labelledby={label ? labelId : props["aria-labelledby"]}
    >
      {label && (
        <div {...menuBem({ element: "label" })} id={labelId}>
          {label}
        </div>
      )}
      {children}
    </div>
  );
}
