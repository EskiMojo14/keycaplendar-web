import { useSuspenseQuery } from "@tanstack/react-query";
import { getRouteApi, useNavigate } from "@tanstack/react-router";

import { getReviewSubjects } from "#/routes/_signed-in/manage/review/-query";

const routeApi = getRouteApi("/_signed-in/manage/keysets/edit/$id");

/** Whether the editor's review issues sheet is open, kept in the `issues` search parameter. */
export function useReviewIssuesOpen() {
  const open = routeApi.useSearch({ select: (search) => search.issues === true });
  const navigate = useNavigate();
  const setOpen = (next: boolean) =>
    void navigate({
      to: ".",
      search: (previous) => ({ ...previous, issues: next || undefined }),
      replace: true,
      resetScroll: false,
      viewTransition: false,
    });
  return [open, setOpen] as const;
}

/** The open review issues for the keyset being edited, including its listings' issues. */
export function useKeysetReviewIssues() {
  const { supabase } = routeApi.useRouteContext();
  const id = routeApi.useParams({ select: (params) => params.id });
  return useSuspenseQuery({
    ...getReviewSubjects(supabase),
    select: (subjects) =>
      subjects.find((subject) => subject.kind === "keyset" && subject.id === id)?.issues ?? [],
  });
}
