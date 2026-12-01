import { radEventListeners } from "rad-event-listeners";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import type {
  ComponentPropsWithRef,
  KeyboardEventHandler,
  ReactNode,
  MouseEventHandler,
  Ref,
  RefObject,
} from "react";
import BEMHelper from "react-bem-helper";

import { mergeRefs } from "#/shared/lib/merge-refs";
import { isPopoverOpen, positionPopover } from "#/shared/lib/popover";

const sheetBem = BEMHelper("menu-sheet");

export interface MenuSheetTriggerProps {
  id: string;
  ref: Ref<HTMLButtonElement>;
  className: string;
  type: "button";
  "aria-expanded": boolean;
  "aria-controls": string;
  commandfor: string;
  command: "toggle-popover";
  onClick: MouseEventHandler<HTMLButtonElement>;
  onKeyDown: KeyboardEventHandler<HTMLButtonElement>;
}

export interface MenuSheetOpenChange {
  open: boolean;
  sheet: HTMLDivElement;
  trigger: HTMLButtonElement;
}

export interface MenuSheetProps extends Omit<
  ComponentPropsWithRef<"div">,
  "children" | "id" | "popover"
> {
  align?: "start" | "end";
  children: ReactNode;
  closeOnEscape?: boolean;
  id?: string;
  onOpenChange?: (details: MenuSheetOpenChange) => void;
  onTriggerClick?: MouseEventHandler<HTMLButtonElement>;
  onTriggerKeyDown?: KeyboardEventHandler<HTMLButtonElement>;
  trigger: (props: MenuSheetTriggerProps) => ReactNode;
  triggerClassName?: string;
  triggerRef?: RefObject<HTMLButtonElement | null>;
}

export function MenuSheet({
  align = "start",
  children,
  className,
  closeOnEscape = true,
  id: idProp,
  onOpenChange,
  onTriggerClick,
  onTriggerKeyDown,
  ref,
  trigger,
  triggerClassName = "menu-sheet-trigger",
  triggerRef: externalTriggerRef,
  ...surfaceProps
}: MenuSheetProps) {
  const generatedId = useId();
  const id = idProp ?? generatedId;
  const triggerId = `${id}-trigger`;
  const localTriggerRef = useRef<HTMLButtonElement>(null);
  const triggerRef = externalTriggerRef ?? localTriggerRef;
  const sheetRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const assignTriggerRef = useCallback(
    (element: HTMLButtonElement | null) => {
      localTriggerRef.current = element;
      if (externalTriggerRef) externalTriggerRef.current = element;
    },
    [externalTriggerRef],
  );

  const close = useCallback(() => {
    const sheet = sheetRef.current;
    if (!sheet || !isPopoverOpen(sheet)) return;
    if (sheet.contains(document.activeElement)) triggerRef.current?.focus();
    sheet.hidePopover();
  }, [triggerRef]);

  useEffect(() => {
    const sheet = sheetRef.current;
    const triggerElement = triggerRef.current;
    if (!sheet || !triggerElement) return undefined;

    if (!("commandForElement" in HTMLButtonElement.prototype)) {
      triggerElement.setAttribute("popovertarget", id);
    }

    const position = () => positionPopover(sheet, triggerElement, align);
    const toggle = () => {
      const isOpen = isPopoverOpen(sheet);
      setOpen(isOpen);
      if (isOpen) position();
      onOpenChange?.({ open: isOpen, sheet, trigger: triggerElement });
    };
    const beforeToggle = (event: ToggleEvent) => {
      sheet.inert = event.newState === "closed";
    };
    const outsideFocus = (event: FocusEvent) => {
      if (
        event.target instanceof Node &&
        !sheet.contains(event.target) &&
        !triggerElement.contains(event.target) &&
        isPopoverOpen(sheet)
      ) {
        sheet.hidePopover();
      }
    };
    const escape = (event: KeyboardEvent) => {
      if (
        !closeOnEscape ||
        event.key !== "Escape" ||
        event.defaultPrevented ||
        !isPopoverOpen(sheet) ||
        !(event.target instanceof Node) ||
        (!sheet.contains(event.target) && !triggerElement.contains(event.target))
      ) {
        return;
      }

      event.preventDefault();
      event.stopPropagation();
      close();
    };
    const resizeObserver = new ResizeObserver(position);
    resizeObserver.observe(sheet);
    resizeObserver.observe(triggerElement);
    sheet.inert = !isPopoverOpen(sheet);

    const listeners = new AbortController();
    const { signal } = listeners;
    radEventListeners(sheet, { beforetoggle: beforeToggle, toggle }, { signal });
    radEventListeners(
      document,
      { keydown: escape, focusin: outsideFocus, scroll: [position, true] },
      { capture: true, signal },
    );
    radEventListeners(window, { resize: position }, { signal });

    return () => {
      resizeObserver.disconnect();
      listeners.abort();
    };
  }, [align, close, closeOnEscape, id, onOpenChange, triggerRef]);

  // Older invokers do not provide an implicit anchor; retain the explicit CSS anchor then.
  useEffect(() => {
    const triggerElement = triggerRef.current;
    const sheet = sheetRef.current;
    if (
      !triggerElement ||
      !sheet ||
      (typeof ToggleEvent !== "undefined" && "source" in ToggleEvent.prototype)
    ) {
      return undefined;
    }

    const previousAnchor = triggerElement.style.anchorName;
    const anchor = `--menu-sheet-${generatedId.replace(/[^a-zA-Z0-9_-]/g, "-")}`;
    triggerElement.style.anchorName =
      previousAnchor && previousAnchor !== "none" ? `${previousAnchor}, ${anchor}` : anchor;
    sheet.style.positionAnchor = anchor;
    return () => {
      triggerElement.style.anchorName = previousAnchor;
    };
  });

  const triggerProps: MenuSheetTriggerProps = {
    id: triggerId,
    ref: assignTriggerRef,
    className: triggerClassName,
    type: "button",
    "aria-expanded": open,
    "aria-controls": id,
    commandfor: id,
    command: "toggle-popover",
    onClick: (event) => onTriggerClick?.(event),
    onKeyDown: (event) => onTriggerKeyDown?.(event),
  };

  return (
    <>
      {/* The trigger render prop must receive its ref for native command invocation. */}
      {/* oxlint-disable-next-line react/refs */}
      {trigger(triggerProps)}
      <div
        {...surfaceProps}
        {...sheetBem({
          modifiers: align === "end" ? ["end"] : [],
          extra: className ?? "",
        })}
        id={id}
        ref={mergeRefs(sheetRef, ref)}
        popover="auto"
      >
        {children}
      </div>
    </>
  );
}
