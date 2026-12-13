import { useEffect, useRef } from "react";

import { useFetchErrorSnackbar } from "#/routes/(keysets)/-components/use-fetch-error-snackbar";
import { Button } from "#/shared/components/buttons/button";

import * as copy from "./copy";

export interface KeysetPaginationProps {
  hasNextPage: boolean;
  isFetching: boolean;
  isFetchingNextPage: boolean;
  isFetchNextPageError: boolean;
  errorUpdatedAt: number;
  fetchNextPage: () => Promise<unknown>;
}

export function KeysetPagination({
  hasNextPage,
  isFetching,
  isFetchingNextPage,
  isFetchNextPageError,
  errorUpdatedAt,
  fetchNextPage,
}: KeysetPaginationProps) {
  const sentinel = useRef<HTMLDivElement>(null);
  useFetchErrorSnackbar({
    failed: isFetchNextPageError,
    errorUpdatedAt,
    message: copy.moreError,
    retryLabel: copy.retry,
    retry: fetchNextPage,
  });
  useEffect(() => {
    const element = sentinel.current;
    if (
      !element ||
      typeof IntersectionObserver === "undefined" ||
      !hasNextPage ||
      isFetching ||
      isFetchNextPageError
    )
      return undefined;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) void fetchNextPage();
      },
      { rootMargin: "400px" },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [hasNextPage, isFetching, isFetchNextPageError, fetchNextPage]);

  if (!hasNextPage) return null;
  return (
    <div className="search-results__more" ref={sentinel}>
      <Button
        color="outlined"
        disabled={isFetching}
        loading={isFetchingNextPage}
        onClick={() => void fetchNextPage()}
      >
        {isFetchNextPageError ? copy.retry : copy.loadMore}
      </Button>
    </div>
  );
}
