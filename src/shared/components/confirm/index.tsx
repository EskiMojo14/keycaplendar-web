import type { PayloadAction } from "@reduxjs/toolkit";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, type ReactNode } from "react";
import BEMHelper from "react-bem-helper";
import { useLocalSlice } from "use-local-slice";

import { Button } from "#/shared/components/buttons/button";
import { Dialog, DialogContent } from "#/shared/components/dialog";

import { ConfirmContext } from "./context";
import type { ConfirmOptions } from "./context";
import * as copy from "./copy";

const confirmBem = BEMHelper("confirm");

interface ConfirmPrompt {
  id: number;
  title: string;
  description: string;
  content?: ReactNode;
  heroIcon?: ReactNode;
  confirmLabel: string;
  cancelLabel?: string;
  destructive?: boolean;
}

interface ConfirmState {
  phase: "idle" | "open" | "closing";
  queue: Array<ConfirmPrompt>;
}

interface CancelledRequest {
  id: number;
  waitForClose: boolean;
}

const initialState: ConfirmState = { phase: "idle", queue: [] };
const confirmSlice = {
  initialState,
  reducers: {
    requested(state: ConfirmState, action: PayloadAction<ConfirmPrompt>) {
      state.queue.push(action.payload);
      if (state.phase === "idle") state.phase = "open";
    },
    cancelled(state: ConfirmState, action: PayloadAction<CancelledRequest>) {
      const { id, waitForClose } = action.payload;
      if (state.queue[0]?.id === id && waitForClose) {
        state.phase = "closing";
        return;
      }
      state.queue = state.queue.filter((prompt) => prompt.id !== id);
      if (state.phase === "open" && state.queue.length === 0) state.phase = "idle";
    },
    closingStarted(state: ConfirmState, action: PayloadAction<number>) {
      if (state.queue[0]?.id === action.payload) state.phase = "closing";
    },
    exitFinished(state: ConfirmState, action: PayloadAction<number>) {
      if (state.queue[0]?.id !== action.payload) return;
      state.queue.shift();
      state.phase = state.queue.length > 0 ? "open" : "idle";
    },
  },
};

interface PendingRequest {
  owner: symbol;
  resolve: (confirmed: boolean) => void;
  removeAbort: () => void;
}

export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [state, transition] = useLocalSlice(confirmSlice);
  const pendingRef = useRef(new Map<number, PendingRequest>());
  const nextIdRef = useRef(0);
  const activeIdRef = useRef<number | null>(null);
  const shownIdRef = useRef<number | null>(null);
  const closingIdRef = useRef<number | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const mountedRef = useRef(false);
  const active = state.queue[0];

  useLayoutEffect(() => {
    activeIdRef.current = active?.id ?? null;
    shownIdRef.current = null;
    closingIdRef.current = null;
  }, [active?.id]);

  useEffect(() => {
    mountedRef.current = true;
    const pending = pendingRef.current;
    return () => {
      mountedRef.current = false;
      for (const request of pending.values()) {
        request.removeAbort();
        request.resolve(false);
      }
      pending.clear();
    };
  }, []);

  useEffect(() => {
    if (active && state.phase === "open" && dialogRef.current?.open) {
      shownIdRef.current = active.id;
      cancelRef.current?.focus();
    }
  }, [active, state.phase]);

  const settle = useCallback((id: number, confirmed: boolean) => {
    const request = pendingRef.current.get(id);
    if (!request) return;
    pendingRef.current.delete(id);
    request.removeAbort();
    request.resolve(confirmed);
  }, []);

  const cancelRequest = useCallback(
    (id: number) => {
      if (!pendingRef.current.has(id)) return;
      settle(id, false);
      const waitForClose =
        activeIdRef.current === id &&
        (dialogRef.current?.open || shownIdRef.current === id || closingIdRef.current === id);
      transition.cancelled({ id, waitForClose });
    },
    [settle, transition],
  );

  const request = useCallback(
    (owner: symbol, options: ConfirmOptions) => {
      if (options.signal?.aborted) return Promise.resolve(false);
      const { promise, resolve } = Promise.withResolvers<boolean>();
      const id = nextIdRef.current++;
      const abort = () => cancelRequest(id);
      options.signal?.addEventListener("abort", abort, { once: true });
      pendingRef.current.set(id, {
        owner,
        resolve,
        removeAbort: () => options.signal?.removeEventListener("abort", abort),
      });
      transition.requested({
        id,
        title: options.title,
        description: options.description,
        content: options.content,
        heroIcon: options.heroIcon,
        confirmLabel: options.confirmLabel,
        cancelLabel: options.cancelLabel,
        destructive: options.destructive,
      });
      return promise;
    },
    [cancelRequest, transition],
  );

  const cancelOwner = useCallback(
    (owner: symbol) => {
      for (const [id, pending] of pendingRef.current) {
        if (pending.owner === owner) cancelRequest(id);
      }
    },
    [cancelRequest],
  );
  const context = useMemo(() => ({ request, cancelOwner }), [request, cancelOwner]);

  function handleClose(dialog: HTMLDialogElement, id: number) {
    closingIdRef.current = id;
    transition.closingStarted(id);
    const confirmed = dialog.returnValue === "confirmed";
    dialog.returnValue = "";
    settle(id, confirmed);
    const animations = dialog
      .getAnimations({ subtree: true })
      .filter((animation) => animation.effect?.getComputedTiming().endTime !== Infinity);
    const deadline = Promise.withResolvers<void>();
    const timeout = setTimeout(deadline.resolve, 2000);
    void Promise.race([
      Promise.allSettled(animations.map((animation) => animation.finished)),
      deadline.promise,
    ]).then(() => {
      clearTimeout(timeout);
      if (mountedRef.current) transition.exitFinished(id);
    });
  }

  return (
    <ConfirmContext value={context}>
      {children}
      {active && (
        <Dialog
          key={active.id}
          ref={dialogRef}
          variant="alert"
          open={state.phase === "open"}
          closedby="closerequest"
          onClose={(event) => handleClose(event.currentTarget, active.id)}
        >
          {({ close }) => (
            <DialogContent
              title={active.title}
              description={active.description}
              heroIcon={active.heroIcon}
              actions={
                <>
                  <Button
                    ref={cancelRef}
                    color="text"
                    onClick={() => {
                      closingIdRef.current = active.id;
                      transition.closingStarted(active.id);
                      close();
                    }}
                  >
                    {active.cancelLabel ?? copy.cancel}
                  </Button>
                  <Button
                    {...confirmBem({
                      element: "action",
                      modifiers: active.destructive ? ["destructive"] : [],
                    })}
                    onClick={() => {
                      closingIdRef.current = active.id;
                      transition.closingStarted(active.id);
                      close("confirmed");
                    }}
                  >
                    {active.confirmLabel}
                  </Button>
                </>
              }
            >
              {active.content}
            </DialogContent>
          )}
        </Dialog>
      )}
    </ConfirmContext>
  );
}
