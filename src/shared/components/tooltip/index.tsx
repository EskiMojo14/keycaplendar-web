import { radEventListeners } from "rad-event-listeners";
/*
 * Adapted from EskiMojo14/eskimojo at 20f7ad2d1bebd7495eb4025840b34aaf70a2272d.
 * Copyright (c) 2026 eskimojo. Licensed under MIT; see THIRD_PARTY_NOTICES.
 */
import { useEffect, useId, useRef } from "react";
import type { ComponentType, CSSProperties, HTMLAttributes, ReactNode, Ref } from "react";
import BEMHelper from "react-bem-helper";

import * as copy from "./copy";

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
type TriggerStyle = CSSProperties & { "--_tooltip-delay"?: string };

type TouchPress = { showedHint: boolean } & (
  | { phase: "held"; pointerId: number; started: number }
  | { phase: "released"; duration: number }
);

const longPressDuration = 500;

function isOpen(hint: HTMLElement) {
  return (
    hint.classList.contains(":popover-open") ||
    (CSS.supports("selector(:popover-open)") && hint.matches(":popover-open"))
  );
}

const tooltipOpenAttribute = "data-tooltip-open";

function clearTooltipOpen(closing?: HTMLElement) {
  for (const hint of document.querySelectorAll<HTMLElement>(".tooltip")) {
    if (hint !== closing && isOpen(hint)) return;
  }
  document.documentElement.removeAttribute(tooltipOpenAttribute);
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
        const name = triggerName(trigger);
        const hint = typeof tooltip === "string" ? normalizeText(tooltip) : "";
        if (
          hasTooltip &&
          typeof tooltip === "string" &&
          !labelWithTooltip &&
          hint !== name &&
          !name.startsWith(`${hint} `)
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

      const hint = document.getElementById(tooltipId);
      if (!hint) return undefined;

      const dismiss = (event: KeyboardEvent) => {
        if (event.key !== "Escape" || event.defaultPrevented || !isOpen(hint)) return;
        // Consume Escape so it cannot also close an enclosing popover. A modal still closes, because
        // it often shows its close button's hint on opening, which would cost a second press.
        if (!trigger.closest("dialog, [popover]")?.matches(":modal")) event.preventDefault();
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
      const handleToggle = (event: ToggleEvent) => {
        if (event.newState !== "open") {
          clearTooltipOpen(hint);
          return;
        }
        if (touchPress.current) touchPress.current.showedHint = true;
        // Older Popover implementations treat "hint" as "manual".
        for (const other of document.querySelectorAll<HTMLElement>(".tooltip")) {
          if (other !== hint && isOpen(other)) other.hidePopover();
        }
        // Lets other hints open without a delay while one is showing.
        document.documentElement.setAttribute(tooltipOpenAttribute, "");
      };
      const startPress = (event: PointerEvent) => {
        touchPress.current =
          event.pointerType === "touch"
            ? {
                phase: "held",
                pointerId: event.pointerId,
                started: performance.now(),
                showedHint: isOpen(hint),
              }
            : null;
      };
      const endPress = (event: PointerEvent) => {
        const press = touchPress.current;
        if (press?.phase !== "held" || press.pointerId !== event.pointerId) return;
        touchPress.current = {
          phase: "released",
          duration: performance.now() - press.started,
          showedHint: press.showedHint,
        };
      };
      const clearPress = () => {
        touchPress.current = null;
      };
      const preventLongPressActivation = (event: MouseEvent) => {
        const press = touchPress.current;
        touchPress.current = null;
        if (!press?.showedHint) return;
        // A click can arrive before the release, as when a browser activates the trigger itself.
        const duration =
          press.phase === "released" ? press.duration : performance.now() - press.started;
        if (duration < longPressDuration) return;
        // Revealing a hint by holding must not also perform the button's action.
        event.preventDefault();
        event.stopImmediatePropagation();
      };

      const listeners = new AbortController();
      const { signal } = listeners;
      radEventListeners(
        document,
        {
          keydown: dismiss,
          pointerdown: outsidePress,
          pointerup: endPress,
          pointercancel: endPress,
        },
        { capture: true, signal },
      );
      radEventListeners(
        trigger,
        {
          pointerdown: startPress,
          keydown: clearPress,
          click: preventLongPressActivation,
        },
        { capture: true, signal },
      );
      radEventListeners(hint, { beforetoggle: handleToggle }, { signal });
      return () => {
        listeners.abort();
        // An open hint that unmounts fires no toggle event.
        if (!hint.isConnected) clearTooltipOpen();
      };
    }, [allProps, hasTooltip, id, labelWithTooltip, rich, tooltip, tooltipId]);

    const triggerStyle: TriggerStyle = { ...style };
    if (hasTooltip) {
      triggerStyle["--_tooltip-delay"] = `${delay}ms`;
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
            aria-label={rich && !tooltip.subhead ? copy.moreInformation : undefined}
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
                    aria-label={tooltip.actionsLabel ?? copy.actions}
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
