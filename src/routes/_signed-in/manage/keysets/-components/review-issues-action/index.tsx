import { hashKey, QueryErrorResetBoundary, useQueryClient } from "@tanstack/react-query";
import { CatchBoundary, getRouteApi, type ErrorComponentProps } from "@tanstack/react-router";
import { Suspense, useEffect } from "react";

import { useFetchErrorSnackbar } from "#/routes/(keysets)/-components/use-fetch-error-snackbar";
import * as copy from "#/routes/_signed-in/manage/keysets/-copy";
import {
  useKeysetReviewIssues,
  useReviewIssuesOpen,
} from "#/routes/_signed-in/manage/keysets/-review-issues";
import { getReviewSubjects } from "#/routes/_signed-in/manage/review/-query";
import { Badge, BadgedBox } from "#/shared/components/badge";
import { IconButton } from "#/shared/components/buttons/icon-button";
import { MdSymbol } from "#/shared/components/symbol";

const routeApi = getRouteApi("/_signed-in/manage/keysets/edit/$id");

interface ToggleProps {
  count?: number;
}

function ReviewIssuesToggle({ count }: ToggleProps) {
  const [open, setOpen] = useReviewIssuesOpen();
  return (
    <IconButton
      type="button"
      color="standard"
      aria-haspopup="dialog"
      aria-expanded={open}
      aria-description={count ? copy.reviewIssues.count(count) : undefined}
      tooltip={copy.reviewIssues.toggle}
      tooltipOpts={{ placement: "bottom" }}
      icon={
        <BadgedBox badge={count ? <Badge>{count}</Badge> : undefined}>
          <MdSymbol>rate_review</MdSymbol>
        </BadgedBox>
      }
      onClick={() => setOpen(!open)}
    />
  );
}

function ReviewIssuesCount() {
  const { data: issues } = useKeysetReviewIssues();
  const [open] = useReviewIssuesOpen();
  // Keeps the toggle while the sheet is open, so it can close the sheet after the last dismissal.
  if (!issues.length && !open) return null;
  return <ReviewIssuesToggle count={issues.length} />;
}

/**
 * Keeps the toggle without a count when the issues fail to load, so the sheet can explain the
 * failure, and reports it while the sheet is closed. Recovers once the issues load again.
 */
function ReviewIssuesActionError({ reset }: ErrorComponentProps) {
  const { supabase } = routeApi.useRouteContext();
  const queryClient = useQueryClient();
  const [open] = useReviewIssuesOpen();
  const { queryKey } = getReviewSubjects(supabase);
  const queryHash = hashKey(queryKey);
  useEffect(
    () =>
      queryClient.getQueryCache().subscribe(({ query }) => {
        if (query.queryHash === queryHash && query.state.status === "success") reset();
      }),
    [queryClient, queryHash, reset],
  );
  useFetchErrorSnackbar({
    failed: !open,
    errorUpdatedAt: 0,
    message: copy.reviewIssues.loadError,
    retryLabel: copy.reviewIssues.retry,
    retry: () => queryClient.refetchQueries({ queryKey, exact: true }),
  });
  return <ReviewIssuesToggle />;
}

/** Opens the editor's review issues sheet, badged with how many issues are left. */
export function ReviewIssuesAction() {
  return (
    <QueryErrorResetBoundary>
      {() => (
        <CatchBoundary
          getResetKey={() => "review-issues"}
          errorComponent={ReviewIssuesActionError}
          onCatch={(error) => console.error("Could not load review issues.", error)}
        >
          <Suspense fallback={null}>
            <ReviewIssuesCount />
          </Suspense>
        </CatchBoundary>
      )}
    </QueryErrorResetBoundary>
  );
}
