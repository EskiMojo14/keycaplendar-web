import { createClient } from "@supabase/supabase-js";
import { QueryClientProvider } from "@tanstack/react-query";
import {
  createMemoryHistory,
  createRootRouteWithContext,
  createRoute,
  createRouter,
  Outlet,
  RouterProvider,
} from "@tanstack/react-router";
import { http, HttpResponse } from "msw";
import { useState } from "react";
import { Provider } from "react-redux";
import { expect, fn, waitFor } from "storybook/test";
import * as v from "valibot";

import { ReviewIssuesAction } from "#/routes/_signed-in/manage/keysets/-components/review-issues-action";
import { reviewSubjects } from "#/routes/_signed-in/manage/review/-components/story-fixtures";
import { getReviewSubjects, type ReviewSubject } from "#/routes/_signed-in/manage/review/-query";
import { SnackbarHost } from "#/shared/components/snackbar";
import { makeQueryClient } from "#/shared/lib/query";
import { makeStore } from "#/shared/store";
import preview from "#storybook/preview";
import type { Database } from "#types/supabase";

import { ReviewIssuesSheet } from ".";

import "#/routes/_signed-in/manage/review/-components/review-issue-list/index.css";
import "./index.css";

const endpoint = "https://review-issues.storybook.test/rest/v1/catalog_review_issues";
const supabase = createClient<Database>(
  "https://review-issues.storybook.test",
  "storybook-public-key",
  { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } },
);

interface StoryProps {
  /** Opens the sheet, as arriving from the review queue does. */
  fromQueue: boolean;
  /** Cached review subjects; leave unset to load them from the network. */
  subjects?: ReadonlyArray<ReviewSubject>;
}

function EditorPage() {
  return (
    <div className="keyset-editor">
      <div className="keyset-form">
        <ReviewIssuesAction />
      </div>
      <ReviewIssuesSheet />
    </div>
  );
}

function ReviewIssuesStory({ fromQueue, subjects }: StoryProps) {
  const [store] = useState(makeStore);
  const [queryClient] = useState(() => {
    const client = makeQueryClient();
    // Shows a failed load at once rather than after the default retries.
    client.setDefaultOptions({ queries: { ...client.getDefaultOptions().queries, retry: false } });
    if (subjects) client.setQueryData(getReviewSubjects(supabase).queryKey, [...subjects]);
    return client;
  });
  const [router] = useState(() => {
    const root = createRootRouteWithContext<{ supabase: typeof supabase }>()({ component: Outlet });
    const signedIn = createRoute({ getParentRoute: () => root, id: "_signed-in" });
    const manage = createRoute({ getParentRoute: () => signedIn, path: "manage" });
    const keysets = createRoute({ getParentRoute: () => manage, path: "keysets" });
    const edit = createRoute({
      getParentRoute: () => keysets,
      path: "edit/$id",
      validateSearch: v.object({ issues: v.optional(v.boolean()) }),
      component: EditorPage,
    });
    return createRouter({
      routeTree: root.addChildren([
        signedIn.addChildren([manage.addChildren([keysets.addChildren([edit])])]),
      ]),
      context: { supabase },
      history: createMemoryHistory({
        initialEntries: [`/manage/keysets/edit/kat-lich${fromQueue ? "?issues=true" : ""}`],
      }),
    });
  });
  return (
    <Provider store={store}>
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={router} />
        <SnackbarHost />
      </QueryClientProvider>
    </Provider>
  );
}

const meta = preview.meta({
  title: "Features/Manage/Keysets/Review issues",
  component: ReviewIssuesStory,
  args: { fromQueue: true, subjects: reviewSubjects },
  argTypes: {
    fromQueue: { control: "boolean" },
    subjects: { table: { disable: true } },
  },
  render: (args) => <ReviewIssuesStory {...args} />,
});

export default meta;

export const FromQueue = meta.story({
  play: async ({ canvas }) => {
    const sheet = canvas.getByRole("dialog", { name: "Review issues" });
    await waitFor(() => expect(sheet).toBeVisible());
    await expect(canvas.getByRole("heading", { level: 3, name: "Unreadable date" })).toBeVisible();
  },
});

export const Closed = meta.story({
  args: { fromQueue: false },
  play: async ({ canvas, userEvent }) => {
    const toggle = canvas.getByRole("button", { name: "Review issues" });
    await expect(toggle).toHaveAccessibleDescription("2 issues to review");
    await expect(canvas.queryByRole("dialog", { name: "Review issues" })).not.toBeInTheDocument();
    await userEvent.click(toggle);
    const sheet = await canvas.findByRole("dialog", { name: "Review issues" });
    await waitFor(() => expect(sheet).toBeVisible());
  },
});

const dismissed = fn();

export const Dismiss = meta.story({
  beforeEach({ msw }) {
    dismissed.mockClear();
    msw.use(
      http.delete(endpoint, ({ request }) => {
        dismissed(new URL(request.url).searchParams.get("id"));
        return HttpResponse.json([{ id: 1 }]);
      }),
      http.get(endpoint, () => HttpResponse.json([])),
    );
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Dismiss Unreadable date" }));
    await waitFor(() => expect(dismissed).toHaveBeenCalledWith("in.(1)"));
    // The refetch after dismissing finds no issues left.
    await waitFor(() =>
      expect(canvas.queryByRole("heading", { name: "Unreadable date" })).not.toBeInTheDocument(),
    );
  },
});

export const NothingLeft = meta.story({
  args: { subjects: [] },
  play: async ({ canvas }) => {
    const heading = canvas.getByRole("heading", { name: "Nothing left to review" });
    await waitFor(() => expect(heading).toBeVisible());
  },
});

export const LoadError = meta.story({
  args: { subjects: undefined },
  beforeEach({ msw }) {
    msw.use(
      http.get(endpoint, () => HttpResponse.json({ message: "Unavailable" }, { status: 500 })),
    );
  },
  play: async ({ canvas }) => {
    const heading = await canvas.findByRole("heading", {
      name: "Couldn't load this keyset's review issues.",
    });
    await waitFor(() => expect(heading).toBeVisible());
    await expect(canvas.getByRole("button", { name: "Retry" })).toBeVisible();
  },
});
