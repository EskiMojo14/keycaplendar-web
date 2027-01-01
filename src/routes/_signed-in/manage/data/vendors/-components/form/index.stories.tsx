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
import { VendorList } from "#/routes/_signed-in/manage/data/vendors/-components/list";
import { getAllVendors } from "#/routes/_signed-in/manage/data/vendors/-query";
import { makeQueryClient } from "#/shared/lib/query";
import { makeStore } from "#/shared/store";
import { useAppDispatch } from "#/shared/store/hooks";
import { modalOpened } from "#/shared/store/ui";
import preview from "#storybook/preview";
import type { Database } from "#types/supabase";

import { VendorDialogs } from ".";

import "#/routes/_signed-in/manage/data/-styles.css";

const endpoint = "https://vendors.storybook.test/rest/v1/vendors";
const supabase = createClient<Database>("https://vendors.storybook.test", "storybook-public-key", {
  auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
});
const vendor = {
  name: "Example Keys",
  country: "GB",
  created_at: "2026-01-01T00:00:00Z",
  listings: [{ count: 1 }],
};

interface VendorStoryProps {
  missing?: boolean;
}

function VendorPage() {
  const dispatch = useAppDispatch();
  return (
    <>
      <CreateDataFab modal="vendor" label="Create vendor" />
      <VendorList
        vendors={[vendor]}
        onCreate={() => dispatch(modalOpened("vendor"))}
        onEdit={(name) => dispatch(modalOpened("vendor", { name }))}
        onDelete={() => {}}
      />
      <VendorDialogs />
    </>
  );
}

function VendorStory({ missing = false }: VendorStoryProps) {
  const [store] = useState(makeStore);
  const [queryClient] = useState(() => {
    const client = makeQueryClient();
    client.setQueryData(getAllVendors(supabase).queryKey, missing ? [] : [vendor]);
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
    const vendors = createRoute({
      getParentRoute: () => manage,
      path: "data/vendors/",
      component: VendorPage,
    });
    return createRouter({
      routeTree: root.addChildren([signedIn.addChildren([manage.addChildren([vendors])])]),
      context: { supabase },
      history: createMemoryHistory({ initialEntries: ["/manage/data/vendors/"] }),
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
  title: "Features/Manage/Vendors/Form",
  component: VendorDialogs,
  render: () => <VendorStory />,
  beforeEach({ msw }) {
    msw.use(http.get(endpoint, () => HttpResponse.json([vendor])));
  },
});

export const Create = meta.story({
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Create vendor" }));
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

const createVendor = fn();

export const TrimmedName = meta.story({
  beforeEach({ msw }) {
    msw.use(
      http.post(endpoint, async ({ request }) => {
        createVendor(await request.json());
        return new HttpResponse(null, { status: 201 });
      }),
    );
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Create vendor" }));
    const name = canvas.getByRole("textbox", { name: "Name" });
    await userEvent.type(name, "   ");
    await userEvent.click(canvas.getByRole("button", { name: /^Create$/ }));
    await expect(name).toHaveAttribute("aria-invalid", "true");
    await expect(createVendor).not.toHaveBeenCalled();
    await userEvent.clear(name);
    await userEvent.type(name, " Other Keys ");
    await userEvent.click(canvas.getByRole("button", { name: /^Create$/ }));
    await waitFor(async () => {
      await expect(createVendor).toHaveBeenCalledWith({ name: "Other Keys", country: null });
    });
  },
});

export const InvalidCountry = meta.story({
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Create vendor" }));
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
      expect(canvas.getByRole("alert")).toHaveTextContent("Failed to update vendor"),
    );
    await expect(name).toHaveValue("Other Keys");
    await expect(canvas.getByRole("textbox", { name: "Country code" })).toHaveValue("GB");
  },
});

const deadlockAttempts = fn();

export const RetryDeadlock = meta.story({
  beforeEach({ msw }) {
    deadlockAttempts.mockClear();
    msw.use(
      http.patch(endpoint, () => {
        deadlockAttempts();
        if (deadlockAttempts.mock.calls.length === 1) {
          return HttpResponse.json(
            { code: "40P01", message: "deadlock detected", details: "", hint: "" },
            { status: 500 },
          );
        }
        return HttpResponse.json({ name: "Other Keys" });
      }),
    );
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Edit Example Keys" }));
    const name = canvas.getByRole("textbox", { name: "Name" });
    await userEvent.clear(name);
    await userEvent.type(name, "Other Keys");
    await userEvent.click(canvas.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(canvas.queryByRole("dialog")).not.toBeInTheDocument(), {
      timeout: 5000,
    });
    await expect(deadlockAttempts).toHaveBeenCalledTimes(2);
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
    await userEvent.click(canvas.getByRole("button", { name: "Create vendor" }));
    await userEvent.type(canvas.getByRole("textbox", { name: "Name" }), "Other Keys");
    await userEvent.click(canvas.getByRole("button", { name: /^Create$/ }));
    await expect(canvas.getByRole("button", { name: "Cancel" })).toBeDisabled();
    await userEvent.keyboard("{Escape}");
    await waitFor(() =>
      expect(canvas.getByRole("dialog", { name: "Create vendor" })).toBeVisible(),
    );
  },
});

export const Unavailable = meta.story({
  render: () => <VendorStory missing />,
  beforeEach({ msw }) {
    msw.use(http.get(endpoint, () => HttpResponse.json([])));
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Edit Example Keys" }));
    await waitFor(() =>
      expect(canvas.getByText("This vendor is no longer available.")).toBeVisible(),
    );
  },
});
