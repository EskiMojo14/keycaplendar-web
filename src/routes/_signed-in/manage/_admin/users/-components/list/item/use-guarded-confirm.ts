import { useLayoutEffect, useRef } from "react";

import { useConfirm } from "#/shared/components/confirm/context";
import type { ConfirmOptions } from "#/shared/components/confirm/context";

interface GuardedConfirmOptions {
  /** Identifies what is being confirmed. If it changes, the open confirmation is cancelled. */
  guard: string;
  /** Runs once confirmed, using the latest render's values. */
  onConfirm: () => void;
}

/** Asks for confirmation of an action, unless what it applies to changes in the meantime. */
export function useGuardedConfirm({ guard, onConfirm }: GuardedConfirmOptions) {
  const confirm = useConfirm();
  const pending = useRef<{ guard: string; controller: AbortController } | null>(null);
  const latestOnConfirm = useRef(onConfirm);

  useLayoutEffect(() => {
    latestOnConfirm.current = onConfirm;
  }, [onConfirm]);

  useLayoutEffect(() => {
    if (pending.current && pending.current.guard !== guard) pending.current.controller.abort();
  }, [guard]);

  return async (options: Omit<ConfirmOptions, "signal">) => {
    const controller = new AbortController();
    pending.current = { guard, controller };
    if (await confirm({ ...options, signal: controller.signal })) latestOnConfirm.current();
  };
}
