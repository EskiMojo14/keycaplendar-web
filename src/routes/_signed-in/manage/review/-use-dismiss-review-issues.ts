import { useMutation } from "@tanstack/react-query";

import * as copy from "#/routes/_signed-in/manage/review/-copy";
import {
  dismissReviewIssues,
  restoreReviewIssues,
  type ReviewIssue,
} from "#/routes/_signed-in/manage/review/-query";
import { showSnackbar } from "#/shared/lib/snackbar";
import { useAppDispatch } from "#/shared/store/hooks";
import type { AppSupabaseClient } from "#types/supabase";

/**
 * Dismisses review issues, offering Undo in a snackbar and reporting failures
 * there too.
 */
export function useDismissReviewIssues(supabase: AppSupabaseClient) {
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
  return {
    dismiss: (issues: ReadonlyArray<ReviewIssue>) => dismiss.mutate(issues),
    /** Issues whose dismissal is in progress. */
    dismissing: new Set<number>(
      dismiss.isPending ? dismiss.variables.map((issue) => issue.id) : [],
    ),
  };
}
