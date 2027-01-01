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
import { RegionList } from "#/routes/_signed-in/manage/data/regions/-components/list";
import { getAllRegions } from "#/routes/_signed-in/manage/data/regions/-query";
import { makeQueryClient } from "#/shared/lib/query";
import { makeStore } from "#/shared/store";
import { useAppDispatch } from "#/shared/store/hooks";
import { modalOpened } from "#/shared/store/ui";
import preview from "#storybook/preview";
import type { Database } from "#types/supabase";

import { RegionDialogs } from ".";

import "#/routes/_signed-in/manage/data/-styles.css";

const endpoint = "https://regions.storybook.test/rest/v1/regions";
const supabase = createClient<Database>("https://regions.storybook.test", "storybook-public-key", {
  auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
});
const region = {
  name: "Europe",
  created_at: "2026-01-01T00:00:00Z",
  listing_count: 1,
};

function RegionPage() {
  const dispatch = useAppDispatch();
  return (
    <>
      <CreateDataFab modal="region" label="Create region" />
      <RegionList
        regions={[region]}
        onCreate={() => dispatch(modalOpened("region"))}
        onEdit={(name) => dispatch(modalOpened("region", { name }))}
        onDelete={() => {}}
      />
      <RegionDialogs />
    </>
  );
}

interface RegionStoryProps {
  missing?: boolean;
}

function RegionStory({ missing = false }: RegionStoryProps) {
  const [store] = useState(makeStore);
  const [queryClient] = useState(() => {
    const client = makeQueryClient();
    client.setQueryData(getAllRegions(supabase).queryKey, missing ? [] : [region]);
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
    const regions = createRoute({
      getParentRoute: () => manage,
      path: "data/regions/",
      component: RegionPage,
    });
    return createRouter({
      routeTree: root.addChildren([signedIn.addChildren([manage.addChildren([regions])])]),
      context: { supabase },
      history: createMemoryHistory({ initialEntries: ["/manage/data/regions/"] }),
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
  title: "Features/Manage/Regions/Form",
  component: RegionDialogs,
  render: () => <RegionStory />,
  beforeEach({ msw }) {
    msw.use(
      http.get(endpoint, () =>
        HttpResponse.json([
          {
            name: region.name,
            created_at: region.created_at,
            listing_regions: [{ count: 1 }],
          },
        ]),
      ),
    );
  },
});

export const Create = meta.story({
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Create region" }));
    await expect(canvas.getByRole("textbox", { name: "Name" })).toHaveValue("");
  },
});

export const Edit = meta.story({
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Edit Europe" }));
    await expect(canvas.getByRole("textbox", { name: "Name" })).toHaveValue("Europe");
  },
});

export const SaveError = meta.story({
  beforeEach({ msw }) {
    msw.use(
      http.patch(endpoint, () => HttpResponse.json({ message: "Duplicate" }, { status: 409 })),
    );
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Edit Europe" }));
    const name = canvas.getByRole("textbox", { name: "Name" });
    await userEvent.clear(name);
    await userEvent.type(name, "Asia");
    await userEvent.click(canvas.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(canvas.getByRole("alert")).toBeVisible());
    await expect(name).toHaveValue("Asia");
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
    await userEvent.click(canvas.getByRole("button", { name: "Create region" }));
    await userEvent.type(canvas.getByRole("textbox", { name: "Name" }), "Asia");
    await userEvent.click(canvas.getByRole("button", { name: /^Create$/ }));
    await expect(canvas.getByRole("button", { name: "Cancel" })).toBeDisabled();
  },
});

export const Unavailable = meta.story({
  render: () => <RegionStory missing />,
  beforeEach({ msw }) {
    msw.use(http.get(endpoint, () => HttpResponse.json([])));
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Edit Europe" }));
    await waitFor(() =>
      expect(canvas.getByText("This region is no longer available.")).toBeVisible(),
    );
  },
});
