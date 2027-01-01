import { useDebouncer } from "@tanstack/react-pacer";
import { useEffect, useEffectEvent, useRef, useState } from "react";

interface SearchDraftOptions {
  /** The query in the URL. */
  query: string;
  /** Writes a settled draft to the URL, resolving once the navigation finishes. */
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
  // The query written from here but not yet seen in the URL.
  const awaitedQuery = useRef<string | null>(null);
  const write = useDebouncer(
    (value: string) => {
      awaitedQuery.current = value;
      writeQuery(value).catch((error: unknown) => {
        if (awaitedQuery.current === value) awaitedQuery.current = null;
        console.error("Could not update the search query.", error);
      });
    },
    { wait: 300 },
  );
  const handleExternalChange = useEffectEvent(() => onExternalChange?.());

  useEffect(() => {
    const expected = awaitedQuery.current === query;
    // Writing the query already in the URL changes nothing, so the awaited query can outlive its
    // write. Forget it on any change, or returning to that query later would keep the wrong draft.
    awaitedQuery.current = null;
    if (expected) return;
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
