import { useEffect, useEffectEvent, useState } from "react";
import type { ComponentType } from "react";

import { lazyModule } from "#/shared/lib/loading/lazy-module";
import { showSnackbar, snackbarDismissed } from "#/shared/lib/snackbar";
import { useAppDispatch } from "#/shared/store/hooks";

import * as copy from "./copy";

interface LazyDialogProps {
  open: boolean;
  onClose: () => void;
}

/** A dialog that is open but not loaded is loading, including when it is opened after failing. */
type LazyDialogState<Props> =
  | { status: "unloaded" }
  | { status: "loaded"; Dialog: ComponentType<Props> }
  | { status: "failed"; errorId: string };

interface LoadingChangeProps {
  /** Reports whether an opened dialog is still loading, so whatever opened it can show progress. */
  onLoadingChange?: (loading: boolean) => void;
}

/**
 * Loads a dialog when it is first opened, then keeps it mounted so it can animate closing. Call
 * `preload` when the user reaches for whatever opens it. If loading fails, it closes with a
 * snackbar that offers to reload the page, and opening it again retries. Await `load` before work
 * that should happen only if the dialog can open.
 */
export function lazyDialog<Props extends LazyDialogProps>(
  importDialog: () => Promise<ComponentType<Props>>,
) {
  const module = lazyModule(importDialog);

  async function load() {
    try {
      await module.load();
    } catch (error) {
      module.reset();
      throw error;
    }
  }

  function LazyDialog(props: Props & LoadingChangeProps) {
    const { open, onClose, onLoadingChange } = props;
    const dispatch = useAppDispatch();
    const [state, setState] = useState<LazyDialogState<Props>>({ status: "unloaded" });
    const loaded = state.status === "loaded";
    const errorId = state.status === "failed" ? state.errorId : null;
    // A preloaded dialog opens at once, without reporting that it is loading.
    const preloaded = open && !loaded ? module.loaded() : undefined;
    if (preloaded) setState({ status: "loaded", Dialog: preloaded });
    const waiting = open && !loaded && !preloaded;

    const fail = useEffectEvent((error: unknown) => {
      console.error("Could not load a dialog.", error);
      const snackbarId = dispatch(
        showSnackbar({
          message: copy.error,
          action: { label: copy.reload, onClick: () => window.location.reload() },
          sound: "error",
        }),
      );
      setState({ status: "failed", errorId: snackbarId });
      onClose();
    });
    const reportLoading = useEffectEvent((loading: boolean) => onLoadingChange?.(loading));

    // Dismiss the error once the user tries again or the dialog's owner unmounts.
    useEffect(() => {
      if (errorId === null || open) return undefined;
      return () => {
        dispatch(snackbarDismissed(errorId));
      };
    }, [dispatch, errorId, open]);

    useEffect(() => {
      if (!waiting) return undefined;
      let current = true;
      reportLoading(true);
      module.load().then(
        (Dialog) => {
          if (current) setState({ status: "loaded", Dialog });
        },
        (error: unknown) => {
          module.reset();
          if (current) fail(error);
        },
      );
      return () => {
        current = false;
        reportLoading(false);
      };
    }, [waiting]);

    return state.status === "loaded" && <state.Dialog {...props} />;
  }

  return Object.assign(LazyDialog, { preload: () => void module.preload(), load });
}
