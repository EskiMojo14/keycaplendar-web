import { materialShape } from "@kyralabs/m3e-shapes";
import { QueryErrorResetBoundary } from "@tanstack/react-query";
import { CatchBoundary, type ErrorComponentProps } from "@tanstack/react-router";
import { Suspense, useCallback, type ReactNode } from "react";
import BEMHelper from "react-bem-helper";

import { Button } from "#/shared/components/buttons/button";
import { EmptyState } from "#/shared/components/empty-state";
import { LoadingIndicator } from "#/shared/components/loading-indicator";
import { MdSymbol } from "#/shared/components/symbol";
import { useQueryRetry } from "#/shared/hooks/use-query-retry";

const bem = BEMHelper("statistics-boundary");
const backdrop = materialShape("Cookie4Sided");

export interface StatisticsBoundaryProps {
  /** What the statistics depend on. A change clears an error and loads them again. */
  resetKey: string;
  loading: string;
  error: string;
  retry: string;
  /** The level of the error's heading. */
  headingLevel?: 2 | 3;
  children: ReactNode;
}

/** Shows progress while the statistics inside load, and offers a retry if they fail. */
export function StatisticsBoundary({
  resetKey,
  loading,
  error: title,
  retry,
  headingLevel = 2,
  children,
}: StatisticsBoundaryProps) {
  // Stable, so that a rerender doesn't replace the error and drop its button's focus.
  const errorComponent = useCallback(
    ({ reset }: ErrorComponentProps) => (
      <LoadError title={title} retryLabel={retry} headingLevel={headingLevel} reset={reset} />
    ),
    [title, retry, headingLevel],
  );
  return (
    <QueryErrorResetBoundary>
      {() => (
        <CatchBoundary
          getResetKey={() => resetKey}
          errorComponent={errorComponent}
          onCatch={(error) => console.error(`${title}.`, error)}
        >
          <Suspense
            fallback={
              <div {...bem({ element: "loading" })}>
                <LoadingIndicator label={loading} />
              </div>
            }
          >
            {children}
          </Suspense>
        </CatchBoundary>
      )}
    </QueryErrorResetBoundary>
  );
}

interface LoadErrorProps {
  title: string;
  retryLabel: string;
  headingLevel: 2 | 3;
  reset: () => void;
}

function LoadError({ title, retryLabel, headingLevel, reset }: LoadErrorProps) {
  const retry = useQueryRetry(reset);
  return (
    <EmptyState
      backdrop={backdrop}
      icon={<MdSymbol>error</MdSymbol>}
      title={title}
      headingLevel={headingLevel}
      action={
        <Button color="outlined" onClick={retry}>
          {retryLabel}
        </Button>
      }
    />
  );
}
