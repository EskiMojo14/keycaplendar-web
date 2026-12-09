import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";

import type { KeysetGridEntry, KeysetGroupBy } from "./keyset-group";

interface GridContents {
  entries: Array<KeysetGridEntry>;
  groupBy: KeysetGroupBy | undefined;
}

export function useKeysetGridTransition<ElementType extends HTMLElement = HTMLOListElement>(
  entries: Array<KeysetGridEntry>,
  groupBy?: KeysetGroupBy,
) {
  const [displayed, setDisplayed] = useState<GridContents>({ entries, groupBy });
  const requested = useRef<GridContents>({ entries, groupBy });
  const gridRef = useRef<ElementType>(null);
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
    if (requested.current.entries === entries && requested.current.groupBy === groupBy) return;
    requested.current = { entries, groupBy };
    const generation = ++generationRef.current;
    transitionRef.current?.skipTransition();
    transitionRef.current = null;
    if (displayed.entries === entries && displayed.groupBy === groupBy) return;

    const unchangedPrefix =
      displayed.groupBy === groupBy &&
      displayed.entries.length <= entries.length &&
      displayed.entries.every(
        ({ keyset, group }, index) =>
          keyset.id === entries[index]?.keyset.id && group === entries[index]?.group,
      );
    const grid = gridRef.current;
    if (
      unchangedPrefix ||
      !grid?.startViewTransition ||
      matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      setDisplayed({ entries, groupBy });
      return;
    }

    const transition = grid.startViewTransition({
      types: ["keyset-results"],
      update: () => {
        if (generationRef.current !== generation) return;
        flushSync(() => setDisplayed({ entries, groupBy }));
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
  }, [displayed, entries, groupBy]);

  return { displayedEntries: displayed.entries, displayedGroupBy: displayed.groupBy, gridRef };
}
