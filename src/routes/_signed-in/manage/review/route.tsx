import { materialShape } from "@kyralabs/m3e-shapes";
import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Outlet, stripSearchParams, useMatch } from "@tanstack/react-router";
import BEMHelper from "react-bem-helper";
import * as v from "valibot";

import { useFetchErrorSnackbar } from "#/routes/(keysets)/-components/use-fetch-error-snackbar";
import { ReviewBack } from "#/routes/_signed-in/manage/review/-components/review-back";
import { ReviewSubjectList } from "#/routes/_signed-in/manage/review/-components/review-subject-list";
import { ReviewTypeFilters } from "#/routes/_signed-in/manage/review/-components/review-type-filters";
import { getReviewSubjects, reviewSubjectKinds } from "#/routes/_signed-in/manage/review/-query";
import { EmptyState } from "#/shared/components/empty-state";
import { MdSymbol } from "#/shared/components/symbol";
import { pageMetadata } from "#/shared/lib/metadata";

import * as copy from "./-copy";

import styles from "./index.css?url";

const bem = BEMHelper("review-queue");
const emptyBackdrop = materialShape("Sunny");
const noMatchesBackdrop = materialShape("Clover4Leaf");

const searchSchema = v.object({
  types: v.optional(v.pipe(v.array(v.picklist(reviewSubjectKinds)), v.minLength(1))),
});

export const Route = createFileRoute("/_signed-in/manage/review")({
  validateSearch: searchSchema,
  search: { middlewares: [stripSearchParams({ types: undefined })] },
  staticData: {
    appBar: { title: copy.title, navigation: <ReviewBack /> },
    contentWidth: "wide",
  },
  loader: async ({ context: { supabase, queryClient } }) => {
    await queryClient.query({ ...getReviewSubjects(supabase), staleTime: "static" });
  },
  head: () => {
    const metadata = pageMetadata({
      title: copy.title,
      description: copy.description,
      noIndex: true,
    });
    return { ...metadata, links: [...metadata.links, { rel: "stylesheet", href: styles }] };
  },
  component: ReviewLayout,
});

// oxlint-disable-next-line react/only-export-components
function ReviewLayout() {
  const { supabase } = Route.useRouteContext();
  const { types } = Route.useSearch();
  const open = useMatch({ from: "/_signed-in/manage/review/$type/$id", shouldThrow: false });
  const subjects = useSuspenseQuery(getReviewSubjects(supabase));
  useFetchErrorSnackbar({
    failed: subjects.isRefetchError,
    errorUpdatedAt: subjects.errorUpdatedAt,
    message: copy.refreshError,
    retryLabel: copy.retry,
    retry: subjects.refetch,
  });

  const emptyQueue = (
    <EmptyState
      backdrop={emptyBackdrop}
      icon={<MdSymbol>task_alt</MdSymbol>}
      title={copy.emptyQueue.title}
      supporting={copy.emptyQueue.supporting}
      headingLevel={open ? undefined : 1}
    />
  );
  if (!subjects.data.length && !open) return emptyQueue;

  const visibleSubjects = types
    ? subjects.data.filter((subject) => types.includes(subject.kind))
    : subjects.data;
  return (
    <div {...bem({ modifiers: { open: Boolean(open) } })}>
      <h1 {...bem("title")}>{copy.title}</h1>
      <div {...bem("list")}>
        <ReviewTypeFilters />
        <div {...bem("subjects")}>
          {visibleSubjects.length ? (
            <ReviewSubjectList subjects={visibleSubjects} />
          ) : !subjects.data.length ? (
            emptyQueue
          ) : (
            <EmptyState
              backdrop={noMatchesBackdrop}
              icon={<MdSymbol>filter_alt_off</MdSymbol>}
              title={copy.noMatches.title}
              supporting={copy.noMatches.supporting}
            />
          )}
        </div>
      </div>
      <div {...bem("detail")}>
        <Outlet />
      </div>
    </div>
  );
}
