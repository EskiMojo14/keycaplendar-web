import { createLink } from "@tanstack/react-router";
import {
  createContext,
  useContext,
  useLayoutEffect,
  useRef,
  type ComponentPropsWithRef,
  type HTMLAttributes,
  type KeyboardEvent,
  type ReactNode,
  type Ref,
} from "react";
import BEMHelper from "react-bem-helper";

import { useRipple } from "#/shared/components/ripple";
import { MdSymbol } from "#/shared/components/symbol";

const listBem = BEMHelper("list");
const itemBem = BEMHelper("list-item");
const expandableBem = BEMHelper("list-expandable");

type SelectionMode = "single" | "multiple";

const SelectionContext = createContext<SelectionMode | null>(null);

export type ListProps = Omit<HTMLAttributes<HTMLElement>, "color"> & {
  variant?: "standard" | "segmented";
  selectionMode?: SelectionMode;
  ref?: Ref<HTMLUListElement | HTMLDivElement>;
  /** Enable arrow-key navigation for rows containing actions. */
  keyboardNavigation?: boolean;
};

const focusableSelector =
  'button:not(:disabled), a[href], a[role="link"][aria-disabled="true"]:not([data-list-disabled]), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [role="option"]:not([aria-disabled="true"])';

function listControls(list: HTMLElement) {
  return [...list.querySelectorAll<HTMLElement>(focusableSelector)].filter(
    (element) =>
      element.closest("[data-list-root], .list-expandable__details") === list &&
      !element.closest("[hidden], [inert]") &&
      (element.hasAttribute("data-list-roving") ||
        element.getAttribute("tabindex") !== "-1" ||
        element.getAttribute("role") === "option") &&
      element.getClientRects().length > 0,
  );
}

function isInSameRadioGroup(control: HTMLElement, other: HTMLElement | undefined) {
  return (
    control instanceof HTMLInputElement &&
    control.type === "radio" &&
    Boolean(control.name) &&
    other instanceof HTMLInputElement &&
    other.type === "radio" &&
    other.name === control.name &&
    other.form === control.form
  );
}

function setTabStop(controls: Array<HTMLElement>, active: HTMLElement | undefined) {
  for (const control of controls) {
    control.dataset.listRoving = "";
    // Let the browser choose the checked radio when Tab enters the active group.
    control.tabIndex = control === active || isInSameRadioGroup(control, active) ? 0 : -1;
  }
}

export function List({
  variant = "segmented",
  selectionMode,
  keyboardNavigation = false,
  className,
  children,
  onFocus,
  onKeyDown,
  ref,
  ...props
}: ListProps) {
  const rootRef = useRef<HTMLUListElement | HTMLDivElement>(null);
  const typeahead = useRef({ text: "", time: 0 });
  const interactive = Boolean(selectionMode || keyboardNavigation);

  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!interactive || !root) return undefined;
    const originalTabIndexes = new Map<HTMLElement, string | null>();

    function syncTabStop() {
      if (!root) return;
      const controls = listControls(root);
      for (const control of controls) {
        if (!originalTabIndexes.has(control))
          originalTabIndexes.set(control, control.getAttribute("tabindex"));
      }
      const focused = controls.find((control) => control === document.activeElement);
      const selected = controls.find((control) => control.getAttribute("aria-selected") === "true");
      const existing = controls.find((control) => control.tabIndex === 0);
      setTabStop(controls, focused ?? selected ?? existing ?? controls[0]);
    }

    syncTabStop();
    const observer = new MutationObserver(syncTabStop);
    observer.observe(root, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ["disabled", "aria-disabled", "hidden", "inert", "aria-selected"],
    });
    return () => {
      observer.disconnect();
      for (const [control, tabIndex] of originalTabIndexes) {
        delete control.dataset.listRoving;
        if (tabIndex === null) control.removeAttribute("tabindex");
        else control.setAttribute("tabindex", tabIndex);
      }
    };
  }, [interactive]);

  function handleKeyDown(event: KeyboardEvent<HTMLElement>) {
    onKeyDown?.(event);
    if (event.defaultPrevented || !interactive) return;
    const controls = listControls(event.currentTarget);
    if (!(event.target instanceof HTMLElement)) return;
    const current = controls.indexOf(event.target);
    if (current < 0) return;
    if (
      event.target instanceof HTMLTextAreaElement ||
      event.target instanceof HTMLSelectElement ||
      (event.target instanceof HTMLInputElement && event.target.type !== "checkbox")
    )
      return;

    let next = -1;
    if (event.key === "ArrowDown" || event.key === "ArrowRight")
      next = (current + 1) % controls.length;
    if (event.key === "ArrowUp" || event.key === "ArrowLeft")
      next = (current - 1 + controls.length) % controls.length;
    if (event.key === "Home") next = 0;
    if (event.key === "End") next = controls.length - 1;
    if (
      selectionMode &&
      event.key.length === 1 &&
      event.key !== " " &&
      !event.ctrlKey &&
      !event.altKey &&
      !event.metaKey
    ) {
      const now = Date.now();
      const prefix = now - typeahead.current.time < 500 ? typeahead.current.text : "";
      typeahead.current = { text: prefix + event.key.toLocaleLowerCase(), time: now };
      next = controls.findIndex((control) =>
        (
          control.getAttribute("data-list-text") ??
          control.querySelector(".list-item__headline")?.textContent ??
          control.textContent
        )
          ?.trim()
          .toLocaleLowerCase()
          .startsWith(typeahead.current.text),
      );
    }
    if (next >= 0) {
      event.preventDefault();
      const target = controls[next];
      const checkedRadio = controls.find(
        (control) =>
          control instanceof HTMLInputElement &&
          control.checked &&
          isInSameRadioGroup(control, target),
      );
      const nextControl = checkedRadio ?? target;
      setTabStop(controls, nextControl);
      nextControl?.focus();
    }
  }

  const sharedProps = {
    ...props,
    ...listBem({ modifiers: variant, extra: className }),
    "data-list-root": "",
    onFocus: (event: React.FocusEvent<HTMLElement>) => {
      onFocus?.(event);
      if (!interactive) return;
      const controls = listControls(event.currentTarget);
      if (event.target instanceof HTMLElement && controls.includes(event.target))
        setTabStop(controls, event.target);
    },
    onKeyDown: handleKeyDown,
  };

  if (selectionMode) {
    return (
      <SelectionContext value={selectionMode}>
        <div
          {...sharedProps}
          ref={(node) => {
            rootRef.current = node;
            if (typeof ref === "function") ref(node);
            else if (ref) ref.current = node;
          }}
          // A native select cannot render the expressive list's custom slots.
          // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
          role="listbox"
          aria-multiselectable={selectionMode === "multiple" || undefined}
        >
          {children}
        </div>
      </SelectionContext>
    );
  }

  return (
    <ul
      {...sharedProps}
      // Safari drops list semantics when list-style is removed.
      // oxlint-disable-next-line jsx-a11y/no-redundant-roles
      role="list"
      ref={(node) => {
        rootRef.current = node;
        if (typeof ref === "function") ref(node);
        else if (ref) ref.current = node;
      }}
    >
      {children}
    </ul>
  );
}

interface ItemContent {
  children: ReactNode;
  leading?: ReactNode;
  trailing?: ReactNode;
  overline?: ReactNode;
  supporting?: ReactNode;
  threeLine?: boolean;
}

function ItemContents({ children, leading, trailing, overline, supporting }: ItemContent) {
  return (
    <>
      {leading && <span {...itemBem({ element: "leading" })}>{leading}</span>}
      <span {...itemBem({ element: "content" })}>
        {overline && <span {...itemBem({ element: "overline" })}>{overline}</span>}
        <span {...itemBem({ element: "headline" })}>{children}</span>
        {supporting && <span {...itemBem({ element: "supporting" })}>{supporting}</span>}
      </span>
      {trailing && <span {...itemBem({ element: "trailing" })}>{trailing}</span>}
    </>
  );
}

export interface ListItemProps extends Omit<ComponentPropsWithRef<"li">, "children">, ItemContent {}

export function ListItem({ className, threeLine, overline, supporting, ...props }: ListItemProps) {
  const { children, leading, trailing, ...elementProps } = props;
  return (
    <li
      {...elementProps}
      {...itemBem({
        modifiers: [
          threeLine || (overline && supporting)
            ? "three-line"
            : supporting || overline
              ? "two-line"
              : "",
        ],
        extra: className,
      })}
    >
      <ItemContents
        leading={leading}
        trailing={trailing}
        overline={overline}
        supporting={supporting}
      >
        {children}
      </ItemContents>
    </li>
  );
}

export interface ExpandableListItemProps extends Omit<
  ComponentPropsWithRef<"details">,
  "children"
> {
  headline: ReactNode;
  children: ReactNode;
  leading?: ReactNode;
  overline?: ReactNode;
  supporting?: ReactNode;
  threeLine?: boolean;
}

export function ExpandableListItem({
  headline,
  children,
  leading,
  overline,
  supporting,
  threeLine,
  className,
  onToggle,
  ...props
}: ExpandableListItemProps) {
  const selection = useContext(SelectionContext);
  if (selection) throw new Error("ExpandableListItem cannot be used in a selection List.");
  const { handlers, ripple } = useRipple<HTMLElement>();

  return (
    <li {...expandableBem({ extra: className })}>
      <details
        {...props}
        {...expandableBem({ element: "details" })}
        onToggle={(event) => {
          const details = event.currentTarget;
          if (
            event.target === details &&
            !details.open &&
            details.contains(details.ownerDocument.activeElement)
          )
            details.querySelector<HTMLElement>(":scope > summary")?.focus();
          onToggle?.(event);
        }}
      >
        <summary
          {...handlers}
          {...itemBem({
            modifiers: [
              "expand-trigger",
              threeLine || (overline && supporting)
                ? "three-line"
                : supporting || overline
                  ? "two-line"
                  : "",
            ],
          })}
        >
          {ripple}
          <ItemContents
            leading={leading}
            overline={overline}
            supporting={supporting}
            trailing={
              <span {...expandableBem({ element: "indicator" })}>
                <MdSymbol size={20}>expand_more</MdSymbol>
              </span>
            }
          >
            {headline}
          </ItemContents>
        </summary>
        <div {...expandableBem({ element: "content" })}>{children}</div>
      </details>
    </li>
  );
}

export type ListItemLabelProps = Omit<ComponentPropsWithRef<"label">, "htmlFor"> & {
  htmlFor: string;
};

export function ListItemLabel({ className, htmlFor, ...props }: ListItemLabelProps) {
  return (
    <label {...props} {...itemBem({ element: "label", extra: className })} htmlFor={htmlFor} />
  );
}

export type ListItemActionProps = ComponentPropsWithRef<"button">;

export function ListItemAction({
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
  type = "button",
  ...props
}: ListItemActionProps) {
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
      {...itemBem({ element: "action", extra: className })}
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

export interface ExternalLinkListItemActionProps extends ComponentPropsWithRef<"a"> {
  disabled?: boolean;
}

export function ExternalLinkListItemAction({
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
  role,
  tabIndex,
  ...props
}: ExternalLinkListItemActionProps) {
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
      {...itemBem({ element: "action", extra: className })}
      aria-disabled={isDisabled || ariaDisabled}
      data-list-disabled={disabled || undefined}
      href={isDisabled ? undefined : href}
      role={isDisabled ? "link" : role}
      tabIndex={disabled ? -1 : (tabIndex ?? (isDisabled ? 0 : undefined))}
      onAuxClick={isDisabled ? handleClick : onAuxClick}
      onClick={handleClick}
    >
      {ripple}
      {children}
    </a>
  );
}

export const InternalLinkListItemAction = createLink(ExternalLinkListItemAction);

export interface SelectableListItemProps extends ItemContent {
  selected: boolean;
  onSelectedChange: (selected: boolean) => void;
  disabled?: boolean;
  textValue?: string;
}

export function SelectableListItem({
  selected,
  onSelectedChange,
  disabled = false,
  textValue,
  threeLine,
  overline,
  supporting,
  children,
  ...content
}: SelectableListItemProps) {
  const selection = useContext(SelectionContext);
  if (!selection) throw new Error("SelectableListItem requires a selection List.");
  const { handlers, ripple } = useRipple<HTMLDivElement>({ disabled });

  function toggle() {
    if (disabled || (selection === "single" && selected)) return;
    onSelectedChange(selection === "single" ? true : !selected);
  }

  return (
    <div
      {...handlers}
      {...itemBem({
        modifiers: [
          "option",
          threeLine || (overline && supporting)
            ? "three-line"
            : supporting || overline
              ? "two-line"
              : "",
        ],
      })}
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
      role="option"
      aria-label={textValue}
      data-list-text={textValue}
      aria-selected={selected}
      aria-disabled={disabled || undefined}
      tabIndex={-1}
      onClick={toggle}
      onPointerDown={(event) => {
        if (disabled) event.preventDefault();
        else handlers.onPointerDown?.(event);
      }}
      onKeyDown={(event) => {
        handlers.onKeyDown?.(event);
        if (event.key === " " || event.key === "Enter") {
          event.preventDefault();
          toggle();
        }
      }}
    >
      {ripple}
      <ItemContents
        {...content}
        overline={overline}
        supporting={supporting}
        trailing={
          <>
            {content.trailing}
            {selected && <MdSymbol size={20}>check</MdSymbol>}
          </>
        }
      >
        {children}
      </ItemContents>
    </div>
  );
}
