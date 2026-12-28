import { useCallback, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createRequiredContext } from "required-react-context";

export interface ConfirmOptions {
  title: string;
  description: string;
  /** Something to show below the description, such as a preview of the outcome. */
  content?: ReactNode;
  heroIcon?: ReactNode;
  confirmLabel: string;
  cancelLabel?: string;
  destructive?: boolean;
  signal?: AbortSignal;
}

export interface ConfirmContextValue {
  request: (owner: symbol, options: ConfirmOptions) => Promise<boolean>;
  cancelOwner: (owner: symbol) => void;
}

export const { ConfirmContext, useConfirmContext } =
  createRequiredContext<ConfirmContextValue>().with({
    name: "confirm",
    hookName: "useConfirmContext",
  });

export function useConfirm() {
  const context = useConfirmContext();
  const [owner] = useState(() => Symbol("confirm owner"));
  const mounted = useRef(true);

  useLayoutEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      context.cancelOwner(owner);
    };
  }, [context, owner]);

  return useCallback(
    (options: ConfirmOptions) =>
      mounted.current ? context.request(owner, options) : Promise.resolve(false),
    [context, owner],
  );
}
