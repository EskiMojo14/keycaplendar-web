import { createClient } from "@supabase/supabase-js";
import { QueryClientProvider } from "@tanstack/react-query";
import { http, HttpResponse } from "msw";
import { useState } from "react";
import { Provider } from "react-redux";
import { expect, fn, waitFor } from "storybook/test";

import { makeQueryClient } from "#/shared/lib/query";
import { makeStore } from "#/shared/store";
import preview from "#storybook/preview";
import type { Database } from "#types/supabase";

import { CreateCollectionDialog, EditCollectionDialog } from ".";

import "#/routes/(keysets)/-components/collection-creator/index.css";
import "./index.css";

const origin = "https://collection-form.storybook.test";
const endpoint = `${origin}/rest/v1/collections`;
const createEndpoint = `${origin}/rest/v1/rpc/create_collection`;
const supabase = createClient<Database>(origin, "storybook-public-key", {
  auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
});

const meta = preview.meta({
  title: "Features/Collections/Form",
  component: CreateCollectionDialog,
  args: {
    supabase,
    accountId: "example-account",
    creator: { name: "Alex Morgan", color: "teal" },
    onClose: fn(),
  },
  parameters: { controls: { disable: true } },
  decorators: [
    (Story) => {
      const [queryClient] = useState(makeQueryClient);
      const [store] = useState(makeStore);
      return (
        <Provider store={store}>
          <QueryClientProvider client={queryClient}>
            <Story />
          </QueryClientProvider>
        </Provider>
      );
    },
  ],
});

export const Create = meta.story({
  beforeEach({ msw }) {
    msw.use(http.post(createEndpoint, () => HttpResponse.json("wish")));
  },
  play: async ({ args, canvas, userEvent }) => {
    await expect(canvas.getByRole("radio", { name: "Private" })).toBeChecked();
    await expect(canvas.getByRole("button", { name: "Bookmarks" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await userEvent.type(canvas.getByRole("textbox", { name: "Name" }), "Wish list");
    await userEvent.click(canvas.getByRole("button", { name: "Create" }));
    await waitFor(() => expect(args.onClose).toHaveBeenCalledOnce());
  },
});

export const CreateError = meta.story({
  beforeEach({ msw }) {
    msw.use(
      http.post(createEndpoint, () =>
        HttpResponse.json({ message: "Unavailable" }, { status: 400 }),
      ),
    );
  },
  play: async ({ args, canvas, userEvent }) => {
    const name = canvas.getByRole("textbox", { name: "Name" });
    await userEvent.type(name, "Wish list");
    await expect(canvas.queryByText("Created by Alex Morgan")).not.toBeInTheDocument();
    await userEvent.click(canvas.getByRole("radio", { name: "Anyone with the link" }));
    await expect(canvas.getByText("Created by Alex Morgan")).toBeInTheDocument();
    await userEvent.click(canvas.getByRole("button", { name: "Create" }));
    await waitFor(() =>
      expect(canvas.getByRole("alert")).toHaveTextContent("Could not create the collection"),
    );
    await expect(name).toHaveValue("Wish list");
    await expect(canvas.getByRole("radio", { name: "Anyone with the link" })).toBeChecked();
    await expect(args.onClose).not.toHaveBeenCalled();
  },
});

export const CreateWithoutDisplayName = meta.story({
  args: { creator: { name: null } },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("radio", { name: "Anyone with the link" })).toBeDisabled();
  },
});

export const Edit = meta.story({
  render: ({ supabase: client, accountId, onClose }) => (
    <EditCollectionDialog
      supabase={client}
      accountId={accountId}
      onClose={onClose}
      collection={{ id: "desk", name: "Desk rotation", icon: "keyboard" }}
    />
  ),
  play: async ({ canvas, userEvent }) => {
    const keyboard = canvas.getByRole("button", { name: "Keyboard" });
    await userEvent.click(canvas.getByRole("textbox", { name: "Name" }));
    await userEvent.tab();
    await expect(keyboard).toHaveFocus();
    await userEvent.keyboard("{ArrowUp}");
    await expect(canvas.getByRole("button", { name: "Shopping cart" })).toHaveFocus();
    await userEvent.keyboard("{ArrowRight}{ArrowRight}{ArrowDown}");
    const palette = canvas.getByRole("button", { name: "Paint palette" });
    await expect(palette).toHaveFocus();
    // Moving focus doesn't choose an icon.
    await expect(keyboard).toHaveAttribute("aria-pressed", "true");
    await userEvent.keyboard("{Enter}");
    await expect(palette).toHaveAttribute("aria-pressed", "true");
    await expect(keyboard).toHaveAttribute("aria-pressed", "false");
  },
});

export const EditSaved = meta.story({
  render: Edit.input.render,
  play: async ({ args, canvas, msw, userEvent }) => {
    const saved = fn();
    msw.use(
      http.patch(endpoint, async ({ request }) => {
        saved(await request.json());
        return HttpResponse.json({ id: "desk" });
      }),
    );
    await userEvent.click(canvas.getByRole("button", { name: "Gift" }));
    await userEvent.click(canvas.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(args.onClose).toHaveBeenCalledOnce());
    await expect(saved).toHaveBeenCalledWith({ name: "Desk rotation", icon: "redeem" });
  },
});
