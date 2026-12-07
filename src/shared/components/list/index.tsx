import { createLink } from "@tanstack/react-router";
import {
  createContext,
  useContext,
  Fragment,
  useId,
  useLayoutEffect,
  useRef,
  type ComponentPropsWithRef,
  type CSSProperties,
  type HTMLAttributes,
  type KeyboardEvent,
  type ReactNode,
  type Ref,
} from "react";
import { Collection } from "react-aria/Collection";
import { CollectionBuilder, createLeafComponent } from "react-aria/CollectionBuilder";
import { ListKeyboardDelegate } from "react-aria/ListKeyboardDelegate";
import { mergeProps } from "react-aria/mergeProps";
import { useCollator } from "react-aria/useCollator";
import { useListBox, useOption } from "react-aria/useListBox";
import BEMHelper from "react-bem-helper";
import { useListState, type ListState } from "react-stately/useListState";

import { useRipple } from "#/shared/components/ripple";
import { MdSymbol } from "#/shared/components/symbol";
import { WillEmphasize } from "#/shared/components/will-emphasize";
import { mergeRefs } from "#/shared/lib/merge-refs";

const listBem = BEMHelper("list");
const itemBem = BEMHelper("list-item");
const expandableBem = BEMHelper("list-expandable");

type SelectionMode = "single" | "multiple";

export type ListProps = Omit<HTMLAttributes<HTMLElement>, "color"> & {
  variant?: "standard" | "segmented";
  selectionMode?: SelectionMode;
  ref?: Ref<HTMLUListElement | HTMLDivElement>;
  /** Enable arrow-key navigation for rows containing actions. */
  keyboardNavigation?: boolean;
};

const focusableSelector =
  'button:not(:disabled), a[href], a[role="link"][aria-disabled="true"]:not([data-list-disabled]), input:not(:disabled), select:not(:disabled), textarea:not(:disabled)';

function listControls(list: HTMLElement) {
  return [...list.querySelectorAll<HTMLElement>(focusableSelector)].filter(
    (element) =>
      element.closest("[data-list-root], .list-expandable__details, .list-expandable__content") ===
        list &&
      !element.closest("[hidden], [inert]") &&
      (element.hasAttribute("data-list-roving") || element.getAttribute("tabindex") !== "-1") &&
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

export function List({ selectionMode, keyboardNavigation, children, ...props }: ListProps) {
  if (!selectionMode) {
    return (
      <ActionList {...props} keyboardNavigation={keyboardNavigation}>
        {children}
      </ActionList>
    );
  }

  return (
    <CollectionBuilder content={<Collection>{children}</Collection>}>
      {(collection) => (
        <SelectionList {...props} selectionMode={selectionMode} collection={collection} />
      )}
    </CollectionBuilder>
  );
}

function ActionList({
  variant = "segmented",
  keyboardNavigation = false,
  className,
  children,
  onFocus,
  onKeyDown,
  ref,
  ...props
}: Omit<ListProps, "selectionMode">) {
  const rootRef = useRef<HTMLUListElement>(null);

  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!keyboardNavigation || !root) return undefined;
    const originalTabIndexes = new Map<HTMLElement, string | null>();

    function syncTabStop() {
      if (!root) return;
      const controls = listControls(root);
      for (const control of controls) {
        if (!originalTabIndexes.has(control))
          originalTabIndexes.set(control, control.getAttribute("tabindex"));
      }
      const focused = controls.find((control) => control === document.activeElement);
      const existing = controls.find((control) => control.tabIndex === 0);
      setTabStop(controls, focused ?? existing ?? controls[0]);
    }

    syncTabStop();
    const observer = new MutationObserver(syncTabStop);
    observer.observe(root, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ["disabled", "aria-disabled", "hidden", "inert"],
    });
    return () => {
      observer.disconnect();
      for (const [control, tabIndex] of originalTabIndexes) {
        delete control.dataset.listRoving;
        if (tabIndex === null) control.removeAttribute("tabindex");
        else control.setAttribute("tabindex", tabIndex);
      }
    };
  }, [keyboardNavigation]);

  function handleKeyDown(event: KeyboardEvent<HTMLElement>) {
    onKeyDown?.(event);
    if (event.defaultPrevented || !keyboardNavigation) return;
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
      if (!keyboardNavigation) return;
      const controls = listControls(event.currentTarget);
      if (event.target instanceof HTMLElement && controls.includes(event.target))
        setTabStop(controls, event.target);
    },
    onKeyDown: handleKeyDown,
  };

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
  const trailingText = typeof trailing === "string" || typeof trailing === "number";

  return (
    <>
      {leading && <span {...itemBem({ element: "leading" })}>{leading}</span>}
      <span {...itemBem({ element: "content" })}>
        {overline && <span {...itemBem({ element: "overline" })}>{overline}</span>}
        <WillEmphasize {...itemBem({ element: "headline" })}>{children}</WillEmphasize>
        {supporting && <span {...itemBem({ element: "supporting" })}>{supporting}</span>}
      </span>
      {trailing && (
        <span {...itemBem({ element: "trailing" })}>
          {trailingText ? <span {...itemBem({ element: "text" })}>{trailing}</span> : trailing}
        </span>
      )}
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
  trailingAction?: ReactNode;
  containerStyle?: CSSProperties;
  containerProps?: ComponentPropsWithRef<"li">;
}

export function ExpandableListItem({
  headline,
  children,
  leading,
  overline,
  supporting,
  threeLine,
  trailingAction,
  containerStyle,
  containerProps,
  className,
  onToggle,
  ...props
}: ExpandableListItemProps) {
  const selection = useContext(SelectionContext);
  if (selection) throw new Error("ExpandableListItem cannot be used in a selection List.");
  const { handlers, ripple } = useRipple<HTMLElement>();
  const contentId = useId();
  const content = (
    <div id={trailingAction ? contentId : undefined} {...expandableBem({ element: "content" })}>
      {children}
    </div>
  );

  return (
    <li
      {...containerProps}
      {...expandableBem({
        modifiers: trailingAction ? "with-action" : "",
        extra: [className, containerProps?.className].filter(Boolean).join(" "),
      })}
      style={{ ...containerProps?.style, ...containerStyle }}
    >
      <details
        {...props}
        {...expandableBem({ element: "details" })}
        onToggle={(event) => {
          const details = event.currentTarget;
          if (
            event.target === details &&
            !details.open &&
            (details.contains(details.ownerDocument.activeElement) ||
              details.ownerDocument
                .getElementById(contentId)
                ?.contains(details.ownerDocument.activeElement))
          )
            details.querySelector<HTMLElement>(":scope > summary")?.focus();
          onToggle?.(event);
        }}
      >
        <summary
          {...handlers}
          aria-controls={trailingAction ? contentId : undefined}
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
              <>
                {trailingAction && <span {...expandableBem({ element: "action-space" })} />}
                <span {...expandableBem({ element: "indicator" })}>
                  <MdSymbol size={20}>expand_more</MdSymbol>
                </span>
              </>
            }
          >
            {headline}
          </ItemContents>
        </summary>
        {!trailingAction && content}
      </details>
      {trailingAction && (
        <>
          <div {...expandableBem({ element: "action" })}>{trailingAction}</div>
          {content}
        </>
      )}
    </li>
  );
}

export type ListItemLabelProps = Omit<ComponentPropsWithRef<"label">, "htmlFor"> & {
  htmlFor: string;
};

export function ListItemLabel({ children, className, htmlFor, ...props }: ListItemLabelProps) {
  return (
    <label {...props} {...itemBem({ element: "label", extra: className })} htmlFor={htmlFor}>
      <span {...itemBem({ element: "text" })}>{children}</span>
    </label>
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
      <span {...itemBem({ element: "text" })}>{children}</span>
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
      <span {...itemBem({ element: "text" })}>{children}</span>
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

type OptionSelection = Pick<SelectableListItemProps, "selected" | "disabled" | "onSelectedChange">;
type SelectionListState = ListState<OptionSelection>;
type SelectionItem = NonNullable<ReturnType<SelectionListState["collection"]["getItem"]>>;
type SelectableOptionProps = SelectableListItemProps & { value: OptionSelection };
type SelectionListProps = Omit<ListProps, "children" | "selectionMode" | "keyboardNavigation"> & {
  selectionMode: SelectionMode;
  collection: SelectionListState["collection"];
};

const SelectionContext = createContext<SelectionListState | null>(null);

function SelectionList({
  variant = "segmented",
  selectionMode,
  collection,
  className,
  ref,
  onKeyDown,
  onFocus,
  onBlur,
  ...props
}: SelectionListProps) {
  const listRef = useRef<HTMLDivElement>(null);
  const collator = useCollator({ usage: "search", sensitivity: "base" });
  const items = [...collection];
  const disabledKeys = items.filter((item) => item.value?.disabled).map((item) => item.key);
  const selectedKeys = items
    .filter((item) => item.value?.selected && !item.value.disabled)
    .map((item) => item.key);
  const state = useListState({
    collection,
    disabledKeys,
    selectedKeys,
    selectionMode,
    selectionBehavior: "toggle",
    disallowEmptySelection: selectionMode === "single",
    onSelectionChange(next) {
      for (const item of items) {
        if (!item.value || item.value.disabled) continue;
        const selected = next === "all" || next.has(item.key);
        // Single-selection callers clear the previous option themselves.
        if (selected !== item.value.selected && (selected || selectionMode === "multiple")) {
          item.value.onSelectedChange(selected);
        }
      }
    },
  });
  const keyboardDelegate = new ListKeyboardDelegate({
    collection,
    ref: listRef,
    collator,
    disabledKeys: state.disabledKeys,
  });
  keyboardDelegate.getKeyRightOf = (key) =>
    keyboardDelegate.getKeyBelow(key) ?? keyboardDelegate.getFirstKey();
  keyboardDelegate.getKeyLeftOf = (key) =>
    keyboardDelegate.getKeyAbove(key) ?? keyboardDelegate.getLastKey();
  const { listBoxProps } = useListBox(
    {
      id: props.id,
      "aria-label": props["aria-label"],
      "aria-labelledby": props["aria-labelledby"],
      selectionMode,
      shouldFocusWrap: true,
      shouldSelectOnPressUp: true,
      escapeKeyBehavior: "none",
      keyboardDelegate,
    },
    state,
    listRef,
  );
  const { selectionManager } = state;

  return (
    <SelectionContext value={state}>
      <div
        {...mergeProps(props, listBoxProps)}
        {...listBem({ modifiers: variant, extra: className })}
        data-list-root=""
        ref={mergeRefs(listRef, ref)}
        // A native select cannot render the expressive list's custom slots.
        // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
        role="listbox"
        tabIndex={listBoxProps.tabIndex}
        onKeyDown={(event) => {
          onKeyDown?.(event);
          if (!event.defaultPrevented) listBoxProps.onKeyDown?.(event);
        }}
        onFocus={(event) => {
          onFocus?.(event);
          // Material starts at the selected or first option, even on reverse Tab.
          if (event.target === event.currentTarget && selectionManager.focusedKey == null) {
            selectionManager.setFocusedKey(selectedKeys[0] ?? keyboardDelegate.getFirstKey());
          }
          listBoxProps.onFocus?.(event);
        }}
        onBlur={(event) => {
          onBlur?.(event);
          listBoxProps.onBlur?.(event);
          if (!event.currentTarget.contains(event.relatedTarget))
            selectionManager.setFocusedKey(null);
        }}
      >
        {items.map((item) => (
          <Fragment key={item.key}>{item.render?.(item)}</Fragment>
        ))}
      </div>
    </SelectionContext>
  );
}

const SelectableOption = createLeafComponent<
  OptionSelection,
  SelectableOptionProps,
  HTMLDivElement
>(
  "item",
  function SelectableOption(
    {
      selected,
      disabled = false,
      threeLine,
      overline,
      supporting,
      children,
      leading,
      trailing,
    }: SelectableOptionProps,
    _ref: Ref<HTMLDivElement>,
    node: SelectionItem,
  ) {
    const selection = useContext(SelectionContext);
    if (!selection) throw new Error("SelectableListItem requires a selection List.");
    const ref = useRef<HTMLDivElement>(null);
    const { optionProps } = useOption(
      { key: node.key, "aria-label": node["aria-label"] },
      selection,
      ref,
    );
    const { handlers, ripple } = useRipple<HTMLDivElement>({ disabled });

    return (
      <div
        {...mergeProps(handlers, optionProps)}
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
        ref={ref}
        aria-selected={selected}
        aria-labelledby={undefined}
        aria-describedby={undefined}
      >
        {ripple}
        <ItemContents
          leading={leading}
          overline={overline}
          supporting={supporting}
          trailing={
            <>
              {trailing}
              {selected && <MdSymbol size={20}>check</MdSymbol>}
            </>
          }
        >
          {children}
        </ItemContents>
      </div>
    );
  },
);

export function SelectableListItem(props: SelectableListItemProps) {
  const { selected, disabled, onSelectedChange, textValue } = props;
  const value = { selected, disabled, onSelectedChange };
  return <SelectableOption {...props} value={value} aria-label={textValue} />;
}
