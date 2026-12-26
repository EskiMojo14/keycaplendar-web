import { useEffect, useEffectEvent, useState } from "react";
import type { ComponentType } from "react";

import { lazyModule } from "#/shared/lib/lazy-module";
import { showSnackbar } from "#/shared/lib/snackbar";
import { useAppDispatch } from "#/shared/store/hooks";

import * as copy from "./copy";

interface LazyDialogProps {
  open: boolean;
  onClose: () => void;
}

/**
 * Loads a dialog when it is first opened, then keeps it mounted so it can animate closing. Call
 * `preload` when the user reaches for whatever opens it. If loading fails, it closes with a
 * snackbar, so opening it again retries.
 */
export function lazyDialog<Props extends LazyDialogProps>(
  importDialog: () => Promise<ComponentType<Props>>,
) {
  const module = lazyModule(importDialog);

  function LazyDialog(props: Props) {
    const { open, onClose } = props;
    const dispatch = useAppDispatch();
    const [Dialog, setDialog] = useState<ComponentType<Props> | null>(null);
    const waiting = open && Dialog === null;

    const fail = useEffectEvent((error: unknown) => {
      console.error("Could not load a dialog.", error);
      dispatch(showSnackbar({ message: copy.error, sound: "error" }));
      onClose();
    });

    useEffect(() => {
      if (!waiting) return undefined;
      let current = true;
      module.load().then(
        (loaded) => {
          if (current) setDialog(() => loaded);
        },
        (error: unknown) => {
          module.reset();
          if (current) fail(error);
        },
      );
      return () => {
        current = false;
      };
    }, [waiting]);

    return Dialog && <Dialog {...props} />;
  }

  return Object.assign(LazyDialog, { preload: module.preload });
}
