import { materialShape } from "@kyralabs/m3e-shapes";
import { QueryErrorResetBoundary, useQueryErrorResetBoundary } from "@tanstack/react-query";
import { CatchBoundary, getRouteApi, type ErrorComponentProps } from "@tanstack/react-router";
import { Suspense } from "react";
import BEMHelper from "react-bem-helper";

import * as copy from "#/routes/_signed-in/manage/keysets/-copy";
import {
  useKeysetReviewIssues,
  useReviewIssuesOpen,
} from "#/routes/_signed-in/manage/keysets/-review-issues";
import { ReviewIssueList } from "#/routes/_signed-in/manage/review/-components/review-issue-list";
import { useDismissReviewIssues } from "#/routes/_signed-in/manage/review/-use-dismiss-review-issues";
import { Button } from "#/shared/components/buttons/button";
import { EmptyState } from "#/shared/components/empty-state";
import { LoadingIndicator } from "#/shared/components/loading-indicator";
import { SideSheet } from "#/shared/components/side-sheet";
import { MdSymbol } from "#/shared/components/symbol";

const routeApi = getRouteApi("/_signed-in/manage/keysets/edit/$id");
const bem = BEMHelper("review-issues-sheet");
const emptyBackdrop = materialShape("Cookie9Sided");
const errorBackdrop = materialShape("SoftBurst");

function ReviewIssuesContent() {
  const { supabase } = routeApi.useRouteContext();
  const { data: issues } = useKeysetReviewIssues();
  const { dismiss, dismissing } = useDismissReviewIssues(supabase);
  if (!issues.length) {
    return (
      <EmptyState
        backdrop={emptyBackdrop}
        icon={<MdSymbol>task_alt</MdSymbol>}
        title={copy.reviewIssues.empty.title}
        supporting={copy.reviewIssues.empty.supporting}
        headingLevel={3}
      />
    );
  }
  return <ReviewIssueList issues={issues} onDismiss={dismiss} dismissing={dismissing} />;
}

function ReviewIssuesError({ reset }: ErrorComponentProps) {
  const queryReset = useQueryErrorResetBoundary();
  return (
    <EmptyState
      backdrop={errorBackdrop}
      backdropColor="error-container"
      icon={<MdSymbol>error</MdSymbol>}
      title={copy.reviewIssues.loadError}
      headingLevel={3}
      action={
        <Button
          color="tonal"
          onClick={() => {
            queryReset.reset();
            reset();
          }}
        >
          {copy.reviewIssues.retry}
        </Button>
      }
    />
  );
}

/**
 * Lists the open review issues for the keyset being edited beside the form, or in a modal on
 * narrower windows, so they can be checked and dismissed while editing.
 */
export function ReviewIssuesSheet() {
  const [open, setOpen] = useReviewIssuesOpen();
  return (
    <SideSheet open={open} onOpenChange={setOpen} title={copy.reviewIssues.title}>
      <div {...bem()}>
        <QueryErrorResetBoundary>
          <CatchBoundary
            getResetKey={() => "review-issues"}
            errorComponent={ReviewIssuesError}
            onCatch={(error) => console.error("Could not load review issues.", error)}
          >
            <Suspense fallback={<LoadingIndicator label={copy.reviewIssues.loading} />}>
              <ReviewIssuesContent />
            </Suspense>
          </CatchBoundary>
        </QueryErrorResetBoundary>
      </div>
    </SideSheet>
  );
}
