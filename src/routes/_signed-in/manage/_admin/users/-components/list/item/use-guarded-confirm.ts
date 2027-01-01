import { useLayoutEffect, useRef } from "react";

import { useConfirm } from "#/shared/components/confirm/context";
import type { ConfirmOptions } from "#/shared/components/confirm/context";

interface GuardedConfirmOptions {
  /** Identifies what is being confirmed. If it changes, the open confirmation is cancelled. */
  guard: string;
  /** Runs once confirmed, using the latest render's values. */
  onConfirm: () => void;
}

/**
 * Asks for confirmation of an action, unless what it applies to changes in the meantime. Requests
 * made while one is pending are ignored.
 */
export function useGuardedConfirm({ guard, onConfirm }: GuardedConfirmOptions) {
  const confirm = useConfirm();
  const pending = useRef<{ guard: string; controller: AbortController } | null>(null);
  const latest = useRef({ guard, onConfirm });

  useLayoutEffect(() => {
    latest.current = { guard, onConfirm };
    if (pending.current && pending.current.guard !== guard) pending.current.controller.abort();
  }, [guard, onConfirm]);

  return async (options: Omit<ConfirmOptions, "signal">) => {
    if (pending.current) return;
    const controller = new AbortController();
    const { signal } = controller;
    pending.current = { guard, controller };
    const confirmed = await confirm({ ...options, signal });
    pending.current = null;
    // The guard can change after the dialog is confirmed but before this runs.
    if (confirmed && !signal.aborted && latest.current.guard === guard) latest.current.onConfirm();
  };
}
