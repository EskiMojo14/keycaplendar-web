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

import { CreateDataFab } from "#/routes/_signed-in/manage/data/-components/create-fab";
import { MaterialList } from "#/routes/_signed-in/manage/data/materials/-components/list";
import { getAllMaterials } from "#/routes/_signed-in/manage/data/materials/-query";
import { makeQueryClient } from "#/shared/lib/query";
import { makeStore } from "#/shared/store";
import { useAppDispatch } from "#/shared/store/hooks";
import { modalOpened } from "#/shared/store/ui";
import preview from "#storybook/preview";
import type { Database } from "#types/supabase";

import { MaterialDialogs } from ".";

import "#/routes/_signed-in/manage/data/-styles.css";

const endpoint = "https://materials.storybook.test/rest/v1/materials";
const supabase = createClient<Database>(
  "https://materials.storybook.test",
  "storybook-public-key",
  {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  },
);
const material = {
  name: "ABS",
  created_at: "2026-01-01T00:00:00Z",
  keyset_count: 1,
  profile_count: 0,
};

function MaterialPage() {
  const dispatch = useAppDispatch();
  return (
    <>
      <CreateDataFab modal="material" label="Create material" />
      <MaterialList
        materials={[material]}
        onCreate={() => dispatch(modalOpened("material"))}
        onEdit={(name) => dispatch(modalOpened("material", { name }))}
        onDelete={() => {}}
      />
      <MaterialDialogs />
    </>
  );
}

interface MaterialStoryProps {
  missing?: boolean;
}

function MaterialStory({ missing = false }: MaterialStoryProps) {
  const [store] = useState(makeStore);
  const [queryClient] = useState(() => {
    const client = makeQueryClient();
    client.setQueryData(getAllMaterials(supabase).queryKey, missing ? [] : [material]);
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
    const materials = createRoute({
      getParentRoute: () => manage,
      path: "data/materials/",
      component: MaterialPage,
    });
    return createRouter({
      routeTree: root.addChildren([signedIn.addChildren([manage.addChildren([materials])])]),
      context: { supabase },
      history: createMemoryHistory({ initialEntries: ["/manage/data/materials/"] }),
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
  title: "Features/Manage/Materials/Form",
  component: MaterialDialogs,
  render: () => <MaterialStory />,
  beforeEach({ msw }) {
    msw.use(
      http.get(endpoint, () =>
        HttpResponse.json([
          {
            name: material.name,
            created_at: material.created_at,
            keysets: [{ count: 1 }],
            profiles: [{ count: 0 }],
          },
        ]),
      ),
    );
  },
});

export const Create = meta.story({
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Create material" }));
    await expect(canvas.getByRole("textbox", { name: "Name" })).toHaveValue("");
  },
});

export const Edit = meta.story({
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Edit ABS" }));
    await expect(canvas.getByRole("textbox", { name: "Name" })).toHaveValue("ABS");
  },
});

export const SaveError = meta.story({
  beforeEach({ msw }) {
    msw.use(
      http.patch(endpoint, () => HttpResponse.json({ message: "Duplicate" }, { status: 409 })),
    );
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Edit ABS" }));
    const name = canvas.getByRole("textbox", { name: "Name" });
    await userEvent.clear(name);
    await userEvent.type(name, "PBT");
    await userEvent.click(canvas.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(canvas.getByRole("alert")).toBeVisible());
    await expect(name).toHaveValue("PBT");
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
    await userEvent.click(canvas.getByRole("button", { name: "Create material" }));
    await userEvent.type(canvas.getByRole("textbox", { name: "Name" }), "PBT");
    await userEvent.click(canvas.getByRole("button", { name: /^Create$/ }));
    await expect(canvas.getByRole("button", { name: "Cancel" })).toBeDisabled();
  },
});

export const Unavailable = meta.story({
  render: () => <MaterialStory missing />,
  beforeEach({ msw }) {
    msw.use(http.get(endpoint, () => HttpResponse.json([])));
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Edit ABS" }));
    await waitFor(() =>
      expect(canvas.getByText("This material is no longer available.")).toBeVisible(),
    );
  },
});
