import { CatchBoundary, type ErrorComponentProps } from "@tanstack/react-router";
import { createContext, Suspense, use, useEffect, useMemo, useRef } from "react";
import type { ReactNode, RefObject } from "react";
import BEMHelper from "react-bem-helper";

import { Button } from "#/shared/components/buttons/button";
import { LoadingIndicator } from "#/shared/components/loading-indicator";
import type { LazyModule } from "#/shared/lib/loading/lazy-module";

import * as copy from "./copy";

const bem = BEMHelper("lazy-content");

interface LazyContentContextValue {
  resetModule: () => void;
  revealed: RefObject<boolean>;
}

const LazyContentContext = createContext<LazyContentContextValue | null>(null);

export interface LazyContentProps<T> {
  module: LazyModule<T>;
  children: (module: T) => ReactNode;
}

/**
 * Loads a popup's or sheet's content when it first renders, with inline progress and retry. It
 * loads while rendering rather than in an effect, so content prepared in a hidden sheet loads too.
 * A failure from then is retried once when the sheet opens, rather than greeting the user with it.
 */
export function LazyContent<T>(props: LazyContentProps<T>) {
  const { reset: resetModule } = props.module;
  // A hidden sheet disconnects effects, so this is only true while the content can be seen.
  const revealed = useRef(false);
  useEffect(() => {
    revealed.current = true;
    return () => {
      revealed.current = false;
    };
  }, []);
  const context = useMemo(() => ({ resetModule, revealed }), [resetModule]);

  return (
    <LazyContentContext value={context}>
      <CatchBoundary
        getResetKey={() => "module"}
        errorComponent={LoadError}
        onCatch={(error) => console.error("Could not show a feature.", error)}
      >
        <Suspense
          fallback={
            <div {...bem()}>
              <LoadingIndicator label={copy.loading} />
            </div>
          }
        >
          <LoadedContent {...props} />
        </Suspense>
      </CatchBoundary>
    </LazyContentContext>
  );
}

function LoadedContent<T>({ module, children }: LazyContentProps<T>) {
  // Always call `use`: React reports an error if a retry skips it.
  return children(use(module.load()));
}

function LoadError({ reset }: ErrorComponentProps) {
  const context = use(LazyContentContext);
  if (!context) throw new Error("LoadError must be rendered by LazyContent.");
  const { resetModule, revealed } = context;

  useEffect(() => {
    // Runs before LazyContent's own effect when both are revealed together, so an error that
    // appears while the content is already visible is left for the user to retry.
    if (revealed.current) return;
    resetModule();
    reset();
  }, [resetModule, reset, revealed]);

  return (
    <div {...bem()}>
      <p role="alert">{copy.error}</p>
      <Button
        type="button"
        color="text"
        onClick={() => {
          resetModule();
          reset();
        }}
      >
        {copy.retry}
      </Button>
      <Button type="button" color="text" onClick={() => window.location.reload()}>
        {copy.reload}
      </Button>
    </div>
  );
}
