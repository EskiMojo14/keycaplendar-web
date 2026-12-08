import type { ComponentPropsWithRef, FocusEvent, KeyboardEvent, ReactNode } from "react";
import BEMHelper from "react-bem-helper";

const toolbarBem = BEMHelper("toolbar");
const controlSelector = 'button, a[href], input:not([type="hidden"]), select, textarea, [tabindex]';
const excludedScope = '[role="menu"], [role="dialog"], [role="toolbar"]';

interface ToolbarOptions extends Omit<
  ComponentPropsWithRef<"div">,
  "color" | "role" | "aria-label" | "aria-labelledby" | "aria-orientation"
> {
  variant?: "docked" | "floating";
  color?: "standard" | "vibrant";
  orientation?: "horizontal" | "vertical";
  alignment?: "start" | "center" | "space-between";
  fab?: ReactNode;
}

type ToolbarName =
  | { "aria-label": string; "aria-labelledby"?: string }
  | { "aria-label"?: string; "aria-labelledby": string };

export type ToolbarProps = ToolbarOptions & ToolbarName;

function isToolbarControl(control: HTMLElement, toolbar: HTMLElement) {
  if (control.closest(excludedScope) !== toolbar) return false;
  if (control.matches(":disabled")) return false;
  if (control.closest("[hidden], [inert], dialog:not([open]), [popover]:not(:popover-open)")) {
    return false;
  }
  return control.getClientRects().length > 0;
}

export function Toolbar({
  alignment,
  children,
  className,
  color = "standard",
  fab,
  onFocusCapture,
  onKeyDown,
  orientation = "horizontal",
  ref,
  variant = "floating",
  ...props
}: ToolbarProps) {
  function handleFocus(event: FocusEvent<HTMLDivElement>) {
    onFocusCapture?.(event);
    const target = event.target;
    const surface = event.currentTarget.firstElementChild;
    if (!(target instanceof HTMLElement) || !(surface instanceof HTMLElement)) return;
    if (!surface.contains(target) || !isToolbarControl(target, event.currentTarget)) return;
    if (surface.scrollWidth <= surface.clientWidth && surface.scrollHeight <= surface.clientHeight)
      return;
    const controlBounds = target.getBoundingClientRect();
    const surfaceBounds = surface.getBoundingClientRect();
    if (
      controlBounds.left < surfaceBounds.left + 8 ||
      controlBounds.right > surfaceBounds.right - 8 ||
      controlBounds.top < surfaceBounds.top + 8 ||
      controlBounds.bottom > surfaceBounds.bottom - 8
    ) {
      target.scrollIntoView({ block: "nearest", inline: "nearest" });
    }
  }

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    onKeyDown?.(event);
    if (
      event.defaultPrevented ||
      event.altKey ||
      event.ctrlKey ||
      event.metaKey ||
      event.nativeEvent.isComposing
    )
      return;
    const target = event.target;
    if (!(target instanceof HTMLElement)) return;
    if (target.matches("input, textarea, select, [contenteditable='true']")) return;
    const items = [...event.currentTarget.querySelectorAll<HTMLElement>(controlSelector)].filter(
      (control) => control.tabIndex >= 0 && isToolbarControl(control, event.currentTarget),
    );
    const index = items.indexOf(target);
    if (index < 0) return;
    let next: number;
    if (event.key === "Home") next = 0;
    else if (event.key === "End") next = items.length - 1;
    else {
      const forward = orientation === "vertical" ? "ArrowDown" : "ArrowRight";
      const backward = orientation === "vertical" ? "ArrowUp" : "ArrowLeft";
      if (event.key !== forward && event.key !== backward) return;
      const rtl =
        orientation === "horizontal" && getComputedStyle(event.currentTarget).direction === "rtl";
      const step = (event.key === forward ? 1 : -1) * (rtl ? -1 : 1);
      next = (index + step + items.length) % items.length;
    }
    event.preventDefault();
    items[next]?.focus();
  }

  return (
    // oxlint-disable-next-line jsx-a11y/interactive-supports-focus -- The toolbar delegates focus to its native controls.
    <div
      {...props}
      {...toolbarBem({
        modifiers: [variant, color, orientation, ...(alignment ? [`align-${alignment}`] : [])],
        extra: className,
      })}
      ref={ref}
      role="toolbar"
      aria-orientation={orientation}
      onFocusCapture={handleFocus}
      onKeyDown={handleKeyDown}
    >
      <div {...toolbarBem({ element: "surface" })}>{children}</div>
      {fab}
    </div>
  );
}
