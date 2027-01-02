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
import { createContext, useContext, useState } from "react";
import { Provider } from "react-redux";
import { expect, fn, waitFor, within } from "storybook/test";

import { getColours, getColourSystems } from "#/routes/_signed-in/manage/data/colours/-query";
import { getAllDesigners } from "#/routes/_signed-in/manage/data/designers/-query";
import { getAllManufacturers } from "#/routes/_signed-in/manage/data/manufacturers/-query";
import { getAllMaterials } from "#/routes/_signed-in/manage/data/materials/-query";
import { getAllRegions } from "#/routes/_signed-in/manage/data/regions/-query";
import { getAllVendors, type Vendor } from "#/routes/_signed-in/manage/data/vendors/-query";
import { getAllProfileOptions } from "#/routes/_signed-in/manage/keysets/-query";
import {
  ExternalLinkNavigationItem,
  NavigationRail,
  NavigationRailLayout,
} from "#/shared/components/navigation-rail";
import { MdSymbol } from "#/shared/components/symbol";
import { makeQueryClient } from "#/shared/lib/query";
import { makeStore } from "#/shared/store";
import { code } from "#/utils";
import preview from "#storybook/preview";
import { createDisposablePromise } from "#test/common/disposable-promise";
import type { Database } from "#types/supabase";

import { KeysetForm, type Props } from ".";
import { creatableRows } from "./creatable-rows";

import "#/routes/_signed-in/manage/data/-styles.css";
import "#/shared/components/navigation-rail/index.css";
import "./index.css";
import "./index.stories.css";

const endpoint = "https://keysets.storybook.test/rest/v1/profiles";
const designerEndpoint = "https://keysets.storybook.test/rest/v1/designers";
const designerListEndpoint = "https://keysets.storybook.test/rest/v1/rpc/designer_management_list";
const imageContents = code.html`<svg xmlns="http://www.w3.org/2000/svg" width="4" height="4">
  <rect width="4" height="4" fill="red" />
</svg>`;
/** A valid image of an exact size in megabytes, plus any extra bytes. */
function imageOfSize(name: string, megabytes: number, extraBytes = 0) {
  const size = megabytes * 1024 * 1024 + extraBytes;
  return new File([imageContents.padEnd(size)], name, { type: "image/svg+xml" });
}
/** Chooses a file as the native picker does. `userEvent.upload` only works once per input. */
function chooseFile(input: HTMLElement, file: File) {
  if (!(input instanceof HTMLInputElement)) throw new Error("Expected a file input");
  const transfer = new DataTransfer();
  transfer.items.add(file);
  input.files = transfer.files;
  input.dispatchEvent(new Event("change", { bubbles: true }));
}
const supabase = createClient<Database>("https://keysets.storybook.test", "storybook-public-key", {
  auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
});
const profileRows = [
  { name: "Cherry", default_manufacturer: null, default_material: null, default_sculpt: null },
  { name: "OEM", default_manufacturer: null, default_material: "PBT", default_sculpt: null },
  {
    name: "Ortholinear",
    default_manufacturer: "Example Maker",
    default_material: "ABS",
    default_sculpt: "R-1-R2",
  },
];
const colourRows = [
  {
    system_name: "Example",
    code: "Blue",
    hex: "#123456",
    allow_copy: false,
    created_at: "2026-01-01",
  },
  { system_name: "Example", code: "White", hex: null, allow_copy: false, created_at: "2026-01-01" },
];
const colourSystems = [{ name: "Example", is_generic: false, created_at: "2026-01-01" }];
const manufacturerRows = [
  {
    name: "Example Maker",
    country: null,
    created_at: "2026-01-01",
    keysets: [{ count: 0 }],
    profiles: [{ count: 0 }],
  },
];
const materialRows = [
  { name: "PBT", created_at: "2026-01-01", keysets: [{ count: 0 }], profiles: [{ count: 0 }] },
];
const vendorRows: Array<Vendor> = [
  { name: "Example Vendor", country: null, created_at: "2026-01-01", listings: [] },
];
const regionRows = [{ name: "Europe", created_at: "2026-01-01", listing_regions: [{ count: 0 }] }];
const designerRows = ["Alice", "Bob"].map((username) => ({
  username,
  created_at: "2026-01-01T00:00:00Z",
  keyset_count: 1,
  can_delete: true,
}));
const emptyEtaInput = {
  eta: null,
  eta_precision: "day",
  original_eta: null,
  original_eta_precision: "day",
} as const;
const emptyEtaOutput = {
  eta: null,
  eta_precision: null,
  original_eta: null,
  original_eta_precision: null,
};
const KeysetFormStoryContext = createContext<Props | null>(null);

function KeysetFormStoryRoute() {
  const props = useContext(KeysetFormStoryContext);
  if (props === null) throw new Error("Keyset form story props are missing.");
  return <KeysetForm {...props} />;
}

function KeysetFormStory(props: Props) {
  const [store] = useState(makeStore);
  const [queryClient] = useState(() => {
    const client = makeQueryClient();
    client.setQueryData(getAllProfileOptions(supabase).queryKey, profileRows);
    client.setQueryData(getAllDesigners(supabase).queryKey, designerRows);
    client.setQueryData(getAllManufacturers(supabase).queryKey, [
      {
        name: "Example Maker",
        country: null,
        created_at: "2026-01-01",
        keyset_count: 0,
        profile_count: 0,
      },
    ]);
    client.setQueryData(getAllMaterials(supabase).queryKey, [
      { name: "PBT", created_at: "2026-01-01", keyset_count: 0, profile_count: 0 },
    ]);
    client.setQueryData(getColours(supabase).queryKey, colourRows);
    client.setQueryData(getColourSystems(supabase).queryKey, colourSystems);
    client.setQueryData(getAllVendors(supabase).queryKey, vendorRows);
    client.setQueryData(getAllRegions(supabase).queryKey, [
      { name: "Europe", created_at: "2026-01-01", listing_count: 0 },
    ]);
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
    const keysets = createRoute({
      getParentRoute: () => manage,
      path: "keysets",
      component: KeysetFormStoryRoute,
    });
    return createRouter({
      routeTree: root.addChildren([signedIn.addChildren([manage.addChildren([keysets])])]),
      context: { supabase },
      history: createMemoryHistory({ initialEntries: ["/manage/keysets"] }),
    });
  });

  return (
    <div className="keyset-form-story">
      <Provider store={store}>
        <QueryClientProvider client={queryClient}>
          <KeysetFormStoryContext.Provider value={props}>
            <RouterProvider router={router} />
          </KeysetFormStoryContext.Provider>
        </QueryClientProvider>
      </Provider>
    </div>
  );
}

const meta = preview.meta({
  title: "Features/Manage/Keysets/Form",
  component: KeysetForm,
  render: (args) => <KeysetFormStory {...args} />,
  beforeEach({ msw }) {
    msw.use(
      http.get(endpoint, () => HttpResponse.json(profileRows)),
      http.post("*/manage/keysets/thumbnail-candidates", () =>
        HttpResponse.json(["#ff0000", "#00ff00", "#0000ff", "#ffff00"]),
      ),
      http.get("https://keysets.storybook.test/rest/v1/colors", () =>
        HttpResponse.json(colourRows),
      ),
      http.get("https://keysets.storybook.test/rest/v1/color_systems", () =>
        HttpResponse.json(colourSystems),
      ),
      http.get(
        /^https:\/\/example\.com\/(?:keyset|round-[12])\.png$/,
        () => new HttpResponse(imageContents, { headers: { "Content-Type": "image/svg+xml" } }),
      ),
      http.post(designerListEndpoint, () => HttpResponse.json(designerRows)),
      http.get("https://keysets.storybook.test/rest/v1/vendors", () =>
        HttpResponse.json(vendorRows),
      ),
      http.get("https://keysets.storybook.test/rest/v1/regions", () =>
        HttpResponse.json(regionRows),
      ),
      http.get("https://keysets.storybook.test/rest/v1/manufacturers", () =>
        HttpResponse.json(manufacturerRows),
      ),
      http.get("https://keysets.storybook.test/rest/v1/materials", () =>
        HttpResponse.json(materialRows),
      ),
    );
  },
});

export const Create = meta.story({
  args: { onSubmit: fn() },
  play: async ({ canvas, userEvent, args }) => {
    const profile = canvas.getByRole("combobox", { name: "Profile" });
    await userEvent.click(profile);
    await userEvent.click(canvas.getByRole("option", { name: "Cherry" }));
    await userEvent.type(canvas.getByRole("textbox", { name: "Colourway" }), "Retro");
    await userEvent.type(canvas.getByRole("textbox", { name: "Revision" }), "   ");
    await userEvent.click(canvas.getByRole("combobox", { name: "Designers" }));
    await userEvent.click(canvas.getByRole("option", { name: "Alice" }));
    await userEvent.click(canvas.getByRole("option", { name: "Bob" }));
    await userEvent.keyboard("{Escape}");
    await userEvent.type(canvas.getByRole("textbox", { name: "IC date" }), "31/10/2019");
    await userEvent.type(
      canvas.getByRole("textbox", { name: "Details link" }),
      "https://example.com",
    );
    const image = new File([imageContents], "keyset.svg", { type: "image/svg+xml" });
    await userEvent.upload(
      canvas.getByLabelText(/^Keyset image/, { selector: 'input[type="file"]' }),
      image,
    );
    const imagePreview = await canvas.findByRole("img", { name: "Keyset image preview" });
    await expect(imagePreview).toBeVisible();
    if (!(imagePreview instanceof HTMLImageElement)) throw new Error("Expected an image");
    await imagePreview.decode();
    const salesImage = new File([imageContents], "sales.svg", { type: "image/svg+xml" });
    await userEvent.click(canvas.getByRole("button", { name: "Add sales image" }));
    const salesDialog = within(canvas.getByRole("dialog", { name: "Add sales image" }));
    await userEvent.upload(
      salesDialog.getByLabelText(/^Image/, { selector: 'input[type="file"]' }),
      salesImage,
    );
    await expect(
      await salesDialog.findByRole("img", { name: "Sales image preview" }),
    ).toBeVisible();
    await userEvent.click(salesDialog.getByRole("checkbox", { name: "Third party" }));
    await userEvent.click(salesDialog.getByRole("button", { name: "Save image" }));
    await waitFor(() => expect(canvas.queryByRole("dialog")).not.toBeInTheDocument());
    await userEvent.type(canvas.getByRole("textbox", { name: "Notes" }), "  **Ready**  ");
    await userEvent.click(canvas.getByRole("tab", { name: "Preview" }));
    await expect(canvas.getByText("Ready")).toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: "Save keyset" }));

    await waitFor(async () => {
      await expect(args.onSubmit).toHaveBeenCalledWith({
        profile: "Cherry",
        colorway: "Retro",
        revision: null,
        manufacturer: null,
        material: null,
        sculpt: null,
        designers: ["Alice", "Bob"],
        ic_date: "2019-10-31",
        details: "https://example.com",
        thumbnail: image,
        seed_color: "#ff0000",
        supplemental_images: [],
        keyset_colors: [],
        listings: [],
        kit_prices: [],
        sales_images: [{ id: undefined, image: salesImage, third_party: true }],
        status_override: null,
        gb_launch: null,
        gb_launch_precision: "day",
        gb_end: null,
        ...emptyEtaOutput,
        shipped: null,
        ship_date: null,
        ship_date_precision: null,
        notes: "  **Ready**  ",
      });
    });
  },
});

export const Edit = meta.story({
  args: {
    initialInput: {
      profile: "Ortholinear",
      colorway: "Classic",
      revision: "R2-ABC-01",
      designers: ["Alice", "Bob"],
      ic_date: "2019-10-31",
      details: "https://example.com",
      thumbnail: "https://example.com/keyset.png",
      sales_images: [
        { id: 1, image: "https://example.com/round-1.png", third_party: true },
        { id: 2, image: "https://example.com/round-2.png", third_party: false },
      ],
      gb_launch: "2020-04-01",
      gb_launch_precision: "quarter",
      gb_end: "2020-07-31",
      eta: "2022-04-01",
      eta_precision: "month",
      original_eta: "2023-01-01",
      original_eta_precision: "year",
      shipped: true,
      ship_date: "2021-01-01",
      ship_date_precision: "year",
      notes: "**Designed** with care.",
    },
    onSubmit: fn(),
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("combobox", { name: "Profile" })).toHaveValue("Ortholinear");
    await expect(canvas.getByRole("textbox", { name: "Colourway" })).toHaveValue("Classic");
    await expect(canvas.getByRole("textbox", { name: "Revision" })).toHaveValue("R2-ABC-01");
    await expect(canvas.getByRole("combobox", { name: "Designers" })).toHaveValue("Alice, Bob");
    await expect(canvas.getByRole("textbox", { name: "IC date" })).toHaveValue("31/10/2019");
    const groupBuy = within(canvas.getByRole("group", { name: "Group buy" }));
    const precision = within(groupBuy.getByRole("group", { name: "Start precision" }));
    await expect(precision.getByRole("button", { name: "Quarter" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await expect(canvas.getByRole("combobox", { name: "Quarter" })).toHaveValue("Q2");
    await expect(canvas.getByDisplayValue("2020")).toBeVisible();
    await expect(groupBuy.getByRole("textbox", { name: "End" })).toHaveValue("31/07/2020");
    const shipping = within(canvas.getByRole("group", { name: "Shipping" }));
    await expect(shipping.getByRole("radio", { name: /^Shipped$/ })).toBeChecked();
    await expect(shipping.getAllByRole("group", { name: /^ETA$/ })[0]).toBeVisible();
    await expect(shipping.getAllByRole("group", { name: /^Original ETA$/ })[0]).toBeVisible();
    await expect(shipping.getAllByRole("group", { name: /^Ship date$/ })[0]).toBeVisible();
    await expect(canvas.getByDisplayValue("2021")).toBeVisible();
    await expect(canvas.getByDisplayValue("2022")).toBeVisible();
    await expect(canvas.getByDisplayValue("2023")).toBeVisible();
    await expect(canvas.getByRole("textbox", { name: "Details link" })).toHaveValue(
      "https://example.com",
    );
    await expect(canvas.getByRole("textbox", { name: "Keyset image" })).toHaveValue(
      "https://example.com/keyset.png",
    );
    const salesImages = within(canvas.getByRole("list", { name: "Sales images" }));
    const [firstSales, secondSales] = salesImages.getAllByRole("listitem");
    await expect(firstSales).toHaveTextContent(/round-1\.png.*Third party/);
    await expect(secondSales).toHaveTextContent("round-2.png");
    await expect(secondSales).not.toHaveTextContent("Third party");
    await expect(canvas.getByRole("textbox", { name: "Notes" })).toHaveValue(
      "**Designed** with care.",
    );
  },
});

export const EditOnPhone = Edit.extend({
  play: undefined,
  globals: { viewport: { value: "mobile2", isRotated: false } },
});

export const EditConflict = Edit.extend({
  args: { conflict: "stale" },
  play: async ({ canvas, userEvent }) => {
    const colourway = canvas.getByRole("textbox", { name: "Colourway" });
    await userEvent.clear(colourway);
    await userEvent.type(colourway, "Unsaved draft");
    await expect(canvas.getByRole("alert")).toHaveTextContent(
      "Copy your edits, then reload the page",
    );
    await expect(colourway).toHaveValue("Unsaved draft");
  },
});

export const MissingKeysetConflict = Edit.extend({
  args: { conflict: "missing" },
  play: async ({ canvas, userEvent }) => {
    const colourway = canvas.getByRole("textbox", { name: "Colourway" });
    await userEvent.clear(colourway);
    await userEvent.type(colourway, "Unsaved draft");
    await expect(canvas.getByRole("alert")).toHaveTextContent("This keyset no longer exists");
    await expect(colourway).toHaveValue("Unsaved draft");
  },
});

export const CreateRetryConflict = Create.extend({
  args: { conflict: "createRetry" },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("alert")).toHaveTextContent(
      "Copy your edits and check the catalogue before creating another.",
    );
  },
});

export const Specifications = Edit.extend({
  args: {
    initialInput: {
      ...Edit.input.args.initialInput,
      manufacturer: "Example Maker",
      material: "PBT",
      sculpt: "R1--R2",
    },
  },
  play: async ({ canvas, userEvent, args }) => {
    const manufacturer = canvas.getByRole("combobox", { name: "Manufacturer" });
    const material = canvas.getByRole("combobox", { name: "Material" });
    const sculpt = canvas.getByRole("textbox", { name: "Sculpt" });
    await expect(manufacturer).toHaveValue("Example Maker");
    await expect(material).toHaveValue("PBT");
    await expect(sculpt).toHaveValue("R1--R2");
    await userEvent.click(canvas.getByRole("button", { name: "Save keyset" }));
    await waitFor(() =>
      expect(args.onSubmit).toHaveBeenLastCalledWith(
        expect.objectContaining({
          manufacturer: "Example Maker",
          material: "PBT",
          sculpt: "R1--R2",
        }),
      ),
    );
    await userEvent.clear(manufacturer);
    await userEvent.tab();
    await userEvent.clear(material);
    await userEvent.tab();
    await userEvent.clear(sculpt);
    await userEvent.type(sculpt, "1--2");
    await userEvent.click(canvas.getByRole("button", { name: "Save keyset" }));
    await waitFor(() =>
      expect(args.onSubmit).toHaveBeenLastCalledWith(
        expect.objectContaining({ manufacturer: null, material: null, sculpt: "1--2" }),
      ),
    );
    await userEvent.clear(sculpt);
    await userEvent.type(sculpt, "1-2-3");
    await userEvent.click(canvas.getByRole("button", { name: "Save keyset" }));
    await waitFor(() =>
      expect(args.onSubmit).toHaveBeenLastCalledWith(
        expect.objectContaining({ manufacturer: null, material: null, sculpt: "1-2-3" }),
      ),
    );
    await userEvent.click(manufacturer);
    await userEvent.click(canvas.getByRole("option", { name: "Example Maker" }));
    await expect(manufacturer).toHaveValue("Example Maker");
    await userEvent.click(canvas.getByRole("button", { name: "Undo" }));
    await expect(manufacturer).toHaveValue("");
    await userEvent.click(canvas.getByRole("button", { name: "Redo" }));
    await expect(manufacturer).toHaveValue("Example Maker");
    await userEvent.clear(sculpt);
    await userEvent.click(canvas.getByRole("button", { name: "Save keyset" }));
    await waitFor(() =>
      expect(args.onSubmit).toHaveBeenLastCalledWith(
        expect.objectContaining({ manufacturer: "Example Maker", material: null, sculpt: null }),
      ),
    );
  },
});

export const ProfileDefaults = Edit.extend({
  play: async ({ canvas, userEvent }) => {
    const profile = canvas.getByRole("combobox", { name: "Profile" });
    const manufacturer = canvas.getByRole("combobox", { name: "Manufacturer" });
    const material = canvas.getByRole("combobox", { name: "Material" });
    const sculpt = canvas.getByRole("textbox", { name: "Sculpt" });

    await expect(manufacturer).toHaveAccessibleDescription(
      "Uses the profile default (Example Maker) when blank.",
    );
    await expect(material).toHaveAccessibleDescription(
      "Uses the profile default (ABS) when blank.",
    );
    await expect(sculpt).toHaveAccessibleDescription(
      "Uses the profile default (R-1-R2) when blank. e.g. 0-1-2-3-4-5",
    );
    await userEvent.click(profile);
    await userEvent.click(canvas.getByRole("option", { name: "OEM" }));
    await waitFor(() =>
      expect(manufacturer).toHaveAccessibleDescription("Uses the profile default when blank."),
    );
    await expect(material).toHaveAccessibleDescription(
      "Uses the profile default (PBT) when blank.",
    );
    await expect(sculpt).toHaveAccessibleDescription(
      "Uses the profile default when blank. e.g. 0-1-2-3-4-5",
    );
    await userEvent.click(canvas.getByRole("button", { name: "Undo" }));
    await waitFor(() =>
      expect(manufacturer).toHaveAccessibleDescription(
        "Uses the profile default (Example Maker) when blank.",
      ),
    );
  },
});

export const Colours = Edit.extend({
  args: {
    initialInput: {
      ...Edit.input.args.initialInput,
      keyset_colors: [
        { system_name: "Example", color_code: "Blue", is_primary: true, is_accent: false },
      ],
    },
  },
  beforeEach({ msw }) {
    msw.use(
      ...creatableRows({
        url: "https://keysets.storybook.test/rest/v1/colors",
        rows: colourRows,
        toRow: (colour: { system_name: string; code: string; hex: string }) => ({
          ...colour,
          allow_copy: false,
          created_at: "2026-01-01",
        }),
      }),
      http.post(
        "https://keysets.storybook.test/rest/v1/color_systems",
        () => new HttpResponse(null, { status: 201 }),
      ),
    );
  },
  play: async ({ canvas, userEvent, args }) => {
    const section = within(canvas.getByRole("region", { name: "Colours" }));
    const list = within(section.getByRole("list", { name: "Colours" }));
    await expect(list.getByText("Blue")).toBeVisible();
    await expect(list.getByText("Example")).toBeVisible();
    await expect(section.getByRole("combobox", { name: "Primary colour" })).toHaveValue(
      "Example Blue",
    );
    await userEvent.click(section.getByRole("button", { name: "Add colour" }));
    const dialog = within(canvas.getByRole("dialog", { name: "Add colour" }));
    await userEvent.click(dialog.getByRole("combobox", { name: "Colour" }));
    await expect(dialog.queryByRole("option", { name: "Example Blue" })).not.toBeInTheDocument();
    await userEvent.click(dialog.getByRole("option", { name: "Example White" }));
    await userEvent.click(dialog.getByRole("button", { name: "Add colour" }));
    await expect(list.getByText("White")).toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: "Undo" }));
    await expect(list.queryByText("White")).not.toBeInTheDocument();
    await userEvent.click(canvas.getByRole("button", { name: "Redo" }));
    await expect(list.getByText("White")).toBeVisible();
    await userEvent.click(section.getByRole("button", { name: "Remove Example White" }));
    await expect(list.queryByText("White")).not.toBeInTheDocument();
    await userEvent.click(canvas.getByRole("button", { name: "Undo" }));
    await expect(list.getByText("White")).toBeVisible();
    await userEvent.click(section.getByRole("combobox", { name: "Accent colour" }));
    await expect(section.getByRole("option", { name: "Example White" })).toHaveAttribute(
      "aria-disabled",
      "true",
    );
    await userEvent.click(section.getByRole("option", { name: "Example Blue" }));
    await expect(section.getByRole("combobox", { name: "Accent colour" })).toHaveValue(
      "Example Blue",
    );
    await userEvent.click(section.getByRole("button", { name: "Create colour" }));
    const colourForm = within(canvas.getByRole("dialog", { name: "Create colour" }));
    await userEvent.click(colourForm.getByRole("combobox", { name: "Colour system" }));
    await userEvent.click(colourForm.getByRole("option", { name: "Example" }));
    await userEvent.type(colourForm.getByRole("textbox", { name: "Colour code" }), "Green");
    await userEvent.type(colourForm.getByRole("textbox", { name: "Hex colour" }), "00ff00");
    await userEvent.click(colourForm.getByRole("button", { name: "Create" }));
    await waitFor(() => expect(canvas.queryByRole("dialog")).not.toBeInTheDocument());
    await expect(section.getByRole("button", { name: "Create colour" })).toHaveFocus();
    await userEvent.click(section.getByRole("button", { name: "Add colour" }));
    const newColour = within(canvas.getByRole("dialog", { name: "Add colour" }));
    await userEvent.click(newColour.getByRole("combobox", { name: "Colour" }));
    await userEvent.click(newColour.getByRole("option", { name: "Example Green" }));
    await userEvent.click(newColour.getByRole("button", { name: "Add colour" }));
    await userEvent.click(section.getByRole("combobox", { name: "Primary colour" }));
    await userEvent.click(section.getByRole("option", { name: "Example Green" }));
    await userEvent.click(canvas.getByRole("button", { name: "Undo" }));
    await expect(section.getByRole("combobox", { name: "Primary colour" })).toHaveValue(
      "Example Blue",
    );
    await userEvent.click(canvas.getByRole("button", { name: "Redo" }));
    await expect(section.getByRole("combobox", { name: "Primary colour" })).toHaveValue(
      "Example Green",
    );
    await userEvent.click(section.getByRole("button", { name: "Create colour system" }));
    const system = within(canvas.getByRole("dialog", { name: "Create colour system" }));
    await userEvent.type(system.getByRole("textbox", { name: "Name" }), "New system");
    await userEvent.click(system.getByRole("button", { name: "Create" }));
    await waitFor(() => expect(canvas.queryByRole("dialog")).not.toBeInTheDocument());
    await expect(section.getByRole("button", { name: "Create colour system" })).toHaveFocus();
    await userEvent.click(canvas.getByRole("button", { name: "Save keyset" }));
    await waitFor(async () => {
      await expect(args.onSubmit).toHaveBeenCalledWith(
        expect.objectContaining({
          keyset_colors: [
            { system_name: "Example", color_code: "Blue", is_primary: false, is_accent: true },
            { system_name: "Example", color_code: "White", is_primary: false, is_accent: false },
            { system_name: "Example", color_code: "Green", is_primary: true, is_accent: false },
          ],
        }),
      );
    });
  },
});

export const PaletteWithoutHex = Edit.extend({
  args: {
    initialInput: {
      ...Edit.input.args.initialInput,
      keyset_colors: [
        { system_name: "Example", color_code: "White", is_primary: true, is_accent: true },
      ],
    },
  },
  play: async ({ canvas, userEvent, args }) => {
    const primary = canvas.getByRole("combobox", { name: "Primary colour" });
    const accent = canvas.getByRole("combobox", { name: "Accent colour" });
    await expect(primary).toHaveValue("Example White");
    await expect(accent).toHaveValue("Example White");
    await userEvent.click(primary);
    await userEvent.click(canvas.getByRole("option", { name: "None" }));
    await expect(primary).toHaveValue("None");
    await expect(accent).toHaveValue("Example White");
    await userEvent.click(primary);
    await expect(canvas.getByRole("option", { name: "Example White" })).toHaveAttribute(
      "aria-disabled",
      "true",
    );
    await userEvent.keyboard("{Escape}");
    await userEvent.click(canvas.getByRole("button", { name: "Undo" }));
    await expect(primary).toHaveValue("Example White");
    await userEvent.click(canvas.getByRole("button", { name: "Save keyset" }));
    await waitFor(async () => {
      await expect(args.onSubmit).toHaveBeenCalledWith(
        expect.objectContaining({
          keyset_colors: [
            { system_name: "Example", color_code: "White", is_primary: true, is_accent: true },
          ],
        }),
      );
    });
  },
});

export const EditInMobileLayout = Edit.extend({
  globals: { viewport: { value: "mobile2", isRotated: false } },
  render: (args) => (
    <NavigationRailLayout
      navigation={
        <NavigationRail aria-label="Primary" hideOnMobile>
          <ExternalLinkNavigationItem href="#explore" icon={<MdSymbol>explore</MdSymbol>}>
            Explore
          </ExternalLinkNavigationItem>
        </NavigationRail>
      }
    >
      <KeysetFormStory {...args} />
    </NavigationRailLayout>
  ),
  play: async ({ canvas }) => {
    const addSalesImage = canvas.getByRole("button", { name: "Add sales image" });
    addSalesImage.focus();
    await expect(addSalesImage).toHaveFocus();
    await expect(canvas.getByRole("button", { name: "Save keyset" })).toBeVisible();
  },
});

export const EditHistory = Edit.extend({
  play: async ({ canvas, userEvent }) => {
    const colourway = canvas.getByRole("textbox", { name: "Colourway" });
    const undo = canvas.getByRole("button", { name: "Undo" });
    const redo = canvas.getByRole("button", { name: "Redo" });
    await expect(undo).toHaveAttribute("aria-disabled", "true");
    await userEvent.clear(colourway);
    await userEvent.type(colourway, "Retro");
    await userEvent.click(undo);
    await expect(colourway).toHaveValue("Classic");
    await userEvent.click(redo);
    await expect(colourway).toHaveValue("Retro");
    await userEvent.click(undo);
    await expect(colourway).toHaveValue("Classic");
    await userEvent.type(colourway, " New");
    await expect(redo).toHaveAttribute("aria-disabled", "true");
    await userEvent.click(undo);
    await expect(colourway).toHaveValue("Classic");
  },
});

export const HistoryShortcuts = Edit.extend({
  play: async ({ canvas, userEvent }) => {
    const shipped = canvas.getByRole("radio", { name: /^Shipped$/ });
    await userEvent.click(canvas.getByRole("radio", { name: "Not shipped" }));
    await expect(shipped).not.toBeChecked();
    await userEvent.keyboard("{Control>}z{/Control}");
    await expect(shipped).toBeChecked();
    await userEvent.keyboard("{Control>}{Shift>}z{/Shift}{/Control}");
    await expect(shipped).not.toBeChecked();
    await userEvent.keyboard("{Meta>}z{/Meta}");
    await expect(shipped).toBeChecked();
    await userEvent.keyboard("{Meta>}{Shift>}z{/Shift}{/Meta}");
    await expect(shipped).not.toBeChecked();
    const colourway = canvas.getByRole("textbox", { name: "Colourway" });
    await userEvent.type(colourway, " New");
    const nativeUndo = new KeyboardEvent("keydown", {
      key: "z",
      ctrlKey: true,
      bubbles: true,
      cancelable: true,
    });
    colourway.dispatchEvent(nativeUndo);
    await expect(nativeUndo.defaultPrevented).toBe(false);
    await expect(colourway).toHaveValue("Classic New");
    await expect(shipped).not.toBeChecked();
    await userEvent.click(canvas.getByRole("button", { name: "Add image" }));
    const dialog = within(canvas.getByRole("dialog", { name: "Add image" }));
    await userEvent.click(dialog.getByRole("button", { name: "File" }));
    await userEvent.keyboard("{Control>}z{/Control}");
    await userEvent.click(dialog.getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(canvas.queryByRole("dialog")).not.toBeInTheDocument());
    await expect(shipped).not.toBeChecked();
  },
});

export const StatusOverride = Edit.extend({
  args: {
    initialInput: { ...Edit.input.args.initialInput, status_override: "canceled" },
  },
  play: async ({ canvas, userEvent, args }) => {
    const status = canvas.getByRole("combobox", { name: "Status override" });
    await expect(status).toHaveValue("Cancelled");
    await userEvent.click(canvas.getByRole("button", { name: "Save keyset" }));
    await waitFor(async () => {
      await expect(args.onSubmit).toHaveBeenLastCalledWith(
        expect.objectContaining({ status_override: "canceled" }),
      );
    });

    await userEvent.click(status);
    await userEvent.click(canvas.getByRole("option", { name: "Automatic" }));
    await expect(status).toHaveValue("Automatic");
    await userEvent.click(canvas.getByRole("button", { name: "Save keyset" }));
    await waitFor(async () => {
      await expect(args.onSubmit).toHaveBeenLastCalledWith(
        expect.objectContaining({ status_override: null }),
      );
    });
    await userEvent.click(status);
    await userEvent.click(canvas.getByRole("option", { name: "Live" }));
    await userEvent.click(canvas.getByRole("button", { name: "Save keyset" }));
    await waitFor(async () => {
      await expect(args.onSubmit).toHaveBeenLastCalledWith(
        expect.objectContaining({ status_override: "ongoing" }),
      );
    });
  },
});

export const ImageThemeColour = Edit.extend({
  play: async ({ canvas, userEvent, args }) => {
    const first = await canvas.findByRole("button", { name: "#ff0000" });
    const second = canvas.getByRole("button", { name: "#00ff00" });
    await expect(first).toHaveAttribute("aria-pressed", "true");
    await userEvent.click(second);
    await expect(second).toHaveAttribute("aria-pressed", "true");
    await expect(first).toHaveAttribute("aria-pressed", "false");
    await userEvent.click(canvas.getByRole("button", { name: "Save keyset" }));
    await waitFor(async () => {
      await expect(args.onSubmit).toHaveBeenCalledWith(
        expect.objectContaining({ seed_color: "#00ff00" }),
      );
    });
  },
});

export const ImageThemeColourLoading = Edit.extend({
  beforeEach({ msw }) {
    msw.use(
      http.post("*/manage/keysets/thumbnail-candidates", async () => {
        await delay("infinite");
        return HttpResponse.json([]);
      }),
    );
  },
  play: async ({ canvas }) => {
    const progress = await canvas.findByRole("progressbar", { name: "Finding image colours" });
    await expect(progress).toBeVisible();
    await expect(progress).not.toHaveAttribute("value");
  },
});

export const ImageThemeColourNone = Edit.extend({
  beforeEach({ msw }) {
    msw.use(http.post("*/manage/keysets/thumbnail-candidates", () => HttpResponse.json([])));
  },
  play: async ({ canvas, userEvent, args }) => {
    await expect(
      await canvas.findByText("No suitable theme colours were found in this image."),
    ).toBeVisible();
    await expect(canvas.queryByRole("button", { name: "Retry" })).not.toBeInTheDocument();
    await userEvent.click(canvas.getByRole("button", { name: "Save keyset" }));
    await waitFor(async () => {
      await expect(args.onSubmit).toHaveBeenCalledWith(
        expect.objectContaining({ seed_color: null }),
      );
    });
  },
});

export const ImageThemeColourSaved = ImageThemeColourNone.extend({
  args: {
    initialInput: { ...Edit.input.args.initialInput, seed_color: "#123456" },
  },
  play: async ({ canvas, userEvent, args }) => {
    const saved = await canvas.findByRole("button", { name: "Saved colour #123456" });
    await expect(saved).toHaveAttribute("aria-pressed", "true");
    await expect(canvas.queryByRole("button", { name: "Retry" })).not.toBeInTheDocument();
    await userEvent.click(canvas.getByRole("button", { name: "Save keyset" }));
    await waitFor(async () => {
      await expect(args.onSubmit).toHaveBeenCalledWith(
        expect.objectContaining({ seed_color: "#123456" }),
      );
    });
  },
});

export const ImageThemeColourCompareSaved = Edit.extend({
  args: {
    initialInput: { ...Edit.input.args.initialInput, seed_color: "#123456" },
  },
  play: async ({ canvas, userEvent, args }) => {
    const saved = await canvas.findByRole("button", { name: "Saved colour #123456" });
    const candidate = canvas.getByRole("button", { name: "#00ff00" });
    await expect(saved).toHaveAttribute("aria-pressed", "true");
    await userEvent.click(candidate);
    await expect(saved).toBeVisible();
    await expect(saved).toHaveAttribute("aria-pressed", "false");
    await expect(candidate).toHaveAttribute("aria-pressed", "true");
    await userEvent.click(saved);
    await expect(saved).toHaveAttribute("aria-pressed", "true");
    await userEvent.click(canvas.getByRole("button", { name: "Save keyset" }));
    await waitFor(async () => {
      await expect(args.onSubmit).toHaveBeenCalledWith(
        expect.objectContaining({ seed_color: "#123456" }),
      );
    });
    await waitFor(() => expect(candidate).toBeEnabled());
    await userEvent.click(candidate);
  },
});

export const ImageThemeColourReplaceImage = Edit.extend({
  args: {
    initialInput: { ...Edit.input.args.initialInput, seed_color: "#123456" },
  },
  play: async ({ canvas, userEvent, msw }) => {
    await canvas.findByRole("button", { name: "Saved colour #123456" });
    using response = createDisposablePromise();
    msw.use(
      http.post("*/manage/keysets/thumbnail-candidates", async () => {
        await response.promise;
        return HttpResponse.json(["#ff0000", "#00ff00"]);
      }),
    );
    const image = canvas.getByRole("textbox", { name: "Keyset image" });
    await userEvent.clear(image);
    await userEvent.type(image, "https://example.com/replacement.png");
    // The request is debounced, so wait for it separately from the colours it returns.
    await canvas.findByRole("progressbar", { name: "Finding image colours" });
    response.resolve();
    await canvas.findByRole("button", { name: "#ff0000" });
    await expect(
      canvas.queryByRole("button", { name: "Saved colour #123456" }),
    ).not.toBeInTheDocument();
  },
});

export const ImageThemeColourError = Edit.extend({
  beforeEach({ msw }) {
    msw.use(
      http.post(
        "*/manage/keysets/thumbnail-candidates",
        () => new HttpResponse(null, { status: 500 }),
      ),
    );
  },
  play: async ({ canvas }) => {
    await expect(await canvas.findByRole("alert")).toHaveTextContent(
      "Could not find image colours. Try again.",
    );
    await expect(canvas.getByRole("button", { name: "Retry" })).toBeVisible();
  },
});

export const SavedColourWithUnavailableImage = ImageThemeColourError.extend({
  args: {
    initialInput: { ...Edit.input.args.initialInput, seed_color: "#123456" },
  },
  play: async ({ canvas, userEvent, args }) => {
    await canvas.findByRole("alert");
    await userEvent.click(canvas.getByRole("button", { name: "Save keyset" }));
    await waitFor(async () => {
      await expect(args.onSubmit).toHaveBeenCalledWith(
        expect.objectContaining({ seed_color: "#123456" }),
      );
    });
  },
});

export const ImageThemeColourRetry = Edit.extend({
  beforeEach({ msw }) {
    let attempts = 0;
    msw.use(
      http.post("*/manage/keysets/thumbnail-candidates", () => {
        attempts += 1;
        if (attempts === 1) return new HttpResponse(null, { status: 500 });
        return HttpResponse.json(["#ff0000", "#00ff00"]);
      }),
    );
  },
  play: async ({ canvas, userEvent }) => {
    await canvas.findByRole("alert");
    const colourway = canvas.getByRole("textbox", { name: "Colourway" });
    await userEvent.clear(colourway);
    await userEvent.type(colourway, "Edited colourway");
    await userEvent.click(canvas.getByRole("button", { name: "Retry" }));
    await expect(await canvas.findByRole("button", { name: "#ff0000" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await expect(colourway).toHaveValue("Edited colourway");
  },
});

export const Listings = Edit.extend({
  args: {
    initialInput: {
      ...Edit.input.args.initialInput,
      listings: [
        {
          listing_id: 42,
          vendor_name: "Example Vendor",
          regions: ["Europe"],
          url: "https://example.com/listing",
          gb_end: "2026-04-25",
          eta: "2026-06-01",
          eta_precision: "month",
          ship_date: null,
          ship_date_precision: null,
        },
      ],
    },
  },
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Edit listing for Example Vendor" }));
    let dialog = within(canvas.getByRole("dialog", { name: "Edit listing" }));
    await expect(dialog.getByRole("textbox", { name: "Listing URL" })).toHaveValue(
      "https://example.com/listing",
    );
    await userEvent.clear(dialog.getByRole("textbox", { name: "Listing URL" }));
    await userEvent.click(dialog.getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(canvas.queryByRole("dialog")).not.toBeInTheDocument());
    await userEvent.click(canvas.getByRole("button", { name: "Save keyset" }));
    await waitFor(async () => {
      await expect(args.onSubmit).toHaveBeenCalledWith(
        expect.objectContaining({
          listings: [
            expect.objectContaining({
              listing_id: 42,
              url: "https://example.com/listing",
              eta: "2026-06-01",
              eta_precision: "month",
            }),
          ],
        }),
      );
    });
    await userEvent.click(canvas.getByRole("button", { name: "Edit listing for Example Vendor" }));
    dialog = within(canvas.getByRole("dialog", { name: "Edit listing" }));
    await userEvent.clear(dialog.getByRole("textbox", { name: "Listing URL" }));
    await userEvent.type(
      dialog.getByRole("textbox", { name: "Listing URL" }),
      "https://example.com/updated",
    );
    await userEvent.type(
      within(dialog.getByRole("group", { name: "Ship date" })).getByRole("textbox", {
        name: "Day",
      }),
      "12/05/2026",
    );
    await userEvent.click(dialog.getByRole("button", { name: "Save listing" }));
    await waitFor(() => expect(canvas.queryByRole("dialog")).not.toBeInTheDocument());
    await userEvent.click(canvas.getByRole("button", { name: "Save keyset" }));
    await waitFor(async () => {
      await expect(args.onSubmit).toHaveBeenLastCalledWith(
        expect.objectContaining({
          listings: [
            expect.objectContaining({
              listing_id: 42,
              url: "https://example.com/updated",
              ship_date: "2026-05-12",
              ship_date_precision: "day",
            }),
          ],
        }),
      );
    });
    await userEvent.click(
      canvas.getByRole("button", { name: "Delete listing for Example Vendor" }),
    );
    await expect(canvas.getByRole("button", { name: "Add listing" })).toHaveFocus();
    await userEvent.click(canvas.getByRole("button", { name: "Add listing" }));
    dialog = within(canvas.getByRole("dialog", { name: "Add listing" }));
    await userEvent.click(dialog.getByRole("button", { name: "Save listing" }));
    await expect(dialog.getByRole("combobox", { name: "Vendor" })).toHaveAccessibleDescription(
      "Select a vendor",
    );
    await userEvent.click(dialog.getByRole("combobox", { name: "Vendor" }));
    await userEvent.click(dialog.getByRole("option", { name: "Example Vendor" }));
    await userEvent.click(dialog.getByRole("combobox", { name: "Regions" }));
    await userEvent.click(dialog.getByRole("option", { name: "Europe" }));
    await userEvent.keyboard("{Escape}");
    await userEvent.type(
      dialog.getByRole("textbox", { name: "Listing URL" }),
      "https://example.com",
    );
    await userEvent.click(dialog.getByRole("button", { name: "Save listing" }));
    await waitFor(() => expect(canvas.queryByRole("dialog")).not.toBeInTheDocument());
    await userEvent.click(canvas.getByRole("button", { name: "Save keyset" }));
    await waitFor(async () => {
      await expect(args.onSubmit).toHaveBeenLastCalledWith(
        expect.objectContaining({
          listings: [
            expect.objectContaining({
              vendor_name: "Example Vendor",
              regions: ["Europe"],
              url: "https://example.com",
              eta: null,
              eta_precision: null,
            }),
          ],
        }),
      );
    });
  },
});

export const MissingListingRegion = Edit.extend({
  args: {
    initialInput: {
      ...Edit.input.args.initialInput,
      listings: [
        {
          listing_id: 42,
          vendor_name: "Example Vendor",
          regions: ["Europe", "Oceania"],
          url: null,
          gb_end: null,
          eta: null,
          eta_precision: null,
          ship_date: null,
          ship_date_precision: null,
        },
      ],
    },
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Edit listing for Example Vendor" }));
    const regions = canvas.getByRole("combobox", { name: "Regions" });
    await expect(regions).toHaveAccessibleDescription(
      "Oceania no longer exists. Remove it to save the keyset.",
    );
    await userEvent.click(regions);
    await userEvent.click(canvas.getByRole("option", { name: "Oceania" }));
    await userEvent.keyboard("{Escape}");
    await expect(regions).toHaveValue("Europe");
    await expect(regions).not.toHaveAccessibleDescription();
    await expect(canvas.queryByRole("option", { name: "Oceania" })).not.toBeInTheDocument();
  },
});

export const InvalidListingDateDraft = Listings.extend({
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Edit listing for Example Vendor" }));
    const dialog = within(canvas.getByRole("dialog", { name: "Edit listing" }));
    const eta = dialog.getAllByRole("group", { name: /^ETA$/ })[0];
    if (!eta) throw new Error("Missing ETA picker");
    const year = within(eta).getByRole("textbox", {
      name: "Year",
    });
    await userEvent.clear(year);
    await userEvent.click(dialog.getByRole("button", { name: "Save listing" }));
    await expect(year).toBeInvalid();
    await expect(canvas.getByRole("dialog", { name: "Edit listing" })).toBeVisible();
    await userEvent.type(year, "2027");
    await userEvent.click(dialog.getByRole("button", { name: "Save listing" }));
    await waitFor(() => expect(canvas.queryByRole("dialog")).not.toBeInTheDocument());
  },
});

export const ListingHistory = Listings.extend({
  args: {
    initialInput: {
      ...Listings.input.args.initialInput,
      kit_prices: [{ id: 1, name: "Base", amount: 100, currency: "GBP", listing_ref: "saved:42" }],
    },
  },
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.click(
      canvas.getByRole("button", { name: "Delete listing for Example Vendor" }),
    );
    await userEvent.click(canvas.getByRole("button", { name: "Undo" }));
    await expect(
      canvas.getByRole("button", { name: "Edit listing for Example Vendor" }),
    ).toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: "Save keyset" }));
    await waitFor(async () => {
      await expect(args.onSubmit).toHaveBeenLastCalledWith(
        expect.objectContaining({
          listings: [expect.objectContaining({ listing_id: 42 })],
          kit_prices: [expect.objectContaining({ listing_ref: "saved:42" })],
        }),
      );
    });
    await userEvent.click(canvas.getByRole("button", { name: "Redo" }));
    await expect(
      canvas.queryByRole("button", { name: "Edit listing for Example Vendor" }),
    ).not.toBeInTheDocument();
    await userEvent.click(canvas.getByRole("button", { name: "Save keyset" }));
    await waitFor(async () => {
      await expect(args.onSubmit).toHaveBeenLastCalledWith(
        expect.objectContaining({
          listings: [],
          kit_prices: [expect.objectContaining({ listing_ref: null })],
        }),
      );
    });
  },
});

// Kept apart from Create so neither play function nears the test timeout on CI.
export const Schedule = Edit.extend({
  args: {
    initialInput: {
      ...Edit.input.args.initialInput,
      gb_launch: null,
      gb_launch_precision: "day",
      gb_end: null,
      ...emptyEtaInput,
      shipped: null,
      ship_date: null,
      ship_date_precision: "day",
    },
  },
  play: async ({ canvas, userEvent, args }) => {
    const groupBuy = within(canvas.getByRole("group", { name: "Group buy" }));
    const precision = within(groupBuy.getByRole("group", { name: "Start precision" }));
    const gbStart = within(groupBuy.getByRole("group", { name: /^Start$/ }));
    await userEvent.type(gbStart.getByRole("textbox", { name: "Day" }), "15/03/2026");
    await userEvent.click(precision.getByRole("button", { name: "Month" }));
    await userEvent.type(groupBuy.getByRole("textbox", { name: "End" }), "25/04/2026");
    const eta = within(canvas.getByRole("group", { name: /^ETA$/ }));
    await userEvent.type(eta.getByRole("textbox", { name: "Day" }), "15/06/2026");
    await userEvent.click(
      within(canvas.getByRole("group", { name: "ETA precision" })).getByRole("button", {
        name: "Quarter",
      }),
    );
    const originalEta = within(canvas.getByRole("group", { name: /^Original ETA$/ }));
    await userEvent.type(originalEta.getByRole("textbox", { name: "Day" }), "12/05/2026");
    await userEvent.click(
      within(canvas.getByRole("group", { name: "Original ETA precision" })).getByRole("button", {
        name: "Month",
      }),
    );
    await userEvent.click(canvas.getByRole("radio", { name: /^Shipped$/ }));
    const shipDate = within(canvas.getByRole("group", { name: /^Ship date$/ }));
    await userEvent.type(shipDate.getByRole("textbox", { name: "Day" }), "12/05/2026");
    const shipPrecision = within(canvas.getByRole("group", { name: "Ship date precision" }));
    await userEvent.click(shipPrecision.getByRole("button", { name: "Month" }));
    await userEvent.click(canvas.getByRole("button", { name: "Save keyset" }));

    await waitFor(async () => {
      await expect(args.onSubmit).toHaveBeenCalledWith(
        expect.objectContaining({
          gb_launch: "2026-03-01",
          gb_launch_precision: "month",
          gb_end: "2026-04-25",
          eta: "2026-04-01",
          eta_precision: "quarter",
          original_eta: "2026-05-01",
          original_eta_precision: "month",
          shipped: true,
          ship_date: "2026-05-01",
          ship_date_precision: "month",
        }),
      );
    });
  },
});

export const PrecisionHistory = Edit.extend({
  play: async ({ canvas, userEvent, args }) => {
    const precision = within(canvas.getByRole("group", { name: "Start precision" }));
    await userEvent.click(precision.getByRole("button", { name: "Year" }));
    await userEvent.click(canvas.getByRole("button", { name: "Undo" }));
    await expect(precision.getByRole("button", { name: "Quarter" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await userEvent.click(canvas.getByRole("button", { name: "Save keyset" }));
    await waitFor(async () => {
      await expect(args.onSubmit).toHaveBeenLastCalledWith(
        expect.objectContaining({ gb_launch: "2020-04-01", gb_launch_precision: "quarter" }),
      );
    });
    await userEvent.click(canvas.getByRole("button", { name: "Redo" }));
    await userEvent.click(canvas.getByRole("button", { name: "Save keyset" }));
    await waitFor(async () => {
      await expect(args.onSubmit).toHaveBeenLastCalledWith(
        expect.objectContaining({ gb_launch: "2020-01-01", gb_launch_precision: "year" }),
      );
    });
  },
});

export const KitPrices = Edit.extend({
  args: {
    initialInput: {
      ...Edit.input.args.initialInput,
      listings: [
        {
          listing_id: 42,
          vendor_name: "Example Vendor",
          regions: ["Europe"],
          url: null,
          gb_end: null,
          eta: null,
          eta_precision: null,
          ship_date: null,
          ship_date_precision: null,
        },
      ],
      kit_prices: [
        { id: 1, name: "Base", amount: 100, currency: "GBP", listing_ref: "saved:42" },
        { id: 2, name: "Base", amount: 110, currency: "GBP", listing_ref: null },
      ],
    },
  },
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.click(
      canvas.getByRole("button", { name: "Delete listing for Example Vendor" }),
    );
    await expect(canvas.getByRole("alert")).toHaveTextContent(
      "Remove or change the conflicting unlinked kit price before deleting this listing.",
    );
    const editButtons = canvas.getAllByRole("button", { name: "Edit price for Base" });
    const unlinkedPrice = editButtons[1];
    if (!unlinkedPrice) throw new Error("Unlinked price edit button is missing.");
    await userEvent.click(unlinkedPrice);
    await userEvent.clear(canvas.getByRole("textbox", { name: "Kit name" }));
    await userEvent.type(canvas.getByRole("textbox", { name: "Kit name" }), "Novelties");
    await userEvent.click(canvas.getByRole("button", { name: "Save kit price" }));
    await waitFor(() => expect(canvas.queryByRole("dialog")).not.toBeInTheDocument());
    await expect(canvas.queryByRole("alert")).not.toBeInTheDocument();
    await userEvent.click(
      canvas.getByRole("button", { name: "Delete listing for Example Vendor" }),
    );
    await userEvent.click(canvas.getByRole("button", { name: "Save keyset" }));
    await waitFor(async () => {
      await expect(args.onSubmit).toHaveBeenLastCalledWith(
        expect.objectContaining({
          listings: [],
          kit_prices: [
            expect.objectContaining({ id: 1, listing_ref: null, name: "Base" }),
            expect.objectContaining({ id: 2, listing_ref: null, name: "Novelties" }),
          ],
        }),
      );
    });
  },
});

const onNewKitPriceSubmit = fn<Props["onSubmit"]>();

export const NewKitPrice = Edit.extend({
  args: { onSubmit: onNewKitPriceSubmit },
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Add listing" }));
    await userEvent.click(canvas.getByRole("combobox", { name: "Vendor" }));
    await userEvent.click(canvas.getByRole("option", { name: "Example Vendor" }));
    await userEvent.click(canvas.getByRole("button", { name: "Save listing" }));
    await waitFor(() => expect(canvas.queryByRole("dialog")).not.toBeInTheDocument());
    await userEvent.click(canvas.getByRole("button", { name: "Add kit price" }));
    await userEvent.type(canvas.getByRole("textbox", { name: "Kit name" }), "Base");
    await userEvent.type(canvas.getByRole("textbox", { name: "Amount" }), "99.50");
    await userEvent.type(canvas.getByRole("textbox", { name: "Currency" }), "gbp");
    await userEvent.click(canvas.getByRole("combobox", { name: "Listing" }));
    await userEvent.click(canvas.getByRole("option", { name: "Example Vendor · #1" }));
    await userEvent.click(canvas.getByRole("button", { name: "Save kit price" }));
    await waitFor(() => expect(canvas.queryByRole("dialog")).not.toBeInTheDocument());
    await userEvent.click(canvas.getByRole("button", { name: "Save keyset" }));
    const output = onNewKitPriceSubmit.mock.lastCall?.[0];
    await expect(output?.kit_prices[0]?.listing_ref).toBe(`draft:${output?.listings[0]?.draft_id}`);
    await waitFor(async () => {
      await expect(args.onSubmit).toHaveBeenLastCalledWith(
        expect.objectContaining({
          kit_prices: [
            expect.objectContaining({
              name: "Base",
              amount: 99.5,
              currency: "GBP",
            }),
          ],
        }),
      );
    });
    await userEvent.click(canvas.getByRole("button", { name: "Add kit price" }));
    await userEvent.type(canvas.getByRole("textbox", { name: "Kit name" }), "  Base  ");
    await userEvent.type(canvas.getByRole("textbox", { name: "Amount" }), "not-a-price");
    await userEvent.type(canvas.getByRole("textbox", { name: "Currency" }), "gbp");
    await userEvent.click(canvas.getByRole("combobox", { name: "Listing" }));
    await userEvent.click(canvas.getByRole("option", { name: "Example Vendor · #1" }));
    await userEvent.click(canvas.getByRole("button", { name: "Save kit price" }));
    await expect(canvas.getByText("Enter a valid non-negative amount")).toBeInTheDocument();
    await userEvent.clear(canvas.getByRole("textbox", { name: "Amount" }));
    await userEvent.type(canvas.getByRole("textbox", { name: "Amount" }), "99");
    await userEvent.click(canvas.getByRole("button", { name: "Save kit price" }));
    await expect(
      canvas.getByText("A price for this kit and currency already exists for this listing."),
    ).toBeInTheDocument();
    await userEvent.click(canvas.getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(canvas.queryByRole("dialog")).not.toBeInTheDocument());
    await userEvent.click(canvas.getByRole("button", { name: "Delete price for Base" }));
    await userEvent.click(canvas.getByRole("button", { name: "Save keyset" }));
    await waitFor(async () => {
      await expect(args.onSubmit).toHaveBeenLastCalledWith(
        expect.objectContaining({ kit_prices: [] }),
      );
    });
  },
});

export const SupplementalImages = Edit.extend({
  play: async ({ canvas, userEvent, args }) => {
    const first = new File([imageContents], "first.svg", { type: "image/svg+xml" });
    const second = new File([imageContents], "second.svg", { type: "image/svg+xml" });
    await userEvent.click(canvas.getByRole("button", { name: "Add image" }));
    let dialog = within(canvas.getByRole("dialog", { name: "Add image" }));
    await userEvent.upload(
      dialog.getByLabelText(/^Image/, { selector: 'input[type="file"]' }),
      first,
    );
    await userEvent.click(dialog.getByRole("button", { name: "Save image" }));
    await waitFor(() => expect(canvas.queryByRole("dialog")).not.toBeInTheDocument());
    await expect(canvas.getByText("first.svg")).toBeVisible();

    await userEvent.click(canvas.getByRole("button", { name: "Edit first.svg" }));
    dialog = within(canvas.getByRole("dialog", { name: "Edit image" }));
    await userEvent.click(dialog.getByRole("button", { name: "URL" }));
    await userEvent.type(
      dialog.getByRole("textbox", { name: "Image" }),
      "https://example.com/other.png",
    );
    await userEvent.click(dialog.getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(canvas.queryByRole("dialog")).not.toBeInTheDocument());
    await expect(canvas.getByText("first.svg")).toBeVisible();

    await userEvent.click(canvas.getByRole("button", { name: "Add image" }));
    dialog = within(canvas.getByRole("dialog", { name: "Add image" }));
    await userEvent.upload(
      dialog.getByLabelText(/^Image/, { selector: 'input[type="file"]' }),
      second,
    );
    await userEvent.click(dialog.getByRole("button", { name: "Save image" }));
    await waitFor(() => expect(canvas.queryByRole("dialog")).not.toBeInTheDocument());
    const handle = canvas.getByRole("button", { name: "Reorder second.svg" });
    await userEvent.tab({ shift: true });
    await userEvent.tab({ shift: true });
    await userEvent.tab({ shift: true });
    await expect(handle).toHaveFocus();
    await userEvent.keyboard(" {ArrowUp} ");
    await waitFor(async () => {
      const images = within(canvas.getByRole("region", { name: "Supplemental images" }));
      await expect(images.getAllByRole("listitem")[0]).toHaveTextContent("second.svg");
      await expect(handle).toHaveFocus();
    });
    await userEvent.click(canvas.getByRole("button", { name: "More actions for second.svg" }));
    await expect(canvas.getByRole("menuitem", { name: "Move up" })).toHaveAttribute(
      "aria-disabled",
      "true",
    );
    await userEvent.click(canvas.getByRole("menuitem", { name: "Move down" }));
    const imageList = within(canvas.getByRole("region", { name: "Supplemental images" }));
    await expect(imageList.getAllByRole("listitem")[0]).toHaveTextContent("first.svg");
    await userEvent.click(canvas.getByRole("button", { name: "More actions for second.svg" }));
    await userEvent.click(canvas.getByRole("menuitem", { name: "Move up" }));
    await expect(imageList.getAllByRole("listitem")[0]).toHaveTextContent("second.svg");
    await userEvent.click(canvas.getByRole("button", { name: "Save keyset" }));
    await waitFor(async () => {
      await expect(args.onSubmit).toHaveBeenCalledWith(
        expect.objectContaining({ supplemental_images: [second, first] }),
      );
    });
    await userEvent.click(canvas.getByRole("button", { name: "More actions for first.svg" }));
    await userEvent.click(canvas.getByRole("menuitem", { name: "Delete first.svg" }));
    await waitFor(async () => {
      await expect(canvas.getByRole("button", { name: "Add image" })).toHaveFocus();
    });
    await expect(canvas.queryByText("first.svg")).not.toBeInTheDocument();
  },
});

export const SupplementalImageHistory = Edit.extend({
  play: async ({ canvas, userEvent, args }) => {
    const first = new File([imageContents], "first.svg", { type: "image/svg+xml" });
    const second = new File([imageContents], "second.svg", { type: "image/svg+xml" });
    await userEvent.click(canvas.getByRole("button", { name: "Add image" }));
    let dialog = within(canvas.getByRole("dialog", { name: "Add image" }));
    await userEvent.upload(
      dialog.getByLabelText(/^Image/, { selector: 'input[type="file"]' }),
      first,
    );
    await userEvent.click(dialog.getByRole("button", { name: "Save image" }));
    await waitFor(() => expect(canvas.queryByRole("dialog")).not.toBeInTheDocument());
    await userEvent.click(canvas.getByRole("button", { name: "Add image" }));
    dialog = within(canvas.getByRole("dialog", { name: "Add image" }));
    await userEvent.upload(
      dialog.getByLabelText(/^Image/, { selector: 'input[type="file"]' }),
      second,
    );
    await userEvent.click(dialog.getByRole("button", { name: "Save image" }));
    await waitFor(() => expect(canvas.queryByRole("dialog")).not.toBeInTheDocument());
    const handle = canvas.getByRole("button", { name: "Reorder second.svg" });
    await userEvent.tab({ shift: true });
    await userEvent.tab({ shift: true });
    await userEvent.tab({ shift: true });
    await expect(handle).toHaveFocus();
    await userEvent.keyboard(" {ArrowUp} ");
    await waitFor(async () => {
      const images = within(canvas.getByRole("region", { name: "Supplemental images" }));
      await expect(images.getAllByRole("listitem")[0]).toHaveTextContent("second.svg");
      await expect(handle).toHaveFocus();
    });
    await userEvent.click(canvas.getByRole("button", { name: "Undo" }));
    await userEvent.click(canvas.getByRole("button", { name: "Save keyset" }));
    await waitFor(async () => {
      await expect(args.onSubmit).toHaveBeenLastCalledWith(
        expect.objectContaining({ supplemental_images: [first, second] }),
      );
    });
    await userEvent.click(canvas.getByRole("button", { name: "Redo" }));
    await userEvent.click(canvas.getByRole("button", { name: "Save keyset" }));
    await waitFor(async () => {
      await expect(args.onSubmit).toHaveBeenLastCalledWith(
        expect.objectContaining({ supplemental_images: [second, first] }),
      );
    });
    await userEvent.click(canvas.getByRole("button", { name: "More actions for first.svg" }));
    await userEvent.click(canvas.getByRole("menuitem", { name: "Delete first.svg" }));
    await userEvent.click(canvas.getByRole("button", { name: "Undo" }));
    await userEvent.click(canvas.getByRole("button", { name: "Save keyset" }));
    await waitFor(async () => {
      await expect(args.onSubmit).toHaveBeenLastCalledWith(
        expect.objectContaining({ supplemental_images: [second, first] }),
      );
    });
  },
});

export const SupplementalImageUrl = Edit.extend({
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Add image" }));
    const dialog = within(canvas.getByRole("dialog", { name: "Add image" }));
    await userEvent.click(dialog.getByRole("button", { name: "URL" }));
    const input = dialog.getByRole("textbox", { name: "Image" });
    await userEvent.type(input, "not a URL");
    await userEvent.click(dialog.getByRole("button", { name: "Save image" }));
    await expect(input).toHaveAccessibleDescription("Enter a valid URL");
    await userEvent.clear(input);
    await userEvent.type(input, "https://example.com/image.png");
    await userEvent.click(dialog.getByRole("button", { name: "Save image" }));
    await waitFor(() => expect(canvas.queryByRole("dialog")).not.toBeInTheDocument());
    await expect(canvas.getByText("image.png")).toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: "Save keyset" }));
    await waitFor(async () => {
      await expect(args.onSubmit).toHaveBeenCalledWith(
        expect.objectContaining({ supplemental_images: ["https://example.com/image.png"] }),
      );
    });

    await userEvent.click(canvas.getByRole("button", { name: "Edit image.png" }));
    const editDialog = within(canvas.getByRole("dialog", { name: "Edit image" }));
    const url = editDialog.getByRole("textbox", { name: "Image" });
    await userEvent.clear(url);
    await userEvent.type(url, "https://example.com/other.png");
    await userEvent.click(editDialog.getByRole("button", { name: "Save image" }));
    await waitFor(() => expect(canvas.queryByRole("dialog")).not.toBeInTheDocument());
    await expect(await canvas.findByText("other.png")).toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: "Undo" }));
    await expect(await canvas.findByText("image.png")).toBeVisible();
  },
});

export const ImageUrl = Edit.extend({
  play: async ({ canvas, userEvent, args }) => {
    const image = canvas.getByRole("textbox", { name: "Keyset image" });
    const imageUrl = `${window.location.origin}/logo512.png`;
    await userEvent.clear(image);
    await userEvent.type(image, imageUrl);
    const imagePreview = canvas.getByRole("img", { name: "Keyset image preview" });
    await expect(imagePreview).toBeVisible();
    await expect(
      canvas.getByText("The saved image will use this centre crop (16:9)."),
    ).toBeVisible();
    if (!(imagePreview instanceof HTMLImageElement)) throw new Error("Expected an image");
    await imagePreview.decode();
    await userEvent.click(canvas.getByRole("button", { name: "Save keyset" }));
    await waitFor(async () => {
      await expect(args.onSubmit).toHaveBeenCalledWith(
        expect.objectContaining({ thumbnail: imageUrl }),
      );
    });
  },
});

export const ThumbnailTooSmall = Edit.extend({
  args: {
    thumbnailError: "Use an image at least 480 × 270 pixels.",
    onThumbnailChange: fn(),
  },
  play: async ({ canvas, userEvent, args }) => {
    const image = canvas.getByRole("textbox", { name: "Keyset image" });
    await expect(image).toHaveAccessibleDescription("Use an image at least 480 × 270 pixels.");
    await userEvent.clear(image);
    await expect(args.onThumbnailChange).toHaveBeenCalled();
  },
});

export const ThumbnailCandidateTooSmall = Edit.extend({
  beforeEach({ msw }) {
    msw.use(
      http.post("*/manage/keysets/thumbnail-candidates", () =>
        HttpResponse.json({ code: "too-small" }, { status: 422 }),
      ),
    );
  },
  play: async ({ canvas, userEvent, args }) => {
    await expect(await canvas.findByText("Use an image at least 480 × 270 pixels.")).toBeVisible();
    await expect(canvas.queryByRole("button", { name: "Retry" })).not.toBeInTheDocument();
    await userEvent.click(canvas.getByRole("button", { name: "Save keyset" }));
    await waitFor(async () => {
      await expect(canvas.getByRole("textbox", { name: "Colourway" })).toBeEnabled();
    });
    await expect(args.onSubmit).not.toHaveBeenCalled();
  },
});

export const ThumbnailCandidateInvalid = Edit.extend({
  beforeEach({ msw }) {
    msw.use(
      http.post("*/manage/keysets/thumbnail-candidates", () =>
        HttpResponse.json({ code: "invalid" }, { status: 422 }),
      ),
    );
  },
  play: async ({ canvas, userEvent, args }) => {
    await expect(await canvas.findByRole("alert")).toHaveTextContent("Use a valid PNG");
    await expect(canvas.queryByRole("button", { name: "Retry" })).not.toBeInTheDocument();
    await userEvent.click(canvas.getByRole("button", { name: "Save keyset" }));
    await waitFor(async () => {
      await expect(
        canvas.getByRole("textbox", { name: "Keyset image" }),
      ).toHaveAccessibleDescription(/Use a valid PNG/);
    });
    await expect(args.onSubmit).not.toHaveBeenCalled();
  },
});

export const ThumbnailOverLimit = Edit.extend({
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.click(
      within(canvas.getByRole("group", { name: "Keyset image source" })).getByRole("button", {
        name: "File",
      }),
    );
    const thumbnail = canvas.getByLabelText(/^Keyset image/, { selector: 'input[type="file"]' });
    chooseFile(thumbnail, imageOfSize("thumbnail.svg", 2, 1));
    await waitFor(() =>
      expect(thumbnail).toHaveAccessibleDescription(/Choose an image up to 2 MB\./),
    );
    // Saving returns to the oversized file, even from the other source.
    await userEvent.click(
      within(canvas.getByRole("group", { name: "Keyset image source" })).getByRole("button", {
        name: "URL",
      }),
    );
    await expect(thumbnail).not.toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: "Save keyset" }));
    await waitFor(() => expect(thumbnail).toHaveFocus());
    await expect(args.onSubmit).not.toHaveBeenCalled();

    const allowed = imageOfSize("allowed.svg", 2);
    chooseFile(thumbnail, allowed);
    await waitFor(() => expect(thumbnail).not.toHaveAccessibleDescription(/Choose an image/));
    await userEvent.click(canvas.getByRole("button", { name: "Save keyset" }));
    await waitFor(() =>
      expect(args.onSubmit).toHaveBeenCalledWith(expect.objectContaining({ thumbnail: allowed })),
    );
  },
});

export const SupplementalImageOverLimit = Edit.extend({
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Add image" }));
    const dialog = within(canvas.getByRole("dialog", { name: "Add image" }));
    const image = dialog.getByLabelText(/^Image/, { selector: 'input[type="file"]' });
    await userEvent.upload(image, imageOfSize("large.svg", 4, 1));
    await expect(image).toHaveAccessibleDescription(/Choose an image up to 4 MB\./);
    await userEvent.click(dialog.getByRole("button", { name: "Save image" }));
    await expect(canvas.getByRole("dialog", { name: "Add image" })).toBeVisible();
    await expect(canvas.queryByText("large.svg")).not.toBeInTheDocument();
  },
});

export const SalesImageOverLimit = Edit.extend({
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Add sales image" }));
    const dialog = within(canvas.getByRole("dialog", { name: "Add sales image" }));
    const image = dialog.getByLabelText(/^Image/, { selector: 'input[type="file"]' });
    await userEvent.upload(image, imageOfSize("large.svg", 2, 1));
    await expect(image).toHaveAccessibleDescription(/Choose an image up to 2 MB\./);
    await userEvent.click(dialog.getByRole("button", { name: "Save image" }));
    await expect(canvas.getByRole("dialog", { name: "Add sales image" })).toBeVisible();
    await expect(canvas.queryByText("large.svg")).not.toBeInTheDocument();
  },
});

export const NewImagesOverTotalLimit = Edit.extend({
  play: async ({ canvas, userEvent, args }) => {
    async function addImage(button: HTMLElement, file: File) {
      await userEvent.click(button);
      const dialog = within(canvas.getByRole("dialog"));
      await userEvent.upload(
        dialog.getByLabelText(/^Image/, { selector: 'input[type="file"]' }),
        file,
      );
      await userEvent.click(dialog.getByRole("button", { name: "Save image" }));
      await waitFor(() => expect(canvas.queryByRole("dialog")).not.toBeInTheDocument());
    }
    async function deleteImage(name: string) {
      await userEvent.click(canvas.getByRole("button", { name: `More actions for ${name}` }));
      await userEvent.click(canvas.getByRole("menuitem", { name: `Delete ${name}` }));
    }
    const addSalesImage = canvas.getByRole("button", { name: "Add sales image" });
    const addSupplementalImage = canvas.getByRole("button", { name: "Add image" });
    await addImage(addSalesImage, imageOfSize("sales-1.svg", 2));
    await addImage(addSalesImage, imageOfSize("sales-2.svg", 2));
    await expect(canvas.queryByRole("alert")).not.toBeInTheDocument();
    await addImage(addSalesImage, imageOfSize("sales-3.svg", 1));
    await expect(canvas.getByRole("alert")).toHaveTextContent(
      "New images can total up to 4 MB per save.",
    );
    await userEvent.click(canvas.getByRole("button", { name: "Save keyset" }));
    await expect(addSalesImage).toHaveFocus();
    await expect(addSalesImage).toHaveAccessibleDescription(/New images can total up to 4 MB/);

    await addImage(addSupplementalImage, imageOfSize("supplemental.svg", 1));
    await userEvent.click(canvas.getByRole("button", { name: "Save keyset" }));
    await expect(addSupplementalImage).toHaveFocus();
    await expect(addSupplementalImage).toHaveAccessibleDescription(
      /New images can total up to 4 MB/,
    );
    await expect(args.onSubmit).not.toHaveBeenCalled();

    await deleteImage("sales-1.svg");
    await expect(canvas.queryByRole("alert")).not.toBeInTheDocument();
    await userEvent.click(canvas.getByRole("button", { name: "Save keyset" }));
    await waitFor(() => expect(args.onSubmit).toHaveBeenCalledOnce());
  },
});

export const RequiredImage = Edit.extend({
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.clear(canvas.getByRole("textbox", { name: "Keyset image" }));
    await expect(
      canvas.queryByRole("img", { name: "Keyset image preview" }),
    ).not.toBeInTheDocument();
    await userEvent.click(canvas.getByRole("button", { name: "Save keyset" }));
    await expect(args.onSubmit).not.toHaveBeenCalled();
    await expect(canvas.getByRole("textbox", { name: "Keyset image" })).toHaveAccessibleDescription(
      "Keyset image is required",
    );
    await expect(canvas.getByRole("textbox", { name: "Keyset image" })).toHaveFocus();
  },
});

export const RequiredFileImage = meta.story({
  args: { onSubmit: fn() },
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.click(canvas.getByRole("combobox", { name: "Profile" }));
    await userEvent.click(canvas.getByRole("option", { name: "Cherry" }));
    await userEvent.type(canvas.getByRole("textbox", { name: "Colourway" }), "Retro");
    await userEvent.click(canvas.getByRole("combobox", { name: "Designers" }));
    await userEvent.click(canvas.getByRole("option", { name: "Alice" }));
    await userEvent.keyboard("{Escape}");
    await userEvent.type(canvas.getByRole("textbox", { name: "IC date" }), "31/10/2019");
    await userEvent.type(
      canvas.getByRole("textbox", { name: "Details link" }),
      "https://example.com",
    );
    const file = canvas.getByLabelText(/^Keyset image/, { selector: 'input[type="file"]' });
    await userEvent.click(canvas.getByRole("button", { name: "Save keyset" }));
    await expect(args.onSubmit).not.toHaveBeenCalled();
    await expect(file).toHaveAccessibleDescription(/Keyset image is required/);
    await expect(file).toHaveFocus();
  },
});

export const RetainedImage = Edit.extend({
  play: async ({ canvas, userEvent, args }) => {
    const image = canvas.getByRole("textbox", { name: "Keyset image" });
    if (!(image instanceof HTMLInputElement)) throw new Error("Expected an image URL input");
    const imageUrl = image.value;
    await userEvent.click(
      within(canvas.getByRole("group", { name: "Keyset image source" })).getByRole("button", {
        name: "File",
      }),
    );
    await expect(canvas.getByRole("img", { name: "Keyset image preview" })).toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: "Save keyset" }));
    await waitFor(async () => {
      await expect(args.onSubmit).toHaveBeenCalledWith(
        expect.objectContaining({ thumbnail: imageUrl }),
      );
    });
  },
});

export const SalesImages = Edit.extend({
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Add sales image" }));
    const addDialog = within(canvas.getByRole("dialog", { name: "Add sales image" }));
    await userEvent.click(addDialog.getByRole("button", { name: "Save image" }));
    await expect(
      addDialog.getByLabelText(/^Image/, { selector: 'input[type="file"]' }),
    ).toHaveAccessibleDescription(/Image is required/);
    await userEvent.click(addDialog.getByRole("button", { name: "URL" }));
    const addedUrl = `${window.location.origin}/logo512.png`;
    await userEvent.type(addDialog.getByRole("textbox", { name: "Image" }), addedUrl);
    await userEvent.click(addDialog.getByRole("button", { name: "Save image" }));
    await waitFor(() => expect(canvas.queryByRole("dialog")).not.toBeInTheDocument());

    await userEvent.click(canvas.getByRole("button", { name: "Edit round-1.png" }));
    const editDialog = within(canvas.getByRole("dialog", { name: "Edit sales image" }));
    await expect(editDialog.getByRole("textbox", { name: "Image" })).toHaveValue(
      "https://example.com/round-1.png",
    );
    const thirdParty = editDialog.getByRole("checkbox", { name: "Third party" });
    await expect(thirdParty).toBeChecked();
    await userEvent.click(thirdParty);
    await userEvent.click(editDialog.getByRole("button", { name: "Save image" }));
    await waitFor(() => expect(canvas.queryByRole("dialog")).not.toBeInTheDocument());

    await userEvent.click(canvas.getByRole("button", { name: "More actions for logo512.png" }));
    await userEvent.click(canvas.getByRole("menuitem", { name: "Move up" }));
    await userEvent.click(canvas.getByRole("button", { name: "More actions for round-2.png" }));
    await userEvent.click(canvas.getByRole("menuitem", { name: "Delete round-2.png" }));
    await expect(canvas.getByRole("button", { name: "Add sales image" })).toHaveFocus();

    await userEvent.click(canvas.getByRole("button", { name: "Save keyset" }));
    await waitFor(() =>
      expect(args.onSubmit).toHaveBeenLastCalledWith(
        expect.objectContaining({
          sales_images: [
            { id: 1, image: "https://example.com/round-1.png", third_party: false },
            { id: undefined, image: addedUrl, third_party: false },
          ],
        }),
      ),
    );

    const undo = canvas.getByRole("button", { name: "Undo" });
    // Deleting, moving, editing and adding.
    for (let edits = 0; edits < 4; edits++) {
      await waitFor(() => expect(undo).toHaveAttribute("aria-disabled", "false"));
      await userEvent.click(undo);
    }
    await waitFor(() => expect(undo).toHaveAttribute("aria-disabled", "true"));
    await userEvent.click(canvas.getByRole("button", { name: "Save keyset" }));
    await waitFor(() =>
      expect(args.onSubmit).toHaveBeenLastCalledWith(
        expect.objectContaining({
          sales_images: [
            { id: 1, image: "https://example.com/round-1.png", third_party: true },
            { id: 2, image: "https://example.com/round-2.png", third_party: false },
          ],
        }),
      ),
    );
  },
});

export const InvalidImageUrl = Edit.extend({
  play: async ({ canvas, userEvent, args }) => {
    const image = canvas.getByRole("textbox", { name: "Keyset image" });
    await userEvent.clear(image);
    await userEvent.type(image, "not a URL");
    await userEvent.click(canvas.getByRole("button", { name: "Save keyset" }));
    await expect(args.onSubmit).not.toHaveBeenCalled();
    await expect(image).toBeInvalid();
  },
});

export const InvalidStoredImages = Edit.extend({
  args: {
    initialInput: {
      ...Edit.input.args.initialInput,
      supplemental_images: ["example.com/kit.png"],
      sales_images: [
        { id: 1, image: "https://example.com/round-1.png", third_party: false },
        { id: 2, image: "i.postimg.cc/round-2.png", third_party: true },
      ],
    },
  },
  play: async ({ canvas, userEvent, args }) => {
    const save = canvas.getByRole("button", { name: "Save keyset" });
    await userEvent.click(save);
    const editSupplemental = canvas.getByRole("button", { name: "Edit example.com/kit.png" });
    await expect(editSupplemental).toHaveFocus();
    await expect(editSupplemental).toHaveAccessibleDescription("Enter a valid URL");
    await userEvent.click(
      canvas.getByRole("button", { name: "More actions for example.com/kit.png" }),
    );
    await userEvent.click(canvas.getByRole("menuitem", { name: "Delete example.com/kit.png" }));

    await userEvent.click(save);
    const editSales = canvas.getByRole("button", { name: "Edit i.postimg.cc/round-2.png" });
    await expect(editSales).toHaveFocus();
    await expect(editSales).toHaveAccessibleDescription("Enter a valid URL");
    await expect(args.onSubmit).not.toHaveBeenCalled();

    await userEvent.click(editSales);
    const dialog = within(canvas.getByRole("dialog", { name: "Edit sales image" }));
    const url = dialog.getByRole("textbox", { name: "Image" });
    await userEvent.clear(url);
    await userEvent.type(url, "https://example.com/round-2.png");
    await userEvent.click(dialog.getByRole("button", { name: "Save image" }));
    await waitFor(() => expect(canvas.queryByRole("dialog")).not.toBeInTheDocument());
    await userEvent.click(save);
    await waitFor(() => expect(args.onSubmit).toHaveBeenCalledOnce());
  },
});

export const UnavailableImagePreview = Edit.extend({
  beforeEach({ msw }) {
    msw.use(
      http.get("https://example.com/missing.png", () => new HttpResponse(null, { status: 404 })),
    );
  },
  play: async ({ canvas, userEvent }) => {
    const image = canvas.getByRole("textbox", { name: "Keyset image" });
    await userEvent.clear(image);
    await userEvent.type(image, "https://example.com/missing.png");
    await expect(await canvas.findByText("Could not load the image preview.")).toBeVisible();
    await userEvent.clear(image);
    const imageUrl = `${window.location.origin}/logo512.png`;
    await userEvent.type(image, imageUrl);
    await expect(canvas.getByRole("img", { name: "Keyset image preview" })).toBeVisible();
    await expect(canvas.queryByText("Could not load the image preview.")).not.toBeInTheDocument();
  },
});

export const ClearGbDates = Edit.extend({
  play: async ({ canvas, userEvent, args }) => {
    const groupBuy = within(canvas.getByRole("group", { name: "Group buy" }));
    const precision = within(groupBuy.getByRole("group", { name: "Start precision" }));
    await userEvent.click(precision.getByRole("button", { name: "Day" }));
    const gbStart = within(groupBuy.getByRole("group", { name: /^Start$/ }));
    await userEvent.clear(gbStart.getByRole("textbox", { name: "Day" }));
    await userEvent.tab();
    await userEvent.clear(groupBuy.getByRole("textbox", { name: "End" }));
    await userEvent.tab();
    await userEvent.click(canvas.getByRole("button", { name: "Save keyset" }));
    await waitFor(async () => {
      await expect(args.onSubmit).toHaveBeenCalledWith(
        expect.objectContaining({ gb_launch: null, gb_launch_precision: "day", gb_end: null }),
      );
    });
  },
});

export const InvalidGbDateOrder = Edit.extend({
  play: async ({ canvas, userEvent, args }) => {
    const groupBuy = within(canvas.getByRole("group", { name: "Group buy" }));
    const end = groupBuy.getByRole("textbox", { name: "End" });
    await userEvent.clear(end);
    await userEvent.type(end, "31/03/2020");
    await userEvent.tab();
    await userEvent.click(canvas.getByRole("button", { name: "Save keyset" }));
    await expect(args.onSubmit).not.toHaveBeenCalled();
    await expect(end).toBeInvalid();
    await expect(canvas.getByText("The end date must not be before the start date.")).toBeVisible();
    await userEvent.clear(end);
    await userEvent.type(end, "01/04/2020");
    await userEvent.tab();
    await userEvent.click(canvas.getByRole("button", { name: "Save keyset" }));
    await waitFor(async () => {
      await expect(args.onSubmit).toHaveBeenCalledOnce();
    });
  },
});

export const InvalidDateDrafts = Edit.extend({
  play: async ({ canvas, userEvent, args }) => {
    const icDate = canvas.getByRole("textbox", { name: "IC date" });
    await userEvent.clear(icDate);
    await userEvent.type(icDate, "31/02/2026");
    await userEvent.click(canvas.getByRole("button", { name: "Save keyset" }));
    await expect(icDate).toBeInvalid();
    await expect(args.onSubmit).not.toHaveBeenCalled();
    await userEvent.clear(icDate);
    await userEvent.type(icDate, "31/10/2019");
    await userEvent.tab();
    const eta = canvas.getAllByRole("group", { name: /^ETA$/ })[0];
    if (!eta) throw new Error("Missing ETA picker");
    const year = within(eta).getByRole("textbox", {
      name: "Year",
    });
    await userEvent.clear(year);
    await userEvent.click(canvas.getByRole("button", { name: "Save keyset" }));
    await expect(year).toBeInvalid();
    await expect(args.onSubmit).not.toHaveBeenCalled();
    await userEvent.type(year, "2022");
    await userEvent.click(canvas.getByRole("button", { name: "Save keyset" }));
    await waitFor(async () => {
      await expect(args.onSubmit).toHaveBeenCalledOnce();
    });
  },
});

export const ClearShipping = Edit.extend({
  play: async ({ canvas, userEvent, args }) => {
    const precision = within(canvas.getByRole("group", { name: "Ship date precision" }));
    await userEvent.click(precision.getByRole("button", { name: "Day" }));
    const shipDate = within(canvas.getByRole("group", { name: /^Ship date$/ }));
    await userEvent.clear(shipDate.getByRole("textbox", { name: "Day" }));
    await userEvent.tab();
    await userEvent.click(canvas.getByRole("radio", { name: "Not shipped" }));
    await expect(shipDate.getByRole("textbox", { name: "Day" })).toBeDisabled();
    await userEvent.click(canvas.getByRole("button", { name: "Save keyset" }));
    await waitFor(async () => {
      await expect(args.onSubmit).toHaveBeenCalledWith(
        expect.objectContaining({ shipped: false, ship_date: null, ship_date_precision: null }),
      );
    });
  },
});

export const ShippingToggle = Edit.extend({
  play: async ({ canvas, userEvent, args }) => {
    const shipped = canvas.getByRole("radio", { name: /^Shipped$/ });
    const precision = within(canvas.getByRole("group", { name: "Ship date precision" }));
    await userEvent.click(canvas.getByRole("radio", { name: "Unknown" }));
    await expect(precision.getByRole("button", { name: "Year" })).toBeDisabled();
    await userEvent.click(canvas.getByRole("button", { name: "Save keyset" }));
    await waitFor(async () => {
      await expect(args.onSubmit).toHaveBeenLastCalledWith(
        expect.objectContaining({ shipped: null }),
      );
    });
    await userEvent.click(shipped);
    await expect(precision.getByRole("button", { name: "Year" })).toBeEnabled();
    await expect(canvas.getByDisplayValue("2021")).toBeVisible();
    await userEvent.click(canvas.getByRole("radio", { name: "Not shipped" }));
    await expect(precision.getByRole("button", { name: "Year" })).toBeDisabled();
  },
});

export const ClearEtas = Edit.extend({
  play: async ({ canvas, userEvent, args }) => {
    const etaPrecision = within(canvas.getByRole("group", { name: "ETA precision" }));
    await userEvent.click(etaPrecision.getByRole("button", { name: "Day" }));
    const eta = within(canvas.getByRole("group", { name: /^ETA$/ }));
    await userEvent.clear(eta.getByRole("textbox", { name: "Day" }));
    await userEvent.tab();
    const originalPrecision = within(canvas.getByRole("group", { name: "Original ETA precision" }));
    await userEvent.click(originalPrecision.getByRole("button", { name: "Day" }));
    const originalEta = within(canvas.getByRole("group", { name: /^Original ETA$/ }));
    await userEvent.clear(originalEta.getByRole("textbox", { name: "Day" }));
    await userEvent.tab();
    await userEvent.click(canvas.getByRole("button", { name: "Save keyset" }));
    await waitFor(async () => {
      await expect(args.onSubmit).toHaveBeenCalledWith(expect.objectContaining(emptyEtaOutput));
    });
  },
});

export const SelectedDesignerMissingFromOptions = meta.story({
  args: {
    initialInput: {
      profile: "Cherry",
      colorway: "Retro",
      revision: "",
      designers: ["Former designer"],
      ic_date: "2019-10-31",
      details: "https://example.com",
      thumbnail: "https://example.com/keyset.png",
      sales_images: [],
      gb_launch: null,
      gb_launch_precision: "day",
      gb_end: null,
      ...emptyEtaInput,
      shipped: null,
      ship_date: null,
      ship_date_precision: "day",
      notes: null,
    },
    onSubmit: fn(),
  },
  play: async ({ canvas, userEvent, args }) => {
    await expect(canvas.getByRole("combobox", { name: "Designers" })).toHaveValue(
      "Former designer",
    );
    await userEvent.click(canvas.getByRole("button", { name: "Save keyset" }));
    await waitFor(() =>
      expect(args.onSubmit).toHaveBeenCalledWith({
        profile: "Cherry",
        colorway: "Retro",
        revision: null,
        manufacturer: null,
        material: null,
        sculpt: null,
        designers: ["Former designer"],
        ic_date: "2019-10-31",
        details: "https://example.com",
        thumbnail: "https://example.com/keyset.png",
        seed_color: "#ff0000",
        supplemental_images: [],
        keyset_colors: [],
        listings: [],
        kit_prices: [],
        sales_images: [],
        status_override: null,
        gb_launch: null,
        gb_launch_precision: "day",
        gb_end: null,
        ...emptyEtaOutput,
        shipped: null,
        ship_date: null,
        ship_date_precision: null,
        notes: null,
      }),
    );
  },
});

export const InvalidColourway = meta.story({
  args: {
    initialInput: {
      profile: "Cherry",
      colorway: "",
      revision: "",
      designers: ["Alice"],
      ic_date: "2019-10-31",
      details: "https://example.com",
      thumbnail: "https://example.com/keyset.png",
      gb_launch: null,
      gb_launch_precision: "day",
      gb_end: null,
      ...emptyEtaInput,
      shipped: null,
      ship_date: null,
      ship_date_precision: "day",
      notes: null,
    },
    onSubmit: fn(),
  },
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.type(canvas.getByRole("textbox", { name: "Colourway" }), "   ");
    await userEvent.click(canvas.getByRole("button", { name: "Save keyset" }));

    await expect(canvas.getByText("Colourway is required")).toBeVisible();
    await expect(args.onSubmit).not.toHaveBeenCalled();
  },
});

export const RequiredDesigner = meta.story({
  args: {
    initialInput: {
      profile: "Cherry",
      colorway: "Retro",
      revision: "",
      designers: [],
      ic_date: "2019-10-31",
      details: "https://example.com",
      thumbnail: "https://example.com/keyset.png",
      gb_launch: null,
      gb_launch_precision: "day",
      gb_end: null,
      ...emptyEtaInput,
      shipped: null,
      ship_date: null,
      ship_date_precision: "day",
      notes: null,
    },
    onSubmit: fn(),
  },
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Save keyset" }));
    await expect(canvas.getByRole("combobox", { name: "Designers" })).toBeInvalid();
    await expect(args.onSubmit).not.toHaveBeenCalled();
  },
});

export const Submitting = meta.story({
  args: {
    initialInput: {
      profile: "Cherry",
      colorway: "Retro",
      revision: "",
      designers: ["Alice"],
      ic_date: "2019-10-31",
      details: "https://example.com",
      thumbnail: "https://example.com/keyset.png",
      gb_launch: null,
      gb_launch_precision: "day",
      gb_end: null,
      ...emptyEtaInput,
      shipped: null,
      ship_date: null,
      ship_date_precision: "day",
      notes: null,
    },
    onSubmit: fn(async () => delay(1000)),
  },
  play: async ({ canvas, userEvent, args }) => {
    const save = canvas.getByRole("button", { name: "Save keyset" });
    await userEvent.click(save);
    await waitFor(() => expect(args.onSubmit).toHaveBeenCalledOnce());
    await expect(save).toHaveAttribute("aria-busy", "true");
    await expect(canvas.getByRole("textbox", { name: "Colourway" })).toBeDisabled();
    await expect(canvas.getByRole("textbox", { name: "Notes" })).toBeDisabled();
    await userEvent.click(save);
    await waitFor(async () => {
      await expect(args.onSubmit).toHaveBeenCalledOnce();
    });
    await waitFor(() => expect(canvas.getByRole("textbox", { name: "Colourway" })).toBeEnabled());
    await expect(save).not.toHaveAttribute("aria-busy", "true");
  },
});

export const InvalidDetailsLink = meta.story({
  args: {
    initialInput: {
      profile: "Cherry",
      colorway: "Retro",
      revision: "",
      designers: ["Alice"],
      ic_date: "2019-10-31",
      details: "not a URL",
      thumbnail: "https://example.com/keyset.png",
      gb_launch: null,
      gb_launch_precision: "day",
      gb_end: null,
      ...emptyEtaInput,
      shipped: null,
      ship_date: null,
      ship_date_precision: "day",
      notes: null,
    },
    onSubmit: fn(),
  },
  play: async ({ canvas, userEvent, args }) => {
    const details = canvas.getByRole("textbox", { name: "Details link" });
    await userEvent.click(canvas.getByRole("button", { name: "Save keyset" }));
    await expect(details).toBeInvalid();
    await expect(args.onSubmit).not.toHaveBeenCalled();
    await userEvent.clear(details);
    await userEvent.type(details, "https://example.com");
    await userEvent.click(canvas.getByRole("button", { name: "Save keyset" }));
    await waitFor(async () => {
      await expect(args.onSubmit).toHaveBeenCalledWith(
        expect.objectContaining({ details: "https://example.com" }),
      );
    });
  },
});

export const RequiredIcDate = meta.story({
  args: {
    initialInput: {
      profile: "Cherry",
      colorway: "Retro",
      revision: "",
      designers: ["Alice"],
      ic_date: "",
      details: "https://example.com",
      thumbnail: "https://example.com/keyset.png",
      gb_launch: null,
      gb_launch_precision: "day",
      gb_end: null,
      ...emptyEtaInput,
      shipped: null,
      ship_date: null,
      ship_date_precision: "day",
      notes: null,
    },
    onSubmit: fn(),
  },
  play: async ({ canvas, userEvent, args }) => {
    const date = canvas.getByRole("textbox", { name: "IC date" });
    await userEvent.click(canvas.getByRole("button", { name: "Save keyset" }));
    await expect(date).toBeInvalid();
    await expect(args.onSubmit).not.toHaveBeenCalled();
    await userEvent.type(date, "31/02/2026");
    await userEvent.tab();
    await expect(date).toBeInvalid();
    await userEvent.clear(date);
    await userEvent.type(date, "28/02/2026");
    await userEvent.click(canvas.getByRole("button", { name: "Save keyset" }));
    await waitFor(async () => {
      await expect(args.onSubmit).toHaveBeenCalledWith(
        expect.objectContaining({ ic_date: "2026-02-28" }),
      );
    });
  },
});

export const AddDesigner = meta.story({
  args: { onSubmit: fn() },
  beforeEach({ msw }) {
    msw.use(
      ...creatableRows({
        url: designerEndpoint,
        listRpcUrl: designerListEndpoint,
        rows: designerRows,
        toRow: (designer: { username: string }) => ({
          ...designer,
          created_at: "2026-01-01T00:00:00Z",
          keyset_count: 0,
          can_delete: true,
        }),
      }),
    );
  },
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.type(canvas.getByRole("textbox", { name: "Colourway" }), "Retro");
    const addDesigner = canvas.getByRole("button", { name: "Create designer" });
    await userEvent.click(addDesigner);
    await userEvent.click(canvas.getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(addDesigner).toHaveFocus());
    await userEvent.click(addDesigner);
    await userEvent.type(canvas.getByRole("textbox", { name: "Name" }), "Charlie");
    await userEvent.click(canvas.getByRole("button", { name: /^Create$/ }));
    await waitFor(() =>
      expect(canvas.queryByRole("dialog", { name: "Create designer" })).not.toBeInTheDocument(),
    );
    await waitFor(() => expect(addDesigner).toHaveFocus());
    await userEvent.click(canvas.getByRole("combobox", { name: "Designers" }));
    await userEvent.click(canvas.getByRole("option", { name: "Charlie" }));
    await expect(canvas.getByRole("combobox", { name: "Designers" })).toHaveValue("Charlie");
    await userEvent.keyboard("{Escape}");
    await expect(canvas.getByRole("textbox", { name: "Colourway" })).toHaveValue("Retro");
    await expect(args.onSubmit).not.toHaveBeenCalled();
  },
});

export const AddVendor = meta.story({
  args: { onSubmit: fn() },
  beforeEach({ msw }) {
    msw.use(
      ...creatableRows({
        url: "https://keysets.storybook.test/rest/v1/vendors",
        rows: vendorRows,
        toRow: (vendor: { name: string; country: string | null }) => ({
          ...vendor,
          created_at: "2026-01-01",
          listings: [],
        }),
      }),
    );
  },
  play: async ({ canvas, userEvent, args }) => {
    const colourway = canvas.getByRole("textbox", { name: "Colourway" });
    await userEvent.type(colourway, "Retro");
    const addVendor = canvas.getByRole("button", { name: "Create vendor" });
    await userEvent.click(addVendor);
    await userEvent.click(canvas.getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(addVendor).toHaveFocus());
    await userEvent.click(addVendor);
    await userEvent.type(canvas.getByRole("textbox", { name: "Name" }), "New Vendor");
    await userEvent.click(canvas.getByRole("button", { name: /^Create$/ }));
    await waitFor(() =>
      expect(canvas.queryByRole("dialog", { name: "Create vendor" })).not.toBeInTheDocument(),
    );
    await waitFor(() => expect(addVendor).toHaveFocus());
    await userEvent.click(canvas.getByRole("button", { name: "Add listing" }));
    await userEvent.click(canvas.getByRole("combobox", { name: "Vendor" }));
    await userEvent.click(canvas.getByRole("option", { name: "New Vendor" }));
    await userEvent.click(canvas.getByRole("button", { name: "Save listing" }));
    await expect(canvas.getByRole("button", { name: "Edit listing for New Vendor" })).toBeVisible();
    await expect(colourway).toHaveValue("Retro");
    await expect(args.onSubmit).not.toHaveBeenCalled();
  },
});

export const AddRegion = meta.story({
  args: { onSubmit: fn() },
  beforeEach({ msw }) {
    msw.use(
      ...creatableRows({
        url: "https://keysets.storybook.test/rest/v1/regions",
        rows: regionRows,
        toRow: (region: { name: string }) => ({
          ...region,
          created_at: "2026-01-01",
          listing_regions: [{ count: 0 }],
        }),
      }),
    );
  },
  play: async ({ canvas, userEvent, args }) => {
    const colourway = canvas.getByRole("textbox", { name: "Colourway" });
    await userEvent.type(colourway, "Retro");
    const addRegion = canvas.getByRole("button", { name: "Create region" });
    await userEvent.click(addRegion);
    await userEvent.click(canvas.getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(addRegion).toHaveFocus());
    await userEvent.click(addRegion);
    await userEvent.type(canvas.getByRole("textbox", { name: "Name" }), "Oceania");
    await userEvent.click(canvas.getByRole("button", { name: /^Create$/ }));
    await waitFor(() =>
      expect(canvas.queryByRole("dialog", { name: "Create region" })).not.toBeInTheDocument(),
    );
    await waitFor(() => expect(addRegion).toHaveFocus());
    await userEvent.click(canvas.getByRole("button", { name: "Add listing" }));
    await userEvent.click(canvas.getByRole("combobox", { name: "Regions" }));
    await userEvent.click(canvas.getByRole("option", { name: "Oceania" }));
    await userEvent.keyboard("{Escape}");
    await expect(canvas.getByRole("combobox", { name: "Regions" })).toHaveValue("Oceania");
    await expect(colourway).toHaveValue("Retro");
    await expect(args.onSubmit).not.toHaveBeenCalled();
  },
});

export const AddManufacturer = meta.story({
  args: { onSubmit: fn() },
  beforeEach({ msw }) {
    msw.use(
      ...creatableRows({
        url: "https://keysets.storybook.test/rest/v1/manufacturers",
        rows: manufacturerRows,
        toRow: (manufacturer: { name: string; country: string | null }) => ({
          ...manufacturer,
          created_at: "2026-01-01",
          keysets: [{ count: 0 }],
          profiles: [{ count: 0 }],
        }),
      }),
    );
  },
  play: async ({ canvas, userEvent, args }) => {
    const colourway = canvas.getByRole("textbox", { name: "Colourway" });
    await userEvent.type(colourway, "Retro");
    const addManufacturer = canvas.getByRole("button", { name: "Create manufacturer" });
    await userEvent.click(addManufacturer);
    await userEvent.click(canvas.getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(addManufacturer).toHaveFocus());
    await userEvent.click(addManufacturer);
    await userEvent.type(canvas.getByRole("textbox", { name: "Name" }), "New Maker");
    await userEvent.click(canvas.getByRole("button", { name: /^Create$/ }));
    await waitFor(() =>
      expect(canvas.queryByRole("dialog", { name: "Create manufacturer" })).not.toBeInTheDocument(),
    );
    await waitFor(() => expect(addManufacturer).toHaveFocus());
    await userEvent.click(canvas.getByRole("combobox", { name: "Manufacturer" }));
    await userEvent.click(canvas.getByRole("option", { name: "New Maker" }));
    await expect(canvas.getByRole("combobox", { name: "Manufacturer" })).toHaveValue("New Maker");
    await expect(colourway).toHaveValue("Retro");
    await expect(args.onSubmit).not.toHaveBeenCalled();
  },
});

export const AddMaterial = meta.story({
  args: { onSubmit: fn() },
  beforeEach({ msw }) {
    msw.use(
      ...creatableRows({
        url: "https://keysets.storybook.test/rest/v1/materials",
        rows: materialRows,
        toRow: (material: { name: string }) => ({
          ...material,
          created_at: "2026-01-01",
          keysets: [{ count: 0 }],
          profiles: [{ count: 0 }],
        }),
      }),
    );
  },
  play: async ({ canvas, userEvent, args }) => {
    const colourway = canvas.getByRole("textbox", { name: "Colourway" });
    await userEvent.type(colourway, "Retro");
    const addMaterial = canvas.getByRole("button", { name: "Create material" });
    await userEvent.click(addMaterial);
    await userEvent.click(canvas.getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(addMaterial).toHaveFocus());
    await userEvent.click(addMaterial);
    await userEvent.type(canvas.getByRole("textbox", { name: "Name" }), "POM");
    await userEvent.click(canvas.getByRole("button", { name: /^Create$/ }));
    await waitFor(() =>
      expect(canvas.queryByRole("dialog", { name: "Create material" })).not.toBeInTheDocument(),
    );
    await waitFor(() => expect(addMaterial).toHaveFocus());
    await userEvent.click(canvas.getByRole("combobox", { name: "Material" }));
    await userEvent.click(canvas.getByRole("option", { name: "POM" }));
    await expect(canvas.getByRole("combobox", { name: "Material" })).toHaveValue("POM");
    await expect(colourway).toHaveValue("Retro");
    await expect(args.onSubmit).not.toHaveBeenCalled();
  },
});

export const AddProfile = meta.story({
  args: { onSubmit: fn() },
  beforeEach({ msw }) {
    msw.use(
      ...creatableRows({
        url: endpoint,
        rows: profileRows,
        toRow: (profile: (typeof profileRows)[number]) => profile,
      }),
    );
  },
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.type(canvas.getByRole("textbox", { name: "Colourway" }), "Retro");
    const addProfile = canvas.getByRole("button", { name: "Create profile" });
    await userEvent.click(addProfile);
    await waitFor(() => expect(canvas.getByRole("textbox", { name: "Name" })).toBeVisible());
    await userEvent.click(canvas.getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(addProfile).toHaveFocus());
    await expect(canvas.getByRole("textbox", { name: "Colourway" })).toHaveValue("Retro");

    await userEvent.click(addProfile);
    await userEvent.type(canvas.getByRole("textbox", { name: "Name" }), "Example");
    await userEvent.click(canvas.getByRole("combobox", { name: "Default manufacturer" }));
    await userEvent.click(canvas.getByRole("option", { name: "Example Maker" }));
    await userEvent.type(canvas.getByRole("textbox", { name: "Default sculpt" }), "1-2-3");
    await userEvent.click(canvas.getByRole("button", { name: /^Create$/ }));
    await waitFor(() =>
      expect(canvas.queryByRole("dialog", { name: "Create profile" })).toBeNull(),
    );
    await userEvent.click(canvas.getByRole("combobox", { name: "Profile" }));
    await userEvent.click(canvas.getByRole("option", { name: "Example" }));
    await expect(canvas.getByRole("combobox", { name: "Profile" })).toHaveValue("Example");
    await expect(
      canvas.getByRole("combobox", { name: "Manufacturer" }),
    ).toHaveAccessibleDescription("Uses the profile default (Example Maker) when blank.");
    await expect(canvas.getByRole("textbox", { name: "Sculpt" })).toHaveAccessibleDescription(
      "Uses the profile default (1-2-3) when blank. e.g. 0-1-2-3-4-5",
    );
    await expect(canvas.getByRole("textbox", { name: "Colourway" })).toHaveValue("Retro");
    await expect(args.onSubmit).not.toHaveBeenCalled();
  },
});
