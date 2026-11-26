/*
 * Adapted from EskiMojo14/eskimojo at 20f7ad2d1bebd7495eb4025840b34aaf70a2272d.
 * Copyright (c) 2026 eskimojo. Licensed under MIT; see THIRD_PARTY_NOTICES.
 */
import { useEffect, useId, useRef } from "react";
import type { ComponentType, CSSProperties, HTMLAttributes, ReactNode, Ref } from "react";
import BEMHelper from "react-bem-helper";

const tooltipBem = BEMHelper("tooltip");
const triggerBem = BEMHelper("tooltip-trigger");
const whitespacePattern = /\s+/;

export interface RichTooltipProps {
  subhead?: string;
  supporting: ReactNode;
  actions?: ReactNode;
  actionsLabel?: string;
}

export interface TooltipOptions {
  placement?: "top" | "bottom" | "left" | "right" | "start" | "end";
  /** Hover delay in milliseconds. Keyboard focus shows the tooltip immediately. */
  delay?: number;
}

export type TooltipProps = {
  tooltipOpts?: TooltipOptions;
  popoverRef?: Ref<HTMLDivElement>;
} & (
  | { tooltip?: string; tooltipAsLabel?: boolean }
  | { tooltip: RichTooltipProps; tooltipAsLabel?: false }
);

type TriggerProps = HTMLAttributes<HTMLElement> & { ref?: Ref<HTMLElement> };
type TriggerStyle = CSSProperties & { "--tooltip-delay"?: string };

interface TouchPress {
  pointerId: number;
  started: number;
  ended?: number;
  showedHint: boolean;
}

let browserSupport: Promise<void> | undefined;

function loadBrowserSupport() {
  return (browserSupport ??= (async () => {
    if (!("popover" in HTMLElement.prototype)) {
      await import("@oddbird/popover-polyfill");
    }
    if (!("interestForElement" in HTMLButtonElement.prototype)) {
      await import("interestfor");
    }
  })());
}

function isOpen(hint: HTMLElement) {
  return (
    hint.classList.contains(":popover-open") ||
    (CSS.supports("selector(:popover-open)") && hint.matches(":popover-open"))
  );
}

function normalizeText(text: string) {
  return text.replace(/\s+/g, " ").trim();
}

function triggerName(trigger: HTMLElement) {
  const labelledBy = trigger.getAttribute("aria-labelledby");

  if (labelledBy) {
    const labels = labelledBy.split(whitespacePattern).map((id) => {
      return trigger.ownerDocument.getElementById(id)?.textContent ?? "";
    });
    return normalizeText(labels.join(" "));
  }

  const label = trigger.getAttribute("aria-label");
  if (label) return normalizeText(label);

  const text = trigger.ownerDocument.createTreeWalker(trigger, NodeFilter.SHOW_TEXT, {
    acceptNode(node) {
      return node.parentElement?.closest('[aria-hidden="true"], [hidden]')
        ? NodeFilter.FILTER_REJECT
        : NodeFilter.FILTER_ACCEPT;
    },
  });
  let name = "";
  while (text.nextNode()) name += text.currentNode.textContent;
  for (const image of trigger.querySelectorAll<HTMLImageElement>("img[alt]")) {
    if (!image.closest('[aria-hidden="true"], [hidden]')) name += ` ${image.alt}`;
  }

  return normalizeText(name);
}

/** The component must forward its ref and HTML attributes to a button or link. */
export function withTooltip<P extends TriggerProps>(
  Component: ComponentType<P>,
  defaults: TooltipOptions = {},
) {
  function WithTooltip(allProps: P & TooltipProps) {
    const { tooltip, tooltipOpts, tooltipAsLabel, popoverRef, ref, id: idProp, style } = allProps;
    const componentProps = { ...allProps };
    delete componentProps.tooltip;
    delete componentProps.tooltipAsLabel;
    delete componentProps.tooltipOpts;
    delete componentProps.popoverRef;
    const generatedId = useId();
    const touchPress = useRef<TouchPress | null>(null);
    const id = idProp ?? generatedId;
    const tooltipId = `${id}-tooltip`;
    const anchorName = `--tooltip-${generatedId.replace(/[^a-zA-Z0-9_-]/g, "-")}`;
    const hasTooltip = tooltip !== undefined && tooltip !== "";
    const rich = typeof tooltip === "object";
    const { placement = rich ? "bottom" : "top", delay = 500 } = { ...defaults, ...tooltipOpts };
    const labelWithTooltip = hasTooltip && !rich && tooltipAsLabel;

    useEffect(() => {
      const trigger = document.getElementById(id);
      if (!trigger) return undefined;

      // Explicit relations are needed even where native interest invokers exist.
      if (allProps["aria-describedby"] === undefined) {
        if (
          hasTooltip &&
          typeof tooltip === "string" &&
          !labelWithTooltip &&
          normalizeText(tooltip) !== triggerName(trigger)
        ) {
          trigger.setAttribute("aria-describedby", tooltipId);
        } else if (trigger.getAttribute("aria-describedby") === tooltipId) {
          trigger.removeAttribute("aria-describedby");
        }
      }
      if (allProps["aria-details"] === undefined) {
        if (hasTooltip && rich) trigger.setAttribute("aria-details", tooltipId);
        else if (trigger.getAttribute("aria-details") === tooltipId) {
          trigger.removeAttribute("aria-details");
        }
      }
      if (!hasTooltip) return undefined;

      void loadBrowserSupport().catch((error: unknown) => {
        console.error("Unable to load tooltip browser support.", error);
      });

      const hint = document.getElementById(tooltipId);
      if (!hint) return undefined;

      const dismiss = (event: KeyboardEvent) => {
        if (event.key !== "Escape" || event.defaultPrevented || !isOpen(hint)) return;
        // Consume Escape so it cannot also close an enclosing popover.
        event.preventDefault();
        hint.hidePopover();
      };
      const outsidePress = (event: PointerEvent) => {
        if (
          event.target instanceof Node &&
          !trigger.contains(event.target) &&
          !hint.contains(event.target) &&
          isOpen(hint)
        ) {
          hint.hidePopover();
        }
      };
      const closeOtherHints = (event: ToggleEvent) => {
        if (event.newState !== "open") return;
        if (touchPress.current) touchPress.current.showedHint = true;
        // Older Popover implementations treat "hint" as "manual".
        for (const other of document.querySelectorAll<HTMLElement>(".tooltip")) {
          if (other !== hint && isOpen(other)) other.hidePopover();
        }
      };
      const startPress = (event: PointerEvent) => {
        touchPress.current =
          event.pointerType === "touch"
            ? {
                pointerId: event.pointerId,
                started: performance.now(),
                showedHint: isOpen(hint),
              }
            : null;
      };
      const endPress = (event: PointerEvent) => {
        if (touchPress.current?.pointerId === event.pointerId) {
          touchPress.current.ended = performance.now();
        }
      };
      const clearPress = () => {
        touchPress.current = null;
      };
      const preventLongPressActivation = (event: MouseEvent) => {
        const press = touchPress.current;
        touchPress.current = null;
        if (!press?.showedHint || (press.ended ?? performance.now()) - press.started < 500) return;
        // Revealing a hint by holding must not also perform the button's action.
        event.preventDefault();
        event.stopImmediatePropagation();
      };

      document.addEventListener("keydown", dismiss, true);
      document.addEventListener("pointerdown", outsidePress, true);
      document.addEventListener("pointerup", endPress, true);
      document.addEventListener("pointercancel", endPress, true);
      trigger.addEventListener("pointerdown", startPress, true);
      trigger.addEventListener("keydown", clearPress, true);
      trigger.addEventListener("click", preventLongPressActivation, true);
      hint.addEventListener("beforetoggle", closeOtherHints);
      return () => {
        document.removeEventListener("keydown", dismiss, true);
        document.removeEventListener("pointerdown", outsidePress, true);
        document.removeEventListener("pointerup", endPress, true);
        document.removeEventListener("pointercancel", endPress, true);
        trigger.removeEventListener("pointerdown", startPress, true);
        trigger.removeEventListener("keydown", clearPress, true);
        trigger.removeEventListener("click", preventLongPressActivation, true);
        hint.removeEventListener("beforetoggle", closeOtherHints);
      };
    }, [allProps, hasTooltip, id, labelWithTooltip, rich, tooltip, tooltipId]);

    const triggerStyle: TriggerStyle = { ...style };
    if (hasTooltip) {
      triggerStyle["--tooltip-delay"] = `${delay}ms`;
      triggerStyle.anchorName = anchorName;
      componentProps.title = "";
    } else if (tooltip === "") {
      componentProps.title = "";
    }
    const interestAttributes = hasTooltip ? { interestfor: tooltipId } : {};

    return (
      <>
        <Component
          {...componentProps}
          id={id}
          ref={ref}
          style={triggerStyle}
          className={
            hasTooltip
              ? triggerBem({ extra: allProps.className ?? "" }).className
              : allProps.className
          }
          aria-labelledby={labelWithTooltip ? tooltipId : allProps["aria-labelledby"]}
          {...interestAttributes}
        />
        {hasTooltip && (
          <div
            {...tooltipBem({ modifiers: [rich ? "rich" : "plain", placement] })}
            id={tooltipId}
            ref={popoverRef}
            dir={allProps.dir}
            popover="hint"
            role={rich ? "dialog" : "tooltip"}
            aria-label={rich && !tooltip.subhead ? "More information" : undefined}
            aria-labelledby={rich && tooltip.subhead ? `${tooltipId}-subhead` : undefined}
            style={{ positionAnchor: anchorName }}
          >
            {rich ? (
              <>
                {tooltip.subhead && (
                  <h2 {...tooltipBem({ element: "subhead" })} id={`${tooltipId}-subhead`}>
                    {tooltip.subhead}
                  </h2>
                )}
                <div {...tooltipBem({ element: "supporting" })}>{tooltip.supporting}</div>
                {tooltip.actions && (
                  <fieldset
                    {...tooltipBem({ element: "actions" })}
                    aria-label={tooltip.actionsLabel ?? "Actions"}
                  >
                    {tooltip.actions}
                  </fieldset>
                )}
              </>
            ) : (
              tooltip
            )}
          </div>
        )}
      </>
    );
  }

  WithTooltip.displayName = `withTooltip(${Component.displayName ?? Component.name})`;
  return WithTooltip;
}
