import { materialShape } from "@kyralabs/m3e-shapes";
import { useMutation, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";

import { ReviewSubjectDetail } from "#/routes/_signed-in/manage/review/-components/review-subject-detail";
import * as copy from "#/routes/_signed-in/manage/review/-copy";
import {
  dismissReviewIssues,
  getReviewSubjects,
  restoreReviewIssues,
} from "#/routes/_signed-in/manage/review/-query";
import { EmptyState } from "#/shared/components/empty-state";
import { MdSymbol } from "#/shared/components/symbol";
import { showSnackbar } from "#/shared/lib/snackbar";
import { useAppDispatch } from "#/shared/store/hooks";

const backdrop = materialShape("Cookie9Sided");

export const Route = createFileRoute("/_signed-in/manage/review/$type/$id")({
  component: ReviewSubjectPage,
});

// oxlint-disable-next-line react/only-export-components
function ReviewSubjectPage() {
  const { supabase } = Route.useRouteContext();
  const { type, id } = Route.useParams();
  const subjects = useSuspenseQuery(getReviewSubjects(supabase));
  const dispatch = useAppDispatch();
  const restore = useMutation({
    ...restoreReviewIssues(supabase),
    onError: (error, issues) => {
      console.error("Could not restore review issues", error);
      dispatch(
        showSnackbar({
          message: copy.dismiss.restoreError(issues.length),
          showCloseButton: true,
          sound: "error",
        }),
      );
    },
  });
  const dismiss = useMutation({
    ...dismissReviewIssues(supabase),
    onSuccess: (_data, issues) => {
      dispatch(
        showSnackbar({
          message: copy.dismiss.done(issues.length),
          action: { label: copy.dismiss.undo, onClick: () => restore.mutate(issues) },
        }),
      );
    },
    onError: (error, issues) => {
      console.error("Could not dismiss review issues", error);
      dispatch(
        showSnackbar({
          message: copy.dismiss.error(issues.length),
          showCloseButton: true,
          sound: "error",
        }),
      );
    },
  });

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
      dismissing={
        dismiss.isPending ? new Set(dismiss.variables.map((issue) => issue.id)) : undefined
      }
      onDismiss={(issues) => dismiss.mutate(issues)}
    />
  );
}
