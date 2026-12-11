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
import { delay, http, HttpResponse } from "msw";
import { useState } from "react";
import { Provider } from "react-redux";
import { expect, waitFor } from "storybook/test";

import { makeQueryClient } from "#/shared/lib/query";
import { makeStore } from "#/shared/store";
import preview from "#storybook/preview";
import type { Database } from "#types/supabase";

import { CreateProfileDialog, CreateProfileFab } from ".";

import "./index.css";

const endpoint = "https://profiles.storybook.test/rest/v1/profiles";
const supabase = createClient<Database>("https://profiles.storybook.test", "storybook-public-key", {
  auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
});

function ProfileCreatePage() {
  return (
    <>
      <CreateProfileFab />
      <CreateProfileDialog />
    </>
  );
}

function ProfileCreateStory() {
  const [store] = useState(makeStore);
  const [queryClient] = useState(makeQueryClient);
  const [router] = useState(() => {
    const root = createRootRouteWithContext<{ supabase: typeof supabase }>()({
      component: Outlet,
    });
    const signedIn = createRoute({
      getParentRoute: () => root,
      id: "_signed-in",
      component: Outlet,
    });
    const manage = createRoute({
      getParentRoute: () => signedIn,
      path: "manage",
      component: Outlet,
    });
    const profiles = createRoute({
      getParentRoute: () => manage,
      path: "profiles/",
      component: ProfileCreatePage,
    });
    return createRouter({
      routeTree: root.addChildren([signedIn.addChildren([manage.addChildren([profiles])])]),
      context: { supabase },
      history: createMemoryHistory({ initialEntries: ["/manage/profiles/"] }),
    });
  });
  return (
    <Provider store={store}>
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={router} />
      </QueryClientProvider>
    </Provider>
  );
}

const meta = preview.meta({
  title: "Features/Manage/Profiles/Create",
  component: CreateProfileDialog,
  render: () => <ProfileCreateStory />,
});

export const Default = meta.story({
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Create profile" }));
    await waitFor(() =>
      expect(canvas.getByRole("alertdialog", { name: "Create profile" })).toBeVisible(),
    );
  },
});

export const CreationError = meta.story({
  beforeEach({ msw }) {
    msw.use(
      http.post(endpoint, () =>
        HttpResponse.json({ message: "Profile already exists" }, { status: 409 }),
      ),
    );
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Create profile" }));
    await userEvent.type(canvas.getByRole("textbox", { name: "Name" }), "Cherry");
    await userEvent.click(canvas.getByRole("button", { name: "Create" }));
    await waitFor(() =>
      expect(canvas.getByRole("alert")).toHaveTextContent("Failed to create profile"),
    );
    await expect(canvas.getByRole("button", { name: "Cancel" })).toBeEnabled();
  },
});

export const Creating = meta.story({
  beforeEach({ msw }) {
    msw.use(
      http.post(endpoint, async () => {
        await delay("infinite");
        return new HttpResponse(null, { status: 201 });
      }),
    );
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Create profile" }));
    await userEvent.type(canvas.getByRole("textbox", { name: "Name" }), "Example");
    await userEvent.click(canvas.getByRole("button", { name: /^Create$/ }));
    await expect(canvas.getByRole("textbox", { name: "Name" })).toBeDisabled();
    await expect(canvas.getByRole("checkbox", { name: "Cherry" })).toBeDisabled();
    await expect(canvas.getByRole("button", { name: "Cancel" })).toBeDisabled();
    await expect(canvas.getByRole("button", { name: /^Create$/ })).toHaveAttribute(
      "aria-busy",
      "true",
    );
    await userEvent.keyboard("{Escape}");
    await expect(canvas.getByRole("alertdialog", { name: "Create profile" })).toBeVisible();
  },
});
