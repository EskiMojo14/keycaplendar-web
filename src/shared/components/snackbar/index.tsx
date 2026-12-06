import { useHydrated } from "@tanstack/react-router";
import { radEventListeners } from "rad-event-listeners";
import { useCallback, useEffectEvent, useLayoutEffect, useRef, useState } from "react";
import BEMHelper from "react-bem-helper";

import { Button } from "#/shared/components/buttons/button";
import { IconButton } from "#/shared/components/buttons/icon-button";
import { MdSymbol } from "#/shared/components/symbol";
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
  const pauseRef = useRef<() => void>(() => {});
  const exitingRef = useRef(exiting);
  const playSoundEffect = useSoundEffect();
  const playNotifySound = useEffectEvent(() => {
    if (message.sound !== "none") playSoundEffect(message.sound === "error" ? "error" : "notify");
  });

  useLayoutEffect(() => {
    const surface = surfaceRef.current;
    if (!surface) return undefined;

    let remaining = message.duration;
    let startedAt = 0;
    let timeout: ReturnType<typeof setTimeout> | undefined;
    let visible = false;
    let hovered = false;
    let active = true;
    let notified = false;
    previousFocusRef.current = document.activeElement;

    const pause = () => {
      if (timeout === undefined || remaining === null) return;
      clearTimeout(timeout);
      timeout = undefined;
      remaining = Math.max(0, remaining - (performance.now() - startedAt));
    };
    pauseRef.current = pause;

    const synchronize = () => {
      if (!active) return;
      if (exitingRef.current) {
        pause();
        return;
      }
      const canShow = !document.hidden && !document.querySelector("dialog:modal");
      if (canShow !== visible) {
        visible = canShow;
        if (visible) {
          surface.showPopover();
          // Showing again after the tab or a modal hid the message is not a new notification.
          if (!notified) {
            notified = true;
            playNotifySound();
          }
          const text = copy.announcement(message.message, !!message.action);
          if (document.ariaNotify) document.ariaNotify(text, { priority: "normal" });
          else announce({ id: message.id, text });
        } else {
          surface.hidePopover();
          announce(null);
        }
      }

      if (!visible || hovered || surface.contains(document.activeElement)) {
        pause();
      } else if (remaining !== null && timeout === undefined) {
        startedAt = performance.now();
        timeout = setTimeout(() => dispatch(snackbarDismissed(message.id)), remaining);
      }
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
      active = false;
      pause();
      observer.disconnect();
      listeners.abort();
      const restoreFocus = surface.contains(document.activeElement);
      if (visible) surface.hidePopover();
      const previousFocus = previousFocusRef.current;
      if (restoreFocus && previousFocus instanceof HTMLElement && previousFocus.isConnected) {
        previousFocus.focus();
      }
    };
  }, [message, announce, dispatch]);

  useLayoutEffect(() => {
    const surface = surfaceRef.current;
    if (!surface || !exiting) return undefined;

    exitingRef.current = true;
    pauseRef.current();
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
                aria-label={copy.dismiss}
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
  const [displayed, setDisplayed] = useState<SnackbarMessage>();
  const [exiting, setExiting] = useState(false);
  const finishExit = useCallback(() => {
    setDisplayed(undefined);
    setExiting(false);
  }, []);

  if (!displayed && message) {
    setDisplayed(message);
  } else if (displayed && displayed.id !== message?.id && !exiting) {
    setExiting(true);
  }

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
