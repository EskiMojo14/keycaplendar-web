import { createLink } from "@tanstack/react-router";
import type { AnyRouter, LinkComponentProps, RegisteredRouter } from "@tanstack/react-router";
import { createContext, useContext, useEffect, useId, useRef, useState } from "react";
import type {
  ComponentPropsWithRef,
  KeyboardEventHandler,
  MouseEventHandler,
  ReactNode,
  Ref,
} from "react";
import BEMHelper from "react-bem-helper";

import { useRipple } from "#/shared/components/ripple";
import { mergeRefs } from "#/shared/lib/merge-refs";

const menuBem = BEMHelper("menu");
const itemBem = BEMHelper("menu-item");
const MenuContext = createContext<(() => void) | null>(null);

export interface MenuTriggerProps {
  id: string;
  ref: Ref<HTMLButtonElement>;
  className: string;
  type: "button";
  "aria-haspopup": "menu";
  "aria-expanded": boolean;
  "aria-controls": string;
  commandfor: string;
  command: "toggle-popover";
  onClick: MouseEventHandler<HTMLButtonElement>;
  onKeyDown: KeyboardEventHandler<HTMLButtonElement>;
}

export interface MenuProps extends Omit<ComponentPropsWithRef<"div">, "children" | "role"> {
  trigger: (props: MenuTriggerProps) => ReactNode;
  children: ReactNode;
  align?: "start" | "end";
}

interface MenuItemAppearance {
  children?: ReactNode;
  icon?: ReactNode;
  trailingText?: string;
}

export interface MenuItemProps
  extends Omit<ComponentPropsWithRef<"button">, "role" | "tabIndex">, MenuItemAppearance {}

export interface ExternalLinkMenuItemProps
  extends Omit<ComponentPropsWithRef<"a">, "role" | "tabIndex">, MenuItemAppearance {
  disabled?: boolean;
}

type MenuActionElement = HTMLButtonElement | HTMLAnchorElement;

function isOpen(menu: HTMLElement) {
  return (
    menu.classList.contains(":popover-open") ||
    (CSS.supports("selector(:popover-open)") && menu.matches(":popover-open"))
  );
}

function enabledItems(menu: HTMLElement) {
  const items = menu.querySelectorAll<MenuActionElement>(
    ".menu-item:not(:disabled, [aria-disabled='true'], [hidden], a:not([href]))",
  );
  return [...items].filter(
    (item) =>
      item.closest("[focusgroup]") === menu.firstElementChild && item.getClientRects().length,
  );
}

export function Menu({
  trigger,
  children,
  align = "start",
  id: idProp,
  className,
  ref,
  onClick,
  onAuxClick,
  onKeyDown,
  ...props
}: MenuProps) {
  const generatedId = useId();
  const id = idProp ?? generatedId;
  const triggerId = `${id}-trigger`;
  const menuRef = useRef<HTMLDivElement>(null);
  const groupRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const enterOnOpen = useRef<"first" | "last" | null>(null);
  const typeahead = useRef({ text: "", time: 0 });
  const [open, setOpen] = useState(false);

  function focusBoundary(boundary: "first" | "last") {
    const menu = menuRef.current;
    if (!menu) return;
    const items = enabledItems(menu);
    const item = boundary === "first" ? items[0] : items.at(-1);
    (item ?? groupRef.current)?.focus();
  }

  useEffect(() => {
    const menu = menuRef.current;
    const button = triggerRef.current;
    if (!menu || !button) return undefined;

    let disposed = false;
    async function loadSupport() {
      if (!("popover" in HTMLElement.prototype)) {
        await import("@oddbird/popover-polyfill");
      }
      if (button && !disposed && !("commandForElement" in HTMLButtonElement.prototype)) {
        button.setAttribute("popovertarget", id);
      }
    }
    void loadSupport().catch((error: unknown) => {
      console.error("Unable to load menu browser support.", error);
    });

    function positionFallback() {
      if (!menu || !button || !isOpen(menu) || CSS.supports("position-area: block-end")) return;
      const anchor = button.getBoundingClientRect();
      const popup = menu.getBoundingClientRect();
      const endAligned = (align === "end") !== (getComputedStyle(button).direction === "rtl");
      let left = endAligned ? anchor.right - popup.width : anchor.left;
      if (left < 8 || left + popup.width > window.innerWidth - 8) {
        left = endAligned ? anchor.left : anchor.right - popup.width;
      }
      let top = anchor.bottom + 4;
      if (top + popup.height > window.innerHeight - 8) top = anchor.top - popup.height - 4;
      menu.style.setProperty(
        "--menu-left",
        `${Math.max(8, Math.min(left, window.innerWidth - popup.width - 8))}px`,
      );
      menu.style.setProperty(
        "--menu-top",
        `${Math.max(8, Math.min(top, window.innerHeight - popup.height - 8))}px`,
      );
    }

    const toggle = () => {
      const opened = isOpen(menu);
      setOpen(opened);
      if (!opened) {
        enterOnOpen.current = null;
        typeahead.current.text = "";
        return;
      }
      positionFallback();
      const boundary = enterOnOpen.current;
      enterOnOpen.current = null;
      if (boundary) {
        const items = enabledItems(menu);
        const item = boundary === "first" ? items[0] : items.at(-1);
        (item ?? groupRef.current)?.focus();
      } else {
        button.focus({ preventScroll: true });
      }
    };
    const beforeToggle = (event: ToggleEvent) => {
      // Discrete exit transitions keep closed content rendered, but never interactive.
      menu.inert = event.newState === "closed";
    };
    const outsideFocus = (event: FocusEvent) => {
      if (
        event.target instanceof Node &&
        !menu.contains(event.target) &&
        !button.contains(event.target) &&
        isOpen(menu)
      ) {
        menu.hidePopover();
      }
    };
    const observer = new ResizeObserver(positionFallback);
    observer.observe(menu);
    observer.observe(button);
    menu.inert = !isOpen(menu);
    menu.addEventListener("beforetoggle", beforeToggle);
    menu.addEventListener("toggle", toggle);
    document.addEventListener("focusin", outsideFocus);
    document.addEventListener("scroll", positionFallback, true);
    window.addEventListener("resize", positionFallback);
    return () => {
      disposed = true;
      observer.disconnect();
      menu.removeEventListener("beforetoggle", beforeToggle);
      menu.removeEventListener("toggle", toggle);
      document.removeEventListener("focusin", outsideFocus);
      document.removeEventListener("scroll", positionFallback, true);
      window.removeEventListener("resize", positionFallback);
    };
  }, [align, id, menuRef, triggerRef, groupRef]);

  // Reapply after renders: a trigger with a tooltip also owns an anchor name.
  useEffect(() => {
    const button = triggerRef.current;
    const menu = menuRef.current;
    if (
      !button ||
      !menu ||
      (typeof ToggleEvent !== "undefined" && "source" in ToggleEvent.prototype)
    )
      return undefined;
    const previousAnchor = button.style.anchorName;
    const anchor = `--menu-${generatedId.replace(/[^a-zA-Z0-9_-]/g, "-")}`;
    button.style.anchorName =
      previousAnchor && previousAnchor !== "none" ? `${previousAnchor}, ${anchor}` : anchor;
    menu.style.positionAnchor = anchor;
    return () => {
      button.style.anchorName = previousAnchor;
    };
  });

  useEffect(() => {
    const menu = menuRef.current;
    const group = menu?.firstElementChild;
    if (!menu || !group || "focusGroup" in HTMLElement.prototype) return;
    for (const item of menu.querySelectorAll<MenuActionElement>(".menu-item")) {
      item.tabIndex = -1;
    }
  });

  const handleTriggerClick: MenuTriggerProps["onClick"] = (event) => {
    if (!event.defaultPrevented && event.detail === 0) enterOnOpen.current ??= "first";
  };
  const handleTriggerKeyDown: MenuTriggerProps["onKeyDown"] = (event) => {
    if (event.defaultPrevented) return;
    if (event.key === "Tab" && menuRef.current && isOpen(menuRef.current)) {
      enterOnOpen.current = null;
      menuRef.current.hidePopover();
      return;
    }
    if (!["ArrowDown", "ArrowUp"].includes(event.key)) return;
    if (event.currentTarget.matches(":disabled, [aria-disabled='true']")) return;
    event.preventDefault();
    const boundary = event.key === "ArrowUp" ? "last" : "first";
    if (menuRef.current && isOpen(menuRef.current)) {
      focusBoundary(boundary);
    } else {
      enterOnOpen.current = boundary;
      event.currentTarget.click();
    }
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
    const items = enabledItems(menu);
    if (!items.length) return;
    const current = items.findIndex((item) => item === document.activeElement);
    if (current < 0 && ["ArrowDown", "ArrowUp"].includes(event.key)) {
      event.preventDefault();
      focusBoundary(event.key === "ArrowUp" ? "last" : "first");
      return;
    }
    if (
      ["Home", "End"].includes(event.key) ||
      (!("focusGroup" in HTMLElement.prototype) && ["ArrowDown", "ArrowUp"].includes(event.key))
    ) {
      event.preventDefault();
      const next =
        event.key === "Home"
          ? 0
          : event.key === "End"
            ? items.length - 1
            : (current + (event.key === "ArrowUp" ? -1 : 1) + items.length) % items.length;
      items[next]?.focus();
      return;
    }
    if (
      event.key.length !== 1 ||
      event.key === " " ||
      event.ctrlKey ||
      event.metaKey ||
      event.altKey
    )
      return;
    const now = performance.now();
    const previous = typeahead.current;
    const text = (now - previous.time < 500 ? previous.text : "") + event.key.toLocaleLowerCase();
    typeahead.current = { text, time: now };
    const repeated = text === event.key.toLocaleLowerCase().repeat(text.length);
    const search = repeated ? event.key.toLocaleLowerCase() : text;
    const start = previous.text && now - previous.time < 500 && !repeated ? 0 : 1;
    for (let offset = start; offset < items.length + start; offset++) {
      const item = items[(current + offset) % items.length];
      const label =
        item?.getAttribute("aria-label") ??
        item?.querySelector(".menu-item__label")?.textContent ??
        "";
      if (label.trim().toLocaleLowerCase().startsWith(search)) {
        event.preventDefault();
        item?.focus();
        break;
      }
    }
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
    const item = event.target.closest<MenuActionElement>(".menu-item");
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
      event.target.closest("a.menu-item")
    ) {
      closeOnActivation(event);
    }
  };

  return (
    <MenuContext.Provider value={closeMenu}>
      {trigger({
        id: triggerId,
        ref: triggerRef,
        className: "menu-trigger",
        type: "button",
        "aria-haspopup": "menu",
        "aria-expanded": open,
        "aria-controls": id,
        commandfor: id,
        command: "toggle-popover",
        onClick: handleTriggerClick,
        onKeyDown: handleTriggerKeyDown,
      })}
      {/* Delegated menu interaction; roles belong to the nested focusgroup. */}
      {/* oxlint-disable-next-line jsx-a11y/no-static-element-interactions */}
      <div
        {...props}
        {...menuBem({ modifiers: [align], extra: className ?? "" })}
        id={id}
        ref={mergeRefs(menuRef, ref)}
        popover="auto"
        onClick={handleClick}
        onAuxClick={handleAuxClick}
        onKeyDown={handleKeyDown}
      >
        <div
          {...menuBem({ element: "items" })}
          ref={groupRef}
          {...{ focusgroup: "menu nomemory" }}
          aria-label={props["aria-label"]}
          aria-labelledby={
            props["aria-label"] ? undefined : (props["aria-labelledby"] ?? triggerId)
          }
          role="menu"
          tabIndex={-1}
        >
          {children}
        </div>
      </div>
    </MenuContext.Provider>
  );
}

function MenuItemContent({ children, icon, trailingText }: MenuItemAppearance) {
  return (
    <>
      <span {...itemBem({ element: "icon" })} aria-hidden="true">
        {icon}
      </span>
      <span {...itemBem({ element: "label" })}>{children}</span>
      {trailingText && (
        <span {...itemBem({ element: "trailing" })} aria-hidden="true">
          {trailingText}
        </span>
      )}
    </>
  );
}

export function MenuItem({
  children,
  className,
  icon,
  trailingText,
  disabled,
  onClick,
  onBlur,
  onKeyDown,
  onKeyUp,
  onPointerDown,
  onPointerLeave,
  onPointerMove,
  type = "button",
  ...props
}: MenuItemProps) {
  const isDisabled =
    disabled || props["aria-disabled"] === true || props["aria-disabled"] === "true";
  const { handlers, ripple } = useRipple<HTMLButtonElement>({
    disabled: isDisabled,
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
      role="menuitem"
      disabled={isDisabled}
      onClick={(event) => {
        if (props["aria-disabled"] === true || props["aria-disabled"] === "true") {
          event.preventDefault();
          return;
        }
        onClick?.(event);
      }}
      onPointerMove={(event) => {
        onPointerMove?.(event);
        if (
          !event.defaultPrevented &&
          event.pointerType === "mouse" &&
          !isDisabled &&
          !event.currentTarget.matches("[aria-disabled='true']")
        ) {
          event.currentTarget.focus({ preventScroll: true });
        }
      }}
    >
      {ripple}
      <MenuItemContent icon={icon} trailingText={trailingText}>
        {children}
      </MenuItemContent>
    </button>
  );
}

export function ExternalLinkMenuItem({
  children,
  className,
  icon,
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
      {...props}
      {...handlers}
      {...itemBem({ extra: className ?? "" })}
      role="menuitem"
      aria-disabled={isDisabled || props["aria-disabled"]}
      href={isDisabled ? undefined : href}
      tabIndex={isDisabled ? undefined : 0}
      onClick={handleClick}
      onAuxClick={isDisabled ? handleClick : onAuxClick}
      onPointerMove={(event) => {
        onPointerMove?.(event);
        if (!event.defaultPrevented && event.pointerType === "mouse" && !isDisabled) {
          event.currentTarget.focus({ preventScroll: true });
        }
      }}
    >
      {ripple}
      <MenuItemContent icon={icon} trailingText={trailingText}>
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
