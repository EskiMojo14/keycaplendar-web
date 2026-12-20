import { startTransition, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import type { ReactNode } from "react";

import * as copy from "#/routes/_signed-in/manage/data/-copy";
import { Button } from "#/shared/components/buttons/button";

const pageSize = 48;

interface DataPaginationProps<T> {
  items: ReadonlyArray<T>;
  children: (items: ReadonlyArray<T>) => ReactNode;
}

export function DataPagination<T>({ items, children }: DataPaginationProps<T>) {
  const [visibleCount, setVisibleCount] = useState(pageSize);
  const [buttonFocused, setButtonFocused] = useState(false);
  const sentinel = useRef<HTMLDivElement>(null);
  const pending = useRef(false);
  const hasMore = visibleCount < items.length;

  useLayoutEffect(() => {
    pending.current = false;
  });

  const loadMore = useCallback(() => {
    if (pending.current) return;
    pending.current = true;
    // A transition keeps the loaded items visible while the next page suspends,
    // such as on the stylesheets its rows link to.
    startTransition(() => setVisibleCount((count) => count + pageSize));
  }, []);

  useEffect(() => {
    const element = sentinel.current;
    if (!element || visibleCount >= items.length || typeof IntersectionObserver === "undefined")
      return undefined;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) loadMore();
      },
      { rootMargin: "400px" },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [items.length, loadMore, visibleCount]);

  return (
    <>
      {children(items.slice(0, visibleCount))}
      {(hasMore || buttonFocused) && (
        <div className="data-management-pagination" ref={sentinel}>
          <Button
            aria-disabled={!hasMore}
            aria-live="polite"
            color="outlined"
            onBlur={() => setButtonFocused(false)}
            onClick={loadMore}
            onFocus={() => setButtonFocused(true)}
          >
            {hasMore ? copy.loadMore : copy.allResultsLoaded}
          </Button>
        </div>
      )}
    </>
  );
}
