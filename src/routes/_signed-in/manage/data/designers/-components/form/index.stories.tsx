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
import { expect, fn, waitFor } from "storybook/test";

import { CreateDataFab } from "#/routes/_signed-in/manage/data/-components/create-fab";
import { DesignerList } from "#/routes/_signed-in/manage/data/designers/-components/list";
import { getAllDesigners } from "#/routes/_signed-in/manage/data/designers/-query";
import { makeQueryClient } from "#/shared/lib/query";
import { makeStore } from "#/shared/store";
import { useAppDispatch } from "#/shared/store/hooks";
import { modalOpened } from "#/shared/store/ui";
import preview from "#storybook/preview";
import type { Database } from "#types/supabase";

import { DesignerDialogs } from ".";

import "#/routes/_signed-in/manage/data/-styles.css";

const endpoint = "https://designers.storybook.test/rest/v1/designers";
const listEndpoint = "https://designers.storybook.test/rest/v1/rpc/designer_management_list";
const supabase = createClient<Database>(
  "https://designers.storybook.test",
  "storybook-public-key",
  {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  },
);
const alice = {
  username: "Alice",
  created_at: "2026-01-01T00:00:00Z",
  keyset_count: 1,
  can_delete: true,
};

interface DesignerStoryProps {
  missing?: boolean;
}

function DesignerPage() {
  const dispatch = useAppDispatch();
  return (
    <>
      <CreateDataFab modal="designer" label="Create designer" />
      <DesignerList
        designers={[alice]}
        onCreate={() => dispatch(modalOpened("designer"))}
        onEdit={(name) => dispatch(modalOpened("designer", { name }))}
        onDelete={() => {}}
      />
      <DesignerDialogs />
    </>
  );
}

function DesignerStory({ missing = false }: DesignerStoryProps) {
  const [store] = useState(makeStore);
  const [queryClient] = useState(() => {
    const client = makeQueryClient();
    client.setQueryData(getAllDesigners(supabase).queryKey, missing ? [] : [alice]);
    return client;
  });
  const [router] = useState(() => {
    const root = createRootRouteWithContext<{ supabase: typeof supabase }>()({ component: Outlet });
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
    const designers = createRoute({
      getParentRoute: () => manage,
      path: "data/designers/",
      component: DesignerPage,
    });
    return createRouter({
      routeTree: root.addChildren([signedIn.addChildren([manage.addChildren([designers])])]),
      context: { supabase },
      history: createMemoryHistory({ initialEntries: ["/manage/data/designers/"] }),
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
  title: "Features/Manage/Designers/Form",
  component: DesignerDialogs,
  render: () => <DesignerStory />,
  beforeEach({ msw }) {
    msw.use(http.post(listEndpoint, () => HttpResponse.json([alice])));
  },
});

export const Create = meta.story({
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Create designer" }));
    await expect(canvas.getByRole("textbox", { name: "Name" })).toHaveValue("");
  },
});

export const Edit = meta.story({
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Edit Alice" }));
    await expect(canvas.getByRole("textbox", { name: "Name" })).toHaveValue("Alice");
  },
});

const createDesigner = fn();

export const TrimmedName = meta.story({
  beforeEach({ msw }) {
    msw.use(
      http.post(endpoint, async ({ request }) => {
        createDesigner(await request.json());
        return new HttpResponse(null, { status: 201 });
      }),
    );
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Create designer" }));
    const name = canvas.getByRole("textbox", { name: "Name" });
    await userEvent.type(name, "   ");
    await userEvent.click(canvas.getByRole("button", { name: /^Create$/ }));
    await expect(name).toHaveAttribute("aria-invalid", "true");
    await expect(createDesigner).not.toHaveBeenCalled();
    await userEvent.clear(name);
    await userEvent.type(name, " Bob ");
    await userEvent.click(canvas.getByRole("button", { name: /^Create$/ }));
    await waitFor(async () => {
      await expect(createDesigner).toHaveBeenCalledWith({ username: "Bob" });
    });
  },
});

export const CreateAfterEditing = meta.story({
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Edit Alice" }));
    await expect(canvas.getByRole("textbox", { name: "Name" })).toHaveValue("Alice");
    await userEvent.click(canvas.getByRole("button", { name: "Cancel" }));
    await waitFor(() =>
      expect(canvas.queryByRole("dialog", { name: "Edit designer" })).not.toBeInTheDocument(),
    );
    await userEvent.click(canvas.getByRole("button", { name: "Create designer" }));
    await waitFor(() =>
      expect(canvas.getByRole("dialog", { name: "Create designer" })).toBeVisible(),
    );
    await expect(canvas.getByRole("textbox", { name: "Name" })).toHaveValue("");
  },
});

export const SaveError = meta.story({
  beforeEach({ msw }) {
    msw.use(
      http.patch(endpoint, () => HttpResponse.json({ message: "Duplicate" }, { status: 409 })),
    );
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Edit Alice" }));
    const name = canvas.getByRole("textbox", { name: "Name" });
    await userEvent.clear(name);
    await userEvent.type(name, "Bob");
    await userEvent.click(canvas.getByRole("button", { name: "Save" }));
    await waitFor(() =>
      expect(canvas.getByRole("alert")).toHaveTextContent("Failed to update designer"),
    );
    await expect(name).toHaveValue("Bob");
  },
});

export const Saving = meta.story({
  beforeEach({ msw }) {
    msw.use(
      http.post(endpoint, async () => {
        await delay("infinite");
        return new HttpResponse(null, { status: 201 });
      }),
    );
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Create designer" }));
    await userEvent.type(canvas.getByRole("textbox", { name: "Name" }), "Bob");
    await userEvent.click(canvas.getByRole("button", { name: /^Create$/ }));
    await expect(canvas.getByRole("button", { name: "Cancel" })).toBeDisabled();
    await userEvent.keyboard("{Escape}");
    await expect(canvas.getByRole("dialog", { name: "Create designer" })).toBeVisible();
  },
});

export const Unavailable = meta.story({
  render: () => <DesignerStory missing />,
  beforeEach({ msw }) {
    msw.use(http.post(listEndpoint, () => HttpResponse.json([])));
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Edit Alice" }));
    await waitFor(() =>
      expect(canvas.getByText("This designer is no longer available.")).toBeVisible(),
    );
  },
});
