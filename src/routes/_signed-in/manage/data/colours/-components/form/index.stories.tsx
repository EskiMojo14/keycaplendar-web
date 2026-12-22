import { createClient } from "@supabase/supabase-js";
import { QueryClientProvider } from "@tanstack/react-query";
import { http, HttpResponse } from "msw";
import { useState } from "react";
import { Provider } from "react-redux";
import { expect, fn, mocked, waitFor } from "storybook/test";

import { CreateColourFab } from "#/routes/_signed-in/manage/data/colours/-components/create-fab";
import {
  ColourList,
  ColourSystemsList,
} from "#/routes/_signed-in/manage/data/colours/-components/list";
import { lookUpColourHexFn } from "#/routes/_signed-in/manage/data/colours/-hex-lookup";
import { makeQueryClient } from "#/shared/lib/query";
import { makeStore } from "#/shared/store";
import { useAppDispatch } from "#/shared/store/hooks";
import { modalOpened } from "#/shared/store/ui";
import preview from "#storybook/preview";
import type { Database } from "#types/supabase";

import { ColourDialogs, ColourForm, SystemForm } from ".";

import "#/routes/_signed-in/manage/data/-styles.css";

const supabase = createClient<Database>("https://colours.storybook.test", "storybook-public-key", {
  auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
});
const system = { name: "Example", is_generic: false, created_at: "2026-01-01T00:00:00Z" };
const gmk = { name: "GMK", is_generic: false, created_at: "2026-01-01T00:00:00Z" };
const pantone = { name: "Pantone", is_generic: false, created_at: "2026-01-01T00:00:00Z" };
/** Receives the body of each colour the stories create. */
const saved = fn();
const colour = {
  system_name: "Example",
  code: "Blue",
  hex: "#123456",
  created_at: system.created_at,
};

function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(makeQueryClient);
  const [store] = useState(makeStore);
  return (
    <Provider store={store}>
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    </Provider>
  );
}

function CreateMenuStory() {
  return (
    <>
      <CreateColourFab />
      <ColourDialogs supabase={supabase} systems={[system]} />
    </>
  );
}

function ManageDialogsStory() {
  const dispatch = useAppDispatch();
  return (
    <>
      <CreateColourFab />
      <ColourSystemsList
        systems={[system]}
        onCreate={() => dispatch(modalOpened("colourSystem"))}
        onEdit={(original) => dispatch(modalOpened("colourSystem", { original }))}
        onDelete={() => {}}
      />
      <ColourList
        colours={[colour]}
        onEdit={(original) => dispatch(modalOpened("colour", { original }))}
        onDelete={() => {}}
      />
      <ColourDialogs supabase={supabase} systems={[system]} />
    </>
  );
}

const meta = preview.meta({
  title: "Features/Manage/Colours/Form",
  component: ColourForm,
  args: { supabase, systems: [system, gmk, pantone], onClose: fn() },
  argTypes: {
    supabase: { control: false },
    systems: { control: false },
    onClose: { control: false },
    original: { control: false },
  },
  decorators: [
    (Story) => (
      <Providers>
        <Story />
      </Providers>
    ),
  ],
  beforeEach() {
    saved.mockClear();
    mocked(lookUpColourHexFn).mockImplementation(async ({ data }) =>
      data.system_name === "GMK" && data.code.toUpperCase() === "WS1" ? "#f6f1e7" : null,
    );
  },
});

export const CreateColour = meta.story({
  play: async ({ canvas, userEvent }) => {
    await waitFor(() =>
      expect(canvas.getByRole("dialog", { name: "Create colour" })).toBeVisible(),
    );
    await expect(canvas.getByRole("textbox", { name: "Colour code" })).toHaveValue("");
    const hex = canvas.getByRole("textbox", { name: "Hex colour" });
    await userEvent.type(hex, "abc");
    await expect(hex).toHaveValue("abc");
    await userEvent.tab();
    await expect(hex).toHaveValue("aabbcc");
    await userEvent.click(hex);
    await userEvent.clear(hex);
    await userEvent.type(hex, "ff0000");
    await expect(hex).toHaveValue("ff0000");
    await userEvent.tab();
    await expect(hex).toHaveValue("ff0000");
  },
});

export const EditColour = meta.story({
  args: { original: colour },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("textbox", { name: "Colour code" })).toHaveValue("Blue");
    await expect(canvas.getByRole("textbox", { name: "Hex colour" })).toHaveValue("123456");
  },
});

export const AutofillsHex = meta.story({
  play: async ({ canvas, userEvent }) => {
    await userEvent.type(canvas.getByRole("combobox", { name: "Colour system" }), "GMK");
    await userEvent.click(await canvas.findByRole("option", { name: "GMK" }));
    const code = canvas.getByRole("textbox", { name: "Colour code" });
    const hex = canvas.getByRole("textbox", { name: "Hex colour" });
    await userEvent.type(code, "ws1");
    await userEvent.tab();
    await waitFor(() => expect(hex).toHaveValue("f6f1e7"));
    await expect(canvas.getByText("Optional, approximated from a GMK colour chart")).toBeVisible();

    await userEvent.clear(code);
    await userEvent.type(code, "Unknown");
    await userEvent.tab();
    await waitFor(() => expect(hex).toHaveValue(""));
    await expect(canvas.getByText("Optional, e.g. abc or ff0000")).toBeVisible();
  },
});

export const ClearsStaleHex = meta.story({
  play: async ({ canvas, userEvent }) => {
    await userEvent.type(canvas.getByRole("combobox", { name: "Colour system" }), "GMK");
    await userEvent.click(await canvas.findByRole("option", { name: "GMK" }));
    const code = canvas.getByRole("textbox", { name: "Colour code" });
    const hex = canvas.getByRole("textbox", { name: "Hex colour" });
    await userEvent.type(code, "WS1");
    await userEvent.tab();
    await waitFor(() => expect(hex).toHaveValue("f6f1e7"));

    mocked(lookUpColourHexFn).mockRejectedValue(new Error("Network error"));
    await userEvent.clear(code);
    await userEvent.type(code, "WS2");
    await userEvent.tab();
    await expect(hex).toHaveValue("");
    await expect(await canvas.findByText("Optional, e.g. abc or ff0000")).toBeVisible();
    await expect(
      canvas.queryByText("Optional, approximated from a GMK colour chart"),
    ).not.toBeInTheDocument();
  },
});

export const SubmitsLookedUpHex = meta.story({
  beforeEach({ msw }) {
    msw.use(
      http.post("https://colours.storybook.test/rest/v1/colors", async ({ request }) => {
        saved(await request.json());
        return new HttpResponse(null, { status: 201 });
      }),
    );
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.type(canvas.getByRole("combobox", { name: "Colour system" }), "GMK");
    await userEvent.click(await canvas.findByRole("option", { name: "GMK" }));
    await userEvent.type(canvas.getByRole("textbox", { name: "Colour code" }), "WS1");
    await userEvent.click(canvas.getByRole("button", { name: "Create" }));
    await waitFor(() =>
      expect(saved).toHaveBeenCalledWith(
        expect.objectContaining({ system_name: "GMK", code: "WS1", hex: "#f6f1e7" }),
      ),
    );
  },
});

export const KeepsEnteredHex = meta.story({
  args: { original: { ...colour, system_name: "GMK", code: "Blue" } },
  play: async ({ canvas, userEvent }) => {
    const code = canvas.getByRole("textbox", { name: "Colour code" });
    await userEvent.clear(code);
    await userEvent.type(code, "WS1");
    await userEvent.tab();
    await expect(canvas.getByRole("textbox", { name: "Hex colour" })).toHaveValue("123456");
    await expect(lookUpColourHexFn).not.toHaveBeenCalled();
  },
});

export const LookupError = meta.story({
  beforeEach() {
    mocked(lookUpColourHexFn).mockRejectedValue(new Error("Network error"));
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.type(canvas.getByRole("combobox", { name: "Colour system" }), "GMK");
    await userEvent.click(await canvas.findByRole("option", { name: "GMK" }));
    await userEvent.type(canvas.getByRole("textbox", { name: "Colour code" }), "WS1");
    await userEvent.tab();
    // A failed lookup leaves the ordinary hint, as the editor can still enter the hex.
    await waitFor(() => expect(lookUpColourHexFn).toHaveBeenCalled());
    await expect(canvas.getByText("Optional, e.g. abc or ff0000")).toBeVisible();
    await expect(canvas.getByRole("textbox", { name: "Hex colour" })).toHaveValue("");
  },
});

export const StandardisesCode = meta.story({
  play: async ({ canvas, userEvent }) => {
    await userEvent.type(canvas.getByRole("combobox", { name: "Colour system" }), "Pantone");
    await userEvent.click(await canvas.findByRole("option", { name: "Pantone" }));
    const code = canvas.getByRole("textbox", { name: "Colour code" });
    await expect(code).toHaveAccessibleDescription("e.g. 100 C");
    await userEvent.type(code, "pms 100c");
    await userEvent.tab();
    await expect(code).toHaveValue("100 C");
  },
});

export const InvalidCode = meta.story({
  play: async ({ canvas, userEvent }) => {
    await userEvent.type(canvas.getByRole("combobox", { name: "Colour system" }), "Pantone");
    await userEvent.click(await canvas.findByRole("option", { name: "Pantone" }));
    const code = canvas.getByRole("textbox", { name: "Colour code" });
    await userEvent.type(code, "100");
    await userEvent.click(canvas.getByRole("button", { name: "Create" }));
    await waitFor(() => expect(code).toHaveFocus());
    await expect(code).toHaveValue("100");
    await expect(canvas.getByText("Enter a Pantone code, such as 100 C")).toBeVisible();
  },
});

export const RestoresTypedCode = meta.story({
  play: async ({ canvas, userEvent }) => {
    const systemField = canvas.getByRole("combobox", { name: "Colour system" });
    await userEvent.type(systemField, "Example");
    await userEvent.click(await canvas.findByRole("option", { name: "Example" }));
    const code = canvas.getByRole("textbox", { name: "Colour code" });
    await userEvent.type(code, "pms 100c");
    await userEvent.tab();
    await expect(code).toHaveValue("pms 100c");

    await userEvent.clear(systemField);
    await userEvent.type(systemField, "Pantone");
    await userEvent.click(await canvas.findByRole("option", { name: "Pantone" }));
    await expect(code).toHaveValue("100 C");

    await userEvent.clear(systemField);
    await userEvent.type(systemField, "Example");
    await userEvent.click(await canvas.findByRole("option", { name: "Example" }));
    await expect(code).toHaveValue("pms 100c");
  },
});

export const MissingSystem = meta.story({
  play: async ({ canvas, userEvent }) => {
    await userEvent.type(canvas.getByRole("textbox", { name: "Colour code" }), "Blue");
    await userEvent.click(canvas.getByRole("button", { name: "Create" }));
    await waitFor(() =>
      expect(canvas.getByRole("combobox", { name: "Colour system" })).toHaveFocus(),
    );
    await expect(canvas.getByText("This field is required")).toBeVisible();
  },
});

export const SaveError = meta.story({
  args: { original: colour },
  beforeEach({ msw }) {
    msw.use(
      http.patch("https://colours.storybook.test/rest/v1/colors", () =>
        HttpResponse.json({ message: "Duplicate" }, { status: 409 }),
      ),
    );
  },
  play: async ({ canvas, userEvent }) => {
    const code = canvas.getByRole("textbox", { name: "Colour code" });
    await userEvent.clear(code);
    await userEvent.type(code, "Other");
    await userEvent.click(canvas.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(canvas.getByRole("alert")).toBeVisible());
    await expect(code).toHaveValue("Other");
  },
});

export const CreateSystem = meta.story({
  render: ({ onClose }) => <SystemForm supabase={supabase} onClose={onClose} />,
  play: async ({ canvas }) => {
    await waitFor(() =>
      expect(canvas.getByRole("dialog", { name: "Create colour system" })).toBeVisible(),
    );
    await expect(canvas.getByRole("textbox", { name: "Name" })).toHaveValue("");
  },
});

export const EditSystem = meta.story({
  render: ({ onClose }) => <SystemForm supabase={supabase} original={system} onClose={onClose} />,
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("textbox", { name: "Name" })).toHaveValue("Example");
  },
});

export const CreateMenu = meta.story({
  render: () => <CreateMenuStory />,
  play: async ({ canvas, userEvent }) => {
    const trigger = canvas.getByRole("button", { name: "Create colour or system" });
    await userEvent.click(trigger);
    await userEvent.click(canvas.getByRole("menuitem", { name: "Colour system" }));
    await waitFor(() =>
      expect(canvas.getByRole("dialog", { name: "Create colour system" })).toBeVisible(),
    );
    await userEvent.click(canvas.getByRole("button", { name: "Cancel" }));
    await userEvent.click(trigger);
    await userEvent.click(canvas.getByRole("menuitem", { name: /^Colour$/ }));
    await waitFor(() =>
      expect(canvas.getByRole("dialog", { name: "Create colour" })).toBeVisible(),
    );
  },
});

export const EditAndCreate = meta.story({
  render: () => <ManageDialogsStory />,
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Edit colour system Example" }));
    await expect(canvas.getByRole("textbox", { name: "Name" })).toHaveValue("Example");
    await userEvent.click(canvas.getByRole("button", { name: "Cancel" }));
    await waitFor(() =>
      expect(canvas.queryByRole("dialog", { name: "Edit colour system" })).not.toBeInTheDocument(),
    );

    await userEvent.click(canvas.getByRole("button", { name: "Edit Example Blue" }));
    await expect(canvas.getByRole("textbox", { name: "Colour code" })).toHaveValue("Blue");
    await expect(canvas.getByRole("textbox", { name: "Hex colour" })).toHaveValue("123456");
    await userEvent.click(canvas.getByRole("button", { name: "Cancel" }));
    await waitFor(() =>
      expect(canvas.queryByRole("dialog", { name: "Edit colour" })).not.toBeInTheDocument(),
    );

    await userEvent.click(canvas.getByRole("button", { name: "Create colour or system" }));
    await userEvent.click(canvas.getByRole("menuitem", { name: /^Colour$/ }));
    await expect(canvas.getByRole("textbox", { name: "Colour code" })).toHaveValue("");
  },
});
