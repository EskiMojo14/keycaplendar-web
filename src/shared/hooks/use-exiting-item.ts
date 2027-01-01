import { useCallback, useState } from "react";

interface ExitingItemState<Item> {
  item: Item;
  exiting: boolean;
}

/**
 * Keeps an item displayed until its exit animation finishes, then shows the one that replaced it.
 * Call `finishExit` once the displayed item has animated out.
 */
export function useExitingItem<Item extends { id: string }>(item: Item | undefined) {
  const [state, setState] = useState<ExitingItemState<Item>>();
  const finishExit = useCallback(() => setState(undefined), []);

  if (!state && item) {
    setState({ item, exiting: false });
  } else if (state && state.item.id !== item?.id && !state.exiting) {
    setState({ item: state.item, exiting: true });
  }

  return { displayed: state?.item, exiting: state?.exiting ?? false, finishExit };
}
