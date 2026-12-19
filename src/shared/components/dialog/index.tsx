import type { PayloadAction } from "@reduxjs/toolkit";
import { radEventListeners } from "rad-event-listeners";
/*
 * Adapted from EskiMojo14/eskimojo at bb4776b4d2060e4dfebc57dc79dc37899b6cce3e.
 * Copyright (c) 2026 eskimojo. Licensed under MIT; see THIRD_PARTY_NOTICES.
 */
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ComponentProps,
  type ReactNode,
  type Ref,
} from "react";
import BEMHelper from "react-bem-helper";
import { useLocalSlice } from "use-local-slice";

import type { DensityPreference } from "#/shared/constants/preferences";
import { mergeRefs } from "#/shared/lib/merge-refs";
import { code } from "#/utils";

const dialogBem = BEMHelper("dialog");

interface DialogLabels {
  titleId: string;
  descriptionId?: string;
}

const DialogContentContext = createContext<((labels: DialogLabels | null) => void) | null>(null);

export type DialogClose = (returnValue?: string) => void;

export interface DialogControls {
  close: DialogClose;
  requestClose: DialogClose;
}

interface DialogChildrenProps {
  children: DialogProps["children"];
  controls: DialogControls;
}

function DialogChildren({ children, controls }: DialogChildrenProps) {
  return typeof children === "function" ? children(controls) : children;
}

let topLayerExitSupported: boolean | undefined;
let topLayerExitSupportMethod: typeof CSS.supports | undefined;

function supportsTopLayerExit() {
  const supportMethod = CSS.supports;

  if (topLayerExitSupported !== undefined && topLayerExitSupportMethod === supportMethod) {
    return topLayerExitSupported;
  }

  topLayerExitSupportMethod = supportMethod;

  if (
    !supportMethod("overlay", "auto") ||
    !supportMethod("transition-behavior", "allow-discrete")
  ) {
    topLayerExitSupported = false;

    return false;
  }

  // Some browsers parse allow-discrete without actually transitioning display.
  const probe = document.createElement("div");
  probe.style.cssText = code.css`transition: display 1s allow-discrete !important; display: block;`;
  document.body.append(probe);
  const initialDisplay = getComputedStyle(probe).display;
  probe.style.display = "none";
  topLayerExitSupported =
    initialDisplay === "block" && getComputedStyle(probe).display === initialDisplay;
  probe.remove();

  return topLayerExitSupported;
}

export interface DialogProps {
  open: boolean;
  ref?: Ref<HTMLDialogElement>;
  /**
   * Use `alert` for interruptions that need a response, such as confirmations;
   * it sets the `alertdialog` role. Forms and other workflows use `standard`.
   */
  variant?: "standard" | "alert";
  /**
   * Overrides the surrounding density. Alert dialogs default to `medium`, because
   * MD3 advises against densifying alerts; standard dialogs inherit it.
   */
  density?: DensityPreference;
  onClose?: ComponentProps<"dialog">["onClose"];
  onCancel?: ComponentProps<"dialog">["onCancel"];
  closedby?: ComponentProps<"dialog">["closedby"];
  children: ReactNode | ((controls: DialogControls) => ReactNode);
  className?: string;
  "aria-label"?: string;
  "aria-labelledby"?: string;
  "aria-describedby"?: string;
}

interface DialogLifecycleState {
  exitPhase: "idle" | "closing";
  returnValue: string | undefined;
}

interface BackdropPress {
  pointerId: number;
  startedOutside: boolean;
}

const initialDialogLifecycleState: DialogLifecycleState = {
  exitPhase: "idle",
  returnValue: undefined,
};

const dialogLifecycleSlice = {
  initialState: initialDialogLifecycleState,
  reducers: {
    exitStarted(state: DialogLifecycleState, action: PayloadAction<string | undefined>) {
      state.exitPhase = "closing";
      state.returnValue = action.payload;
    },
    exitFinished(state: DialogLifecycleState) {
      state.exitPhase = "idle";
      state.returnValue = undefined;
    },
  },
};

function useDialogLifecycle({ open, closedby }: Pick<DialogProps, "open" | "closedby">) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const closeRef = useRef<DialogClose | null>(null);
  const requestRef = useRef<{ returnValue?: string } | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const [lifecycle, transition] = useLocalSlice(dialogLifecycleSlice);
  const close = useCallback((returnValue?: string) => closeRef.current?.(returnValue), []);
  const restoreFocus = useCallback(() => {
    const previousFocus = previousFocusRef.current;
    previousFocusRef.current = null;
    if (previousFocus?.isConnected && !document.querySelector("dialog:modal")) {
      previousFocus.focus();
    }
  }, []);

  const requestClose = useCallback((returnValue?: string) => {
    const dialog = dialogRef.current;

    if (!dialog?.open || dialog.hasAttribute("data-closing")) return;

    requestRef.current = { returnValue };

    try {
      if (typeof dialog.requestClose === "function") {
        dialog.requestClose(returnValue);
      } else if (dialog.dispatchEvent(new Event("cancel", { cancelable: true }))) {
        closeRef.current?.(returnValue);
      }
    } finally {
      requestRef.current = null;
    }
  }, []);

  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    let backdropPress: BackdropPress | null = null;

    const closeDialog: DialogClose = (returnValue) => {
      if (!dialog?.open || dialog.hasAttribute("data-closing")) return;

      if (supportsTopLayerExit()) {
        dialog.close(returnValue);

        return;
      }

      // Mark the DOM synchronously so repeated close requests are ignored before React commits.
      dialog.setAttribute("data-closing", "");
      transition.exitStarted(returnValue);
    };

    const isOutsideDialog = (event: PointerEvent) => {
      if (!dialog) return false;

      const bounds = dialog.getBoundingClientRect();

      return (
        event.clientX < bounds.left ||
        event.clientX > bounds.right ||
        event.clientY < bounds.top ||
        event.clientY > bounds.bottom
      );
    };

    const handlePointerDown = (event: PointerEvent) => {
      if (event.button !== 0 || !event.isPrimary) return;

      backdropPress = {
        pointerId: event.pointerId,
        startedOutside: isOutsideDialog(event),
      };
    };

    const handlePointerUp = (event: PointerEvent) => {
      if (backdropPress?.pointerId !== event.pointerId) return;

      const pressedOutside = backdropPress.startedOutside;
      backdropPress = null;

      if (
        pressedOutside &&
        isOutsideDialog(event) &&
        closedby === "any" &&
        dialog &&
        !Reflect.has(dialog, "closedBy")
      ) {
        requestClose();
      }
    };

    const handlePointerCancel = (event: PointerEvent) => {
      if (backdropPress?.pointerId === event.pointerId) backdropPress = null;
    };

    let unsubscribeDialog: (() => void) | undefined;

    if (dialog) {
      closeRef.current = closeDialog;
      unsubscribeDialog = radEventListeners(dialog, {
        pointerdown: handlePointerDown,
        pointerup: handlePointerUp,
        pointercancel: handlePointerCancel,
      });

      if (open && !dialog.open) {
        if (document.activeElement instanceof HTMLElement) {
          previousFocusRef.current = document.activeElement;
        }
        dialog.showModal();
      } else if (open && dialog.hasAttribute("data-closing")) {
        dialog.removeAttribute("data-closing");
        transition.exitFinished();
      } else if (!open && dialog.open) {
        closeDialog();
      }
    }

    return () => {
      closeRef.current = null;
      unsubscribeDialog?.();
    };
  }, [open, closedby, requestClose, transition]);

  useEffect(() => {
    if (lifecycle.exitPhase !== "closing") return undefined;
    const dialog = dialogRef.current;

    if (!dialog) return undefined;

    let cancelled = false;
    let finished = false;
    let timeout: ReturnType<typeof setTimeout> | undefined;

    const finishClosing = () => {
      if (cancelled || finished) return;
      finished = true;
      clearTimeout(timeout);

      if (dialog.open) dialog.close(lifecycle.returnValue);
      dialog.removeAttribute("data-closing");
      transition.exitFinished();
    };

    timeout = setTimeout(finishClosing, 2000);
    const exitAnimations = dialog
      .getAnimations({ subtree: true })
      .filter((animation) => animation.effect?.getComputedTiming().endTime !== Infinity);
    void Promise.allSettled(exitAnimations.map((animation) => animation.finished)).then(
      finishClosing,
    );

    return () => {
      cancelled = true;
      clearTimeout(timeout);
    };
  }, [lifecycle.exitPhase, lifecycle.returnValue, transition]);

  return {
    close,
    restoreFocus,
    dialogRef,
    exitFinished: transition.exitFinished,
    isClosing: lifecycle.exitPhase === "closing",
    requestClose,
    requestRef,
  };
}

export function Dialog({
  open,
  ref,
  variant = "standard",
  density = variant === "alert" ? "medium" : undefined,
  onClose,
  onCancel,
  closedby = "any",
  children,
  className,
  "aria-label": ariaLabel,
  "aria-labelledby": ariaLabelledBy,
  "aria-describedby": ariaDescribedBy,
}: DialogProps) {
  const [labels, setLabels] = useState<DialogLabels | null>(null);

  const { close, restoreFocus, dialogRef, exitFinished, isClosing, requestClose, requestRef } =
    useDialogLifecycle({ open, closedby });

  return (
    <dialog
      {...dialogBem({ extra: className })}
      ref={mergeRefs(dialogRef, ref)}
      role={variant === "alert" ? "alertdialog" : undefined}
      data-density={density}
      data-closing={isClosing ? "" : undefined}
      aria-label={ariaLabel}
      aria-labelledby={ariaLabelledBy ?? (ariaLabel ? undefined : labels?.titleId)}
      aria-describedby={ariaDescribedBy ?? labels?.descriptionId}
      closedby={closedby}
      onClose={(event) => {
        exitFinished();
        onClose?.(event);
        queueMicrotask(restoreFocus);
      }}
      onCancel={(event) => {
        onCancel?.(event);

        if (event.defaultPrevented) return;

        if (closedby === "none" && !requestRef.current) {
          event.preventDefault();
        } else if (!supportsTopLayerExit()) {
          event.preventDefault();
          close(requestRef.current?.returnValue);
        }
      }}
    >
      <DialogContentContext value={setLabels}>
        <div {...dialogBem({ element: "container" })}>
          <DialogChildren controls={{ close, requestClose }}>{children}</DialogChildren>
        </div>
      </DialogContentContext>
    </dialog>
  );
}

export interface DialogContentProps {
  title: ReactNode;
  description?: ReactNode;
  headerContent?: ReactNode;
  children: ReactNode;
  heroIcon?: ReactNode;
  fullBleed?: boolean;
  actions?: ReactNode;
  error?: ReactNode;
  className?: string;
}

export function DialogContent({
  title,
  description,
  headerContent,
  children,
  heroIcon,
  fullBleed = false,
  actions,
  error,
  className,
}: DialogContentProps) {
  const titleId = useId();
  const descriptionId = useId();
  const setLabels = useContext(DialogContentContext);
  const bodyRef = useRef<HTMLDivElement>(null);
  const [isOverflowing, setIsOverflowing] = useState(false);
  const hasDescription = description !== undefined && description !== null && description !== false;

  useEffect(() => {
    setLabels?.({ titleId, descriptionId: hasDescription ? descriptionId : undefined });

    return () => setLabels?.(null);
  }, [setLabels, titleId, descriptionId, hasDescription]);

  useEffect(() => {
    const body = bodyRef.current;

    if (!body) return undefined;

    const updateOverflow = () => setIsOverflowing(body.scrollHeight > body.clientHeight);
    const resizeObserver = new ResizeObserver(updateOverflow);
    const observeChildren = () => {
      for (const child of body.children) {
        resizeObserver.observe(child);
      }
    };
    const mutationObserver = new MutationObserver(() => {
      observeChildren();
      updateOverflow();
    });

    resizeObserver.observe(body);
    observeChildren();
    mutationObserver.observe(body, {
      attributes: true,
      characterData: true,
      childList: true,
      subtree: true,
    });
    updateOverflow();

    return () => {
      mutationObserver.disconnect();
      resizeObserver.disconnect();
    };
  }, []);

  return (
    <div {...dialogBem({ element: "surface", extra: className })}>
      <header
        {...dialogBem({
          element: "header",
          modifiers: heroIcon ? "with-hero-icon" : undefined,
        })}
      >
        {heroIcon && (
          <div {...dialogBem({ element: "hero-icon" })} aria-hidden="true">
            {heroIcon}
          </div>
        )}
        <h1 {...dialogBem({ element: "title" })} id={titleId}>
          {title}
        </h1>
        {hasDescription && (
          <div {...dialogBem({ element: "description" })} id={descriptionId}>
            {description}
          </div>
        )}
        {headerContent}
      </header>
      <div
        {...dialogBem({
          element: "body",
          modifiers: [
            ...(fullBleed ? ["full-bleed"] : []),
            ...(isOverflowing ? ["overflowing"] : []),
          ],
        })}
        ref={bodyRef}
      >
        {children}
      </div>
      {(actions || error) && (
        <footer {...dialogBem({ element: "actions" })}>
          <div {...dialogBem({ element: "error" })} role="alert">
            {error}
          </div>
          {actions}
        </footer>
      )}
    </div>
  );
}
