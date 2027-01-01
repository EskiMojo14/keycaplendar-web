import { useMutation, useMutationState } from "@tanstack/react-query";
import * as v from "valibot";

import * as copy from "#/routes/_signed-in/manage/review/-copy";
import {
  dismissReviewIssues,
  restoreReviewIssues,
  type ReviewIssue,
} from "#/routes/_signed-in/manage/review/-query";
import { showSnackbar } from "#/shared/lib/snackbar";
import { useAppDispatch } from "#/shared/store/hooks";
import type { AppSupabaseClient } from "#types/supabase";

const pendingIssuesSchema = v.array(v.object({ id: v.number() }));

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
  const dismissOptions = dismissReviewIssues(supabase);
  const dismiss = useMutation({
    ...dismissOptions,
    onSuccess: (dismissed) => {
      dispatch(
        showSnackbar({
          message: copy.dismiss.done(dismissed.length),
          action: { label: copy.dismiss.undo, onClick: () => restore.mutate(dismissed) },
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
  // A mutation observer only tracks its latest call, so read every pending dismissal from the cache.
  const pending = useMutationState({
    filters: { mutationKey: dismissOptions.mutationKey, status: "pending" },
    select: ({ state: { variables } }) =>
      v.is(pendingIssuesSchema, variables) ? variables.map((issue) => issue.id) : [],
  });
  /** Issues whose dismissal is in progress. */
  const dismissing = new Set(pending.flat());
  return {
    dismiss: (issues: ReadonlyArray<ReviewIssue>) => {
      // Dismissing an issue twice would delete nothing the second time and report a failure.
      const remaining = issues.filter((issue) => !dismissing.has(issue.id));
      if (remaining.length) dismiss.mutate(remaining);
    },
    dismissing,
  };
}
