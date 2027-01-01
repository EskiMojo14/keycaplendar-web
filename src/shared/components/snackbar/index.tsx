import { useHydrated } from "@tanstack/react-router";
import { radEventListeners } from "rad-event-listeners";
import { useEffectEvent, useLayoutEffect, useRef, useState } from "react";
import BEMHelper from "react-bem-helper";

import { Button } from "#/shared/components/buttons/button";
import { IconButton } from "#/shared/components/buttons/icon-button";
import { MdSymbol } from "#/shared/components/symbol";
import { useExitingItem } from "#/shared/hooks/use-exiting-item";
import { useSoundEffect } from "#/shared/lib/feedback/sounds";
import {
  selectQueuedSnackbar,
  snackbarActioned,
  snackbarDismissed,
  type SnackbarMessage,
} from "#/shared/lib/snackbar";
import { useAppDispatch, useAppSelector } from "#/shared/store/hooks";

import * as copy from "./copy";

const snackbarBem = BEMHelper("snackbar");

interface Announcement {
  id: string;
  text: string;
}

type Countdown =
  | { status: "paused"; remaining: number | null }
  | { status: "running"; endsAt: number; timeout: ReturnType<typeof setTimeout> };

interface SnackbarProps {
  message: SnackbarMessage;
  announce: (announcement: Announcement | null) => void;
  exiting: boolean;
  onExited: () => void;
}

function Snackbar({ message, announce, exiting, onExited }: SnackbarProps) {
  const dispatch = useAppDispatch();
  const surfaceRef = useRef<HTMLDivElement>(null);
  const previousFocusRef = useRef<Element | null>(null);
  const endRef = useRef<() => void>(() => {});
  const playSoundEffect = useSoundEffect();
  const playNotifySound = useEffectEvent(() => {
    if (message.sound !== "none") playSoundEffect(message.sound === "error" ? "error" : "notify");
  });

  useLayoutEffect(() => {
    const surface = surfaceRef.current;
    if (!surface) return undefined;

    let visibility: "unseen" | "visible" | "hidden" = "unseen";
    let countdown: Countdown = { status: "paused", remaining: message.duration };
    let hovered = false;
    let ended = false;
    previousFocusRef.current = document.activeElement;

    const pause = () => {
      if (countdown.status === "paused") return;
      clearTimeout(countdown.timeout);
      const remaining = Math.max(0, countdown.endsAt - performance.now());
      countdown = { status: "paused", remaining };
    };
    const resume = () => {
      // A snackbar without a duration stays until it is dismissed.
      if (countdown.status === "running" || countdown.remaining === null) return;
      const { remaining } = countdown;
      const timeout = setTimeout(() => dispatch(snackbarDismissed(message.id)), remaining);
      countdown = { status: "running", endsAt: performance.now() + remaining, timeout };
    };
    const end = () => {
      ended = true;
      pause();
    };
    endRef.current = end;

    const synchronize = () => {
      if (ended) return;
      const canShow = !document.hidden && !document.querySelector("dialog:modal");
      if (canShow !== (visibility === "visible")) {
        const unseen = visibility === "unseen";
        visibility = canShow ? "visible" : "hidden";
        if (canShow) {
          surface.showPopover();
          // Showing again after the tab or a modal hid the message is not a new notification.
          if (unseen) playNotifySound();
          const text = copy.announcement(message.message, !!message.action);
          if (document.ariaNotify) document.ariaNotify(text, { priority: "normal" });
          else announce({ id: message.id, text });
        } else {
          surface.hidePopover();
          announce(null);
        }
      }

      if (!canShow || hovered || surface.contains(document.activeElement)) pause();
      else resume();
    };

    const pointerEnter = () => {
      hovered = true;
      synchronize();
    };
    const pointerLeave = () => {
      hovered = false;
      synchronize();
    };
    const focusChanged = (event: FocusEvent) => {
      if (event.target instanceof HTMLElement && !surface.contains(event.target)) {
        previousFocusRef.current = event.target;
      }
      synchronize();
    };
    const focusLeft = () => queueMicrotask(synchronize);
    const observer = new MutationObserver(synchronize);
    observer.observe(document.body, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ["open"],
    });
    const listeners = new AbortController();
    const { signal } = listeners;
    radEventListeners(
      document,
      { visibilitychange: synchronize, focus: [focusChanged, true] },
      { signal },
    );
    radEventListeners(
      surface,
      { pointerenter: pointerEnter, pointerleave: pointerLeave, blur: [focusLeft, true] },
      { signal },
    );
    synchronize();

    return () => {
      end();
      observer.disconnect();
      listeners.abort();
      const restoreFocus = surface.contains(document.activeElement);
      if (visibility === "visible") surface.hidePopover();
      const previousFocus = previousFocusRef.current;
      if (restoreFocus && previousFocus instanceof HTMLElement && previousFocus.isConnected) {
        previousFocus.focus();
      }
    };
  }, [message, announce, dispatch]);

  useLayoutEffect(() => {
    const surface = surfaceRef.current;
    if (!surface || !exiting) return undefined;

    endRef.current();
    const previousFocus = previousFocusRef.current;
    if (
      surface.contains(document.activeElement) &&
      previousFocus instanceof HTMLElement &&
      previousFocus.isConnected
    ) {
      previousFocus.focus();
    }
    surface.inert = true;
    surface.setAttribute("aria-hidden", "true");

    let cancelled = false;
    const animations = surface.getAnimations();
    void Promise.allSettled(animations.map((animation) => animation.finished)).then(() => {
      if (!cancelled) onExited();
    });
    return () => {
      cancelled = true;
    };
  }, [exiting, onExited]);

  return (
    <div
      {...snackbarBem()}
      ref={surfaceRef}
      popover="manual"
      data-density="medium"
      data-exiting={exiting || undefined}
    >
      <div {...snackbarBem({ element: "content" })}>
        <span {...snackbarBem({ element: "message" })}>
          <span {...snackbarBem({ element: "message-text" })}>{message.message}</span>
        </span>
        {(message.action || message.showCloseButton) && (
          <div {...snackbarBem({ element: "controls" })}>
            {message.action && (
              <Button
                color="text"
                {...snackbarBem({ element: "action" })}
                onClick={() => dispatch(snackbarActioned(message.id))}
              >
                {message.action.label}
              </Button>
            )}
            {message.showCloseButton && (
              <IconButton
                color="standard"
                {...snackbarBem({ element: "close" })}
                tooltip={copy.dismiss}
                icon={<MdSymbol>close</MdSymbol>}
                onClick={() => dispatch(snackbarDismissed(message.id))}
              />
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export function SnackbarHost() {
  const hydrated = useHydrated();
  const queuedMessage = useAppSelector(selectQueuedSnackbar);
  const message = hydrated ? queuedMessage : undefined;
  const [announcement, setAnnouncement] = useState<Announcement | null>(null);
  const { displayed, exiting, finishExit } = useExitingItem(message);

  return (
    <section className="snackbar-host" aria-label={copy.notifications}>
      <output {...snackbarBem({ element: "announcement" })} aria-live="polite" aria-atomic="true">
        {message && announcement?.id === message.id && (
          <span key={announcement.id}>{announcement.text}</span>
        )}
      </output>
      {displayed && (
        <Snackbar
          key={displayed.id}
          message={displayed}
          announce={setAnnouncement}
          exiting={exiting}
          onExited={finishExit}
        />
      )}
    </section>
  );
}
