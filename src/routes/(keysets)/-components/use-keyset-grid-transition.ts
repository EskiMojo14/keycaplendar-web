import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";

import type { KeysetGridEntry, KeysetGroupBy } from "./keyset-group";

interface GridContents {
  entries: Array<KeysetGridEntry>;
  groupBy: KeysetGroupBy | undefined;
}

/**
 * Holds each snapshot animation at its end state, then ends the view transition once all have settled.
 *
 * If the page is busy as an animation finishes, Chrome can briefly draw it back at its start, so
 * cards jump to their old positions for a frame. Removing the snapshots while the animations are
 * still running avoids that moment.
 */
function endBeforeAnimationsFinish(scope: HTMLElement, transition: ViewTransition) {
  const holdFactor = 4;
  const held: Array<{ animation: Animation; duration: number }> = [];
  for (const animation of scope.getAnimations({ subtree: true })) {
    const { effect } = animation;
    if (!(effect instanceof KeyframeEffect)) continue;
    if (!effect.pseudoElement?.startsWith("::view-transition")) continue;
    const { duration } = effect.getTiming();
    if (typeof duration !== "number" || duration <= 0) continue;
    const keyframes = effect.getKeyframes().map(({ computedOffset, ...keyframe }) => ({
      ...keyframe,
      offset: computedOffset / holdFactor,
    }));
    const last = keyframes.at(-1);
    if (!last) continue;
    effect.setKeyframes([...keyframes, { ...last, offset: 1 }]);
    effect.updateTiming({ duration: duration * holdFactor });
    held.push({ animation, duration });
  }
  if (held.length === 0) return;

  const endWhenSettled = () => {
    // A busy page can start the animations late, so measure their own progress.
    const remaining = Math.max(
      ...held.map(({ animation, duration }) =>
        animation.playState === "running" ? duration - Number(animation.currentTime ?? 0) : 0,
      ),
    );
    if (remaining > 0) setTimeout(endWhenSettled, remaining);
    else transition.skipTransition();
  };
  endWhenSettled();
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
    void transition.ready.then(
      () => endBeforeAnimationsFinish(grid, transition),
      (error: unknown) => {
        if (!(error instanceof DOMException && error.name === "AbortError")) {
          console.error("Keyset results view transition could not start.", error);
        }
      },
    );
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
