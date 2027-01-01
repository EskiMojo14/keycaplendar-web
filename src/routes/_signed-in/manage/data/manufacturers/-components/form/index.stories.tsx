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
import { ManufacturerList } from "#/routes/_signed-in/manage/data/manufacturers/-components/list";
import { getAllManufacturers } from "#/routes/_signed-in/manage/data/manufacturers/-query";
import { makeQueryClient } from "#/shared/lib/query";
import { makeStore } from "#/shared/store";
import { useAppDispatch } from "#/shared/store/hooks";
import { modalOpened } from "#/shared/store/ui";
import preview from "#storybook/preview";
import type { Database } from "#types/supabase";

import { ManufacturerDialogs } from ".";

import "#/routes/_signed-in/manage/data/-styles.css";

const endpoint = "https://manufacturers.storybook.test/rest/v1/manufacturers";
const supabase = createClient<Database>(
  "https://manufacturers.storybook.test",
  "storybook-public-key",
  {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  },
);
const manufacturer = {
  name: "Example Keys",
  country: "GB",
  created_at: "2026-01-01T00:00:00Z",
  keyset_count: 1,
  profile_count: 0,
};

interface ManufacturerStoryProps {
  missing?: boolean;
}

function ManufacturerPage() {
  const dispatch = useAppDispatch();
  return (
    <>
      <CreateDataFab modal="manufacturer" label="Create manufacturer" />
      <ManufacturerList
        manufacturers={[manufacturer]}
        onCreate={() => dispatch(modalOpened("manufacturer"))}
        onEdit={(name) => dispatch(modalOpened("manufacturer", { name }))}
        onDelete={() => {}}
      />
      <ManufacturerDialogs />
    </>
  );
}

function ManufacturerStory({ missing = false }: ManufacturerStoryProps) {
  const [store] = useState(makeStore);
  const [queryClient] = useState(() => {
    const client = makeQueryClient();
    client.setQueryData(getAllManufacturers(supabase).queryKey, missing ? [] : [manufacturer]);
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
    const manufacturers = createRoute({
      getParentRoute: () => manage,
      path: "data/manufacturers/",
      component: ManufacturerPage,
    });
    return createRouter({
      routeTree: root.addChildren([signedIn.addChildren([manage.addChildren([manufacturers])])]),
      context: { supabase },
      history: createMemoryHistory({ initialEntries: ["/manage/data/manufacturers/"] }),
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
  title: "Features/Manage/Manufacturers/Form",
  component: ManufacturerDialogs,
  render: () => <ManufacturerStory />,
  beforeEach({ msw }) {
    msw.use(
      http.get(endpoint, () =>
        HttpResponse.json([
          {
            name: manufacturer.name,
            country: manufacturer.country,
            created_at: manufacturer.created_at,
            keysets: [{ count: 1 }],
          },
        ]),
      ),
    );
  },
});

export const Create = meta.story({
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Create manufacturer" }));
    await expect(canvas.getByRole("textbox", { name: "Name" })).toHaveValue("");
    const country = canvas.getByRole("textbox", { name: "Country code" });
    await expect(country).toHaveValue("");
    await userEvent.type(country, "gb");
    await waitFor(() => expect(canvas.getByText("🇬🇧")).toBeVisible());
    await userEvent.type(country, "R");
    await expect(canvas.queryByText("🇬🇧")).not.toBeInTheDocument();
  },
});

export const Edit = meta.story({
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Edit Example Keys" }));
    await expect(canvas.getByRole("textbox", { name: "Name" })).toHaveValue("Example Keys");
    await expect(canvas.getByRole("textbox", { name: "Country code" })).toHaveValue("GB");
    await waitFor(() => expect(canvas.getByText("🇬🇧")).toBeVisible());
  },
});

export const InvalidCountry = meta.story({
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Create manufacturer" }));
    await userEvent.type(canvas.getByRole("textbox", { name: "Name" }), "Other Keys");
    await userEvent.type(canvas.getByRole("textbox", { name: "Country code" }), "GBR");
    await userEvent.click(canvas.getByRole("button", { name: /^Create$/ }));
    await expect(canvas.getByText("Enter a two-letter country code.")).toBeVisible();
  },
});

export const SaveError = meta.story({
  beforeEach({ msw }) {
    msw.use(
      http.patch(endpoint, () => HttpResponse.json({ message: "Duplicate" }, { status: 409 })),
    );
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Edit Example Keys" }));
    const name = canvas.getByRole("textbox", { name: "Name" });
    await userEvent.clear(name);
    await userEvent.type(name, "Other Keys");
    await userEvent.click(canvas.getByRole("button", { name: "Save" }));
    await waitFor(() =>
      expect(canvas.getByRole("alert")).toHaveTextContent("Failed to update manufacturer"),
    );
    await expect(name).toHaveValue("Other Keys");
    await expect(canvas.getByRole("textbox", { name: "Country code" })).toHaveValue("GB");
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
    await userEvent.click(canvas.getByRole("button", { name: "Create manufacturer" }));
    await userEvent.type(canvas.getByRole("textbox", { name: "Name" }), "Other Keys");
    await userEvent.click(canvas.getByRole("button", { name: /^Create$/ }));
    await expect(canvas.getByRole("button", { name: "Cancel" })).toBeDisabled();
    await userEvent.keyboard("{Escape}");
    await expect(canvas.getByRole("dialog", { name: "Create manufacturer" })).toBeVisible();
  },
});

export const Unavailable = meta.story({
  render: () => <ManufacturerStory missing />,
  beforeEach({ msw }) {
    msw.use(http.get(endpoint, () => HttpResponse.json([])));
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Edit Example Keys" }));
    await waitFor(() =>
      expect(canvas.getByText("This manufacturer is no longer available.")).toBeVisible(),
    );
  },
});
