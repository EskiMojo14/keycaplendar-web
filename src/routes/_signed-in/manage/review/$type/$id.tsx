import { materialShape } from "@kyralabs/m3e-shapes";
import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";

import { ReviewSubjectDetail } from "#/routes/_signed-in/manage/review/-components/review-subject-detail";
import * as copy from "#/routes/_signed-in/manage/review/-copy";
import { getReviewSubjects } from "#/routes/_signed-in/manage/review/-query";
import { useDismissReviewIssues } from "#/routes/_signed-in/manage/review/-use-dismiss-review-issues";
import { EmptyState } from "#/shared/components/empty-state";
import { MdSymbol } from "#/shared/components/symbol";

const backdrop = materialShape("Cookie9Sided");

export const Route = createFileRoute("/_signed-in/manage/review/$type/$id")({
  component: ReviewSubjectPage,
});

// oxlint-disable-next-line react/only-export-components
function ReviewSubjectPage() {
  const { supabase } = Route.useRouteContext();
  const { type, id } = Route.useParams();
  const subjects = useSuspenseQuery(getReviewSubjects(supabase));
  const { dismiss, dismissing } = useDismissReviewIssues(supabase);

  // A resolved or unknown subject has nothing left to show, rather than an error.
  const subject = subjects.data.find((candidate) => candidate.kind === type && candidate.id === id);
  if (!subject) {
    return (
      <EmptyState
        backdrop={backdrop}
        icon={<MdSymbol>task_alt</MdSymbol>}
        title={copy.subjectResolved.title}
        supporting={copy.subjectResolved.supporting}
      />
    );
  }
  return (
    <ReviewSubjectDetail
      key={subject.key}
      subject={subject}
      dismissing={dismissing}
      onDismiss={dismiss}
    />
  );
}
