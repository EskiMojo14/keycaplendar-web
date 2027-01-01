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
import { getAllManufacturers } from "#/routes/_signed-in/manage/data/manufacturers/-query";
import { getAllMaterials } from "#/routes/_signed-in/manage/data/materials/-query";
import { ProfileList } from "#/routes/_signed-in/manage/data/profiles/-components/list";
import { getAllProfiles } from "#/routes/_signed-in/manage/data/profiles/-query";
import { makeQueryClient } from "#/shared/lib/query";
import { makeStore } from "#/shared/store";
import { useAppDispatch } from "#/shared/store/hooks";
import { modalOpened } from "#/shared/store/ui";
import preview from "#storybook/preview";
import type { Database } from "#types/supabase";

import { ProfileDialogs } from ".";

import "#/routes/_signed-in/manage/data/-styles.css";

const endpoint = "https://profiles.storybook.test/rest/v1/profiles";
const supabase = createClient<Database>("https://profiles.storybook.test", "storybook-public-key", {
  auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
});
const cherryProfile = {
  name: "Cherry",
  cherry: true,
  created_at: "2026-01-01T00:00:00Z",
  keyset_count: 2,
  default_manufacturer: "Example Keys",
  default_material: "ABS",
  default_sculpt: "1-2-3-4",
};
const exampleProfile = {
  name: "Example",
  cherry: false,
  created_at: "2026-01-01T00:00:00Z",
  keyset_count: 0,
  default_manufacturer: null,
  default_material: null,
  default_sculpt: null,
};
const profiles = [cherryProfile, exampleProfile];
const onDelete = fn();
const onCreateProfile = fn();

function ProfilePage() {
  const dispatch = useAppDispatch();
  return (
    <>
      <CreateDataFab modal="profile" label="Create profile" />
      <ProfileList
        profiles={profiles}
        onCreate={() => dispatch(modalOpened("profile"))}
        onEdit={(name) => dispatch(modalOpened("profile", { name }))}
        onDelete={onDelete}
      />
      <ProfileDialogs />
    </>
  );
}

interface ProfileStoryProps {
  missingProfile?: boolean;
  loadOptions?: boolean;
  failedPreload?: boolean;
}

function ProfileStory({
  missingProfile = false,
  loadOptions = false,
  failedPreload = false,
}: ProfileStoryProps) {
  const [store] = useState(makeStore);
  const [queryClient] = useState(() => {
    const client = makeQueryClient();
    client.setQueryData(getAllProfiles(supabase).queryKey, {
      ids: missingProfile ? ["Example"] : ["Cherry", "Example"],
      entities: missingProfile
        ? { Example: exampleProfile }
        : { Cherry: cherryProfile, Example: exampleProfile },
    });
    if (loadOptions) {
      client.setQueryDefaults(["manufacturers"], { retry: false });
      client.setQueryDefaults(["materials"], { retry: false });
      if (failedPreload) {
        client
          .getQueryCache()
          .build(client, { queryKey: getAllMaterials(supabase).queryKey })
          .setState({ status: "error", error: new Error("Unavailable"), fetchStatus: "idle" });
      }
    } else {
      client.setQueryData(getAllManufacturers(supabase).queryKey, [
        {
          name: "Example Keys",
          country: null,
          created_at: "2026-01-01T00:00:00Z",
          keyset_count: 0,
          profile_count: 1,
        },
      ]);
      client.setQueryData(getAllMaterials(supabase).queryKey, [
        { name: "ABS", created_at: "2026-01-01T00:00:00Z", keyset_count: 0, profile_count: 1 },
      ]);
    }
    return client;
  });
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
    const profilesRoute = createRoute({
      getParentRoute: () => manage,
      path: "data/profiles/",
      component: ProfilePage,
    });
    return createRouter({
      routeTree: root.addChildren([signedIn.addChildren([manage.addChildren([profilesRoute])])]),
      context: { supabase },
      history: createMemoryHistory({ initialEntries: ["/manage/data/profiles/"] }),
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
  title: "Features/Manage/Profiles/Form",
  component: ProfileDialogs,
  render: () => <ProfileStory />,
});

export const Create = meta.story({
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Create profile" }));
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
    await expect(canvas.getByRole("dialog", { name: "Create profile" })).toBeVisible();
  },
});

export const Edit = meta.story({
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Edit Cherry" }));
    await expect(canvas.getByRole("textbox", { name: "Name" })).toHaveValue("Cherry");
    await expect(canvas.getByRole("checkbox", { name: "Cherry" })).toBeChecked();
    await expect(canvas.getByRole("combobox", { name: "Default manufacturer" })).toHaveValue(
      "Example Keys",
    );
    await expect(canvas.getByRole("combobox", { name: "Default material" })).toHaveValue("ABS");
    await expect(canvas.getByRole("textbox", { name: "Default sculpt" })).toHaveValue("1-2-3-4");
  },
});

export const FreeformSculpt = meta.story({
  beforeEach({ msw }) {
    msw.use(
      http.post(endpoint, async ({ request }) => {
        const profile = await request.json();
        onCreateProfile(profile);
        return new HttpResponse(null, { status: 201 });
      }),
    );
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Create profile" }));
    await userEvent.type(canvas.getByRole("textbox", { name: "Name" }), " Example ");
    await userEvent.type(canvas.getByRole("textbox", { name: "Default sculpt" }), "1--2 / R-3");
    await userEvent.click(canvas.getByRole("button", { name: /^Create$/ }));
    await waitFor(() =>
      expect(onCreateProfile).toHaveBeenCalledWith(
        expect.objectContaining({ name: "Example", default_sculpt: "1--2 / R-3" }),
      ),
    );
  },
});

export const OptionsLoading = meta.story({
  render: () => <ProfileStory loadOptions />,
  beforeEach({ msw }) {
    msw.use(
      http.get("https://profiles.storybook.test/rest/v1/manufacturers", async () => {
        await delay("infinite");
        return HttpResponse.json([]);
      }),
      http.get("https://profiles.storybook.test/rest/v1/materials", async () => {
        await delay("infinite");
        return HttpResponse.json([]);
      }),
    );
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Create profile" }));
    await waitFor(() => expect(canvas.getByText("Loading options")).toBeVisible());
    await userEvent.click(canvas.getByRole("button", { name: "Cancel" }));
    await waitFor(() =>
      expect(canvas.queryByRole("dialog", { name: "Create profile" })).not.toBeInTheDocument(),
    );
  },
});

export const OptionsError = meta.story({
  render: () => <ProfileStory loadOptions />,
  beforeEach({ msw }) {
    let attempts = 0;
    msw.use(
      http.get("https://profiles.storybook.test/rest/v1/manufacturers", () => {
        attempts += 1;
        if (attempts === 1) return HttpResponse.json({ message: "Unavailable" }, { status: 400 });
        return HttpResponse.json([]);
      }),
      http.get("https://profiles.storybook.test/rest/v1/materials", () => HttpResponse.json([])),
    );
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Create profile" }));
    await waitFor(() =>
      expect(canvas.getByText("Could not load manufacturer and material options.")).toBeVisible(),
    );
    await userEvent.click(canvas.getByRole("button", { name: "Retry" }));
    await waitFor(() =>
      expect(canvas.getByRole("combobox", { name: "Default manufacturer" })).toBeVisible(),
    );
  },
});

export const FailedPreload = meta.story({
  render: () => <ProfileStory loadOptions failedPreload />,
  beforeEach({ msw }) {
    msw.use(
      http.get("https://profiles.storybook.test/rest/v1/manufacturers", () =>
        HttpResponse.json([]),
      ),
      http.get("https://profiles.storybook.test/rest/v1/materials", () => HttpResponse.json([])),
    );
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Create profile" }));
    // The form loads without the reader pressing Retry.
    await waitFor(() =>
      expect(canvas.getByRole("combobox", { name: "Default material" })).toBeVisible(),
    );
  },
});

export const UpdateError = meta.story({
  beforeEach({ msw }) {
    msw.use(
      http.patch(endpoint, () =>
        HttpResponse.json({ message: "Profile already exists" }, { status: 409 }),
      ),
    );
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Edit Cherry" }));
    const name = canvas.getByRole("textbox", { name: "Name" });
    await userEvent.clear(name);
    await userEvent.type(name, "Example");
    await userEvent.click(canvas.getByRole("button", { name: "Save" }));
    await waitFor(() =>
      expect(canvas.getByRole("alert")).toHaveTextContent("Failed to update profile"),
    );
    await expect(name).toHaveValue("Example");
    await expect(canvas.getByRole("button", { name: "Cancel" })).toBeEnabled();
  },
});

export const Saving = meta.story({
  beforeEach({ msw }) {
    msw.use(
      http.patch(endpoint, async () => {
        await delay("infinite");
        return HttpResponse.json({ name: "Cherry" });
      }),
    );
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Edit Cherry" }));
    await userEvent.click(canvas.getByRole("button", { name: "Save" }));
    await expect(canvas.getByRole("textbox", { name: "Name" })).toBeDisabled();
    await expect(canvas.getByRole("button", { name: "Cancel" })).toBeDisabled();
    await expect(canvas.getByRole("button", { name: "Save" })).toHaveAttribute("aria-busy", "true");
    await userEvent.keyboard("{Escape}");
    await expect(canvas.getByRole("dialog", { name: "Edit profile" })).toBeVisible();
  },
});

export const Unavailable = meta.story({
  render: () => <ProfileStory missingProfile />,
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Edit Cherry" }));
    await waitFor(() =>
      expect(canvas.getByText("This profile is no longer available.")).toBeVisible(),
    );
  },
});
