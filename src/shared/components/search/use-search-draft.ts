import { useDebouncer } from "@tanstack/react-pacer";
import { useEffectEvent, useLayoutEffect, useRef, useState } from "react";

interface SearchDraftOptions {
  /** The query in the URL. */
  query: string;
  /**
   * Writes a settled draft to the URL, resolving once the navigation, or one that replaced it, has
   * rendered.
   */
  writeQuery: (query: string) => Promise<void>;
  /** Runs when something else changes the query, such as browser Back, discarding the draft. */
  onExternalChange?: () => void;
}

/**
 * Lets a search box lead the URL: typing shows immediately and is written once it settles, while a
 * query that changes from elsewhere replaces the draft.
 */
export function useSearchDraft({ query, writeQuery, onExternalChange }: SearchDraftOptions) {
  const [draft, setDraft] = useState(query);
  // Queries being written from here. Several can be in flight if typing outpaces navigation.
  const pendingWrites = useRef(new Set<string>());
  const write = useDebouncer(
    async (value: string) => {
      pendingWrites.current.add(value);
      try {
        await writeQuery(value);
      } catch (error) {
        console.error("Could not update the search query.", error);
      } finally {
        pendingWrites.current.delete(value);
      }
    },
    { wait: 300 },
  );
  const handleExternalChange = useEffectEvent(() => onExternalChange?.());

  // A write settles straight after the router's layout effects, before passive effects would run.
  useLayoutEffect(() => {
    if (pendingWrites.current.has(query)) return;
    write.cancel();
    handleExternalChange();
    setDraft(query);
  }, [query, write]);

  function changeDraft(value: string) {
    setDraft(value);
    write.maybeExecute(value);
  }

  return { draft, changeDraft };
}
