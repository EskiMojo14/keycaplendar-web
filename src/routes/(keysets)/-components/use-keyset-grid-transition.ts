import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";

import type { Keyset } from "#/shared/lib/keysets";

import type { KeysetGroupBy } from "./keyset-group";

interface GridContents {
  keysets: Array<Keyset>;
  groupBy: KeysetGroupBy | undefined;
}

export function useKeysetGridTransition(keysets: Array<Keyset>, groupBy?: KeysetGroupBy) {
  const [displayed, setDisplayed] = useState<GridContents>({ keysets, groupBy });
  const requested = useRef<GridContents>({ keysets, groupBy });
  const gridRef = useRef<HTMLOListElement>(null);
  const transitionRef = useRef<ViewTransition | null>(null);
  const generationRef = useRef(0);

  useEffect(
    () => () => {
      generationRef.current += 1;
      transitionRef.current?.skipTransition();
    },
    [],
  );

  useLayoutEffect(() => {
    if (requested.current.keysets === keysets && requested.current.groupBy === groupBy) return;
    requested.current = { keysets, groupBy };
    const generation = ++generationRef.current;
    transitionRef.current?.skipTransition();
    transitionRef.current = null;
    if (displayed.keysets === keysets && displayed.groupBy === groupBy) return;

    const sameOrder =
      displayed.groupBy === groupBy &&
      displayed.keysets.length === keysets.length &&
      displayed.keysets.every((keyset, index) => keyset.id === keysets[index]?.id);
    const grid = gridRef.current;
    if (
      sameOrder ||
      !grid?.startViewTransition ||
      matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      setDisplayed({ keysets, groupBy });
      return;
    }

    const transition = grid.startViewTransition({
      types: ["keyset-results"],
      update: () => {
        if (generationRef.current !== generation) return;
        flushSync(() => setDisplayed({ keysets, groupBy }));
      },
    });
    transitionRef.current = transition;
    void transition.ready.catch((error: unknown) => {
      if (!(error instanceof DOMException && error.name === "AbortError")) {
        console.error("Keyset results view transition could not start.", error);
      }
    });
    const clearTransition = () => {
      if (transitionRef.current === transition) transitionRef.current = null;
    };
    void Promise.all([transition.updateCallbackDone, transition.finished]).then(
      clearTransition,
      (error: unknown) => {
        console.error("Keyset results view transition update failed.", error);
        clearTransition();
      },
    );
  }, [displayed, keysets, groupBy]);

  return { displayedKeysets: displayed.keysets, displayedGroupBy: displayed.groupBy, gridRef };
}
