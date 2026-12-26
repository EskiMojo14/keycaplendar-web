import { CatchBoundary, type ErrorComponentProps } from "@tanstack/react-router";
import { createContext, Suspense, use } from "react";
import type { ReactNode } from "react";
import BEMHelper from "react-bem-helper";

import { Button } from "#/shared/components/buttons/button";
import { CircularProgress } from "#/shared/components/progress";
import type { LazyModule } from "#/shared/lib/lazy-module";

import * as copy from "./copy";

const bem = BEMHelper("lazy-content");
const ResetModuleContext = createContext<() => void>(() => {});

export interface LazyContentProps<T> {
  module: LazyModule<T>;
  children: (module: T) => ReactNode;
}

/**
 * Loads a popup's or sheet's content when it first renders, with inline progress and retry. It
 * loads while rendering rather than in an effect, so content prepared in a hidden sheet loads too.
 */
export function LazyContent<T>(props: LazyContentProps<T>) {
  return (
    <ResetModuleContext value={props.module.reset}>
      <CatchBoundary
        getResetKey={() => "module"}
        errorComponent={LoadError}
        onCatch={(error) => console.error("Could not show a feature.", error)}
      >
        <Suspense
          fallback={
            <div {...bem()}>
              <CircularProgress label={copy.loading} />
            </div>
          }
        >
          <LoadedContent {...props} />
        </Suspense>
      </CatchBoundary>
    </ResetModuleContext>
  );
}

function LoadedContent<T>({ module, children }: LazyContentProps<T>) {
  return children(module.loaded() ?? use(module.load()));
}

function LoadError({ reset }: ErrorComponentProps) {
  const resetModule = use(ResetModuleContext);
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
    </div>
  );
}
