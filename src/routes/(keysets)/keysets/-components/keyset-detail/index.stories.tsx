import { today } from "@internationalized/date";
import { useState, type PropsWithChildren } from "react";
import { Provider } from "react-redux";
import { expect, fn, waitFor } from "storybook/test";

import {
  CollectionsButton,
  PublicDetailActions,
  SavedSetButtons,
  SavedSetsError,
  SavedSetsStatus,
} from "#/routes/(keysets)/keysets/-components/detail-actions";
import * as copy from "#/routes/(keysets)/keysets/-components/detail-actions/copy";
import { LoadingIndicator } from "#/shared/components/loading-indicator";
import { SeedColorContext } from "#/shared/components/prefs/context";
import { SnackbarHost } from "#/shared/components/snackbar";
import type { UserKeysetCategory } from "#/shared/lib/keysets/saved";
import { useKeysetPalette } from "#/shared/lib/keysets/use-keyset-palette";
import { makeStore } from "#/shared/store";
import preview from "#storybook/preview";
import katLichPortrait from "#test/common/fixtures/kat-lich-portrait.png?url";
import katLichThumbnail from "#test/common/fixtures/kat-lich.png?url";
import { katLich, wsMizu } from "#test/common/fixtures/keysets";
import wsMizuSquare from "#test/common/fixtures/ws-mizu-square.jpg?url";
import wsMizuThumbnail from "#test/common/fixtures/ws-mizu.jpg?url";
import { mockShareSupport } from "#test/common/share-support";

import { KeysetDetail } from ".";

import "./index.css";

const shareUrl = `https://keycaplendar.eskimojo.dev/keysets/${katLich.id}/KAT%20Lich`;

function DetailStoryProvider({ children }: PropsWithChildren) {
  const [store] = useState(makeStore);
  return (
    <Provider store={store}>
      {children}
      <SnackbarHost />
    </Provider>
  );
}

const meta = preview.meta({
  title: "Features/Keyset/Detail",
  component: KeysetDetail,
  args: { keyset: { ...katLich, thumbnail: katLichThumbnail }, suspendPalette: true },
  argTypes: { suspendPalette: { control: false } },
  parameters: { layout: "fullscreen" },
  decorators: [
    (Story, { args }) => {
      const palette = useKeysetPalette(args.keyset);
      return (
        <DetailStoryProvider>
          {palette && (
            <>
              <link rel="stylesheet" href={palette.href} />
              <link rel="stylesheet" href={palette.harmonizedHref} />
            </>
          )}
          <Story />
        </DetailStoryProvider>
      );
    },
  ],
});

export const WithSeedColour = meta.story({});

export const ColourSystems = meta.story({
  args: {
    keyset: {
      ...katLich,
      thumbnail: katLichThumbnail,
      keyset_colors: [
        ...katLich.keyset_colors,
        {
          system_name: "RAL",
          color_code: "9003",
          hex: "#ecece7",
          is_primary: false,
          is_accent: false,
          allow_copy: false,
          is_generic: false,
        },
        {
          system_name: "RAL",
          color_code: "Unknown hex",
          hex: null,
          is_primary: false,
          is_accent: false,
          allow_copy: false,
          is_generic: false,
        },
        {
          system_name: "Generic",
          color_code: "Purple",
          hex: "#800080",
          is_primary: false,
          is_accent: false,
          allow_copy: false,
          is_generic: true,
        },
      ],
    },
  },
});

export const CopyableColours = meta.story({
  args: {
    keyset: {
      ...katLich,
      thumbnail: katLichThumbnail,
      keyset_colors: [
        ...katLich.keyset_colors.map((colour) => ({ ...colour, allow_copy: true })),
        {
          system_name: "Pantone",
          color_code: "Not copyable",
          hex: "#ecece7",
          allow_copy: false,
          is_primary: false,
          is_accent: false,
          is_generic: false,
        },
        {
          system_name: "Pantone",
          color_code: "Unknown hex",
          hex: null,
          allow_copy: true,
          is_primary: false,
          is_accent: false,
          is_generic: false,
        },
      ],
    },
  },
  play: async ({ canvas }) => {
    const copyButtons = canvas.getAllByRole("button", { name: /^Copy #/ });
    await expect(copyButtons.map((button) => button.getAttribute("aria-label"))).toEqual([
      "Copy #dfcde7",
      "Copy #eec06e",
    ]);
  },
});

export const CopyableColoursOnPhone = CopyableColours.extend({
  globals: { viewport: { value: "mobile2", isRotated: false } },
  play: undefined,
});

export const ColourSystemsOnPhone = ColourSystems.extend({
  globals: { viewport: { value: "mobile2", isRotated: false } },
});

export const MoreImages = meta.story({
  args: {
    keyset: {
      ...katLich,
      thumbnail: katLichThumbnail,
      supplemental_images: [katLichThumbnail, wsMizuSquare, katLichPortrait, wsMizuThumbnail],
    },
  },
});

export const AdditionalImageLightbox = MoreImages.extend({
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Open KAT Lich image 2" }));
    await waitFor(() =>
      expect(canvas.getByRole("dialog", { name: "KAT Lich image 2" })).toBeVisible(),
    );
    await expect(canvas.getByRole("link", { name: "Open original" })).toHaveAttribute(
      "href",
      wsMizuSquare,
    );
  },
});

export const AdditionalImageLightboxOnPhone = AdditionalImageLightbox.extend({
  globals: { viewport: { value: "mobile2", isRotated: false } },
});

export const MoreImagesOnPhone = MoreImages.extend({
  globals: { viewport: { value: "mobile2", isRotated: false } },
});

export const OneAdditionalImage = meta.story({
  args: {
    keyset: { ...katLich, thumbnail: katLichThumbnail, supplemental_images: [wsMizuThumbnail] },
  },
});

export const AdditionalImageUnavailable = meta.story({
  args: {
    keyset: {
      ...katLich,
      thumbnail: katLichThumbnail,
      supplemental_images: ["/missing-image.png"],
    },
  },
});

export const WithSpecifications = meta.story({
  args: {
    keyset: {
      ...katLich,
      thumbnail: katLichThumbnail,
      manufacturer: "Keyreative",
      material: "PBT",
      sculpt: "1-2",
    },
  },
});

export const CherryProfile = meta.story({
  args: { keyset: { ...wsMizu, thumbnail: wsMizuThumbnail } },
});

export const ShippingEstimates = meta.story({
  args: {
    keyset: {
      ...katLich,
      thumbnail: katLichThumbnail,
      shipped: false,
      notes: null,
      eta: "2027-07-01",
      eta_precision: "quarter",
      original_eta: "2027-03-01",
      original_eta_precision: "month",
    },
  },
});

export const ShippingEstimatesOnPhone = ShippingEstimates.extend({
  globals: { viewport: { value: "mobile2", isRotated: false } },
});

export const SpecificationsAndShipping = meta.story({
  args: {
    keyset: {
      ...katLich,
      thumbnail: katLichThumbnail,
      manufacturer: "Keyreative",
      material: "PBT",
      eta: "2021-01-01",
      eta_precision: "month",
      original_eta: "2020-10-01",
      original_eta_precision: "month",
      ship_date: "2021-04-01",
      ship_date_precision: "month",
    },
  },
});

export const SpecificationsAndShippingOnPhone = SpecificationsAndShipping.extend({
  globals: { viewport: { value: "mobile2", isRotated: false } },
});

export const WithListings = meta.story({
  args: {
    keyset: {
      ...katLich,
      profile: "SWG",
      colorway: "Space Cadet",
      thumbnail: "",
      ic_date: "2026-06-26",
      gb_launch: "2026-10-15",
      gb_end: "2026-11-12",
      status: "closed",
      shipped: false,
      notes: "ETA Q3 2027",
      kit_prices: [
        { id: 6, listing_id: null, name: "International Kit", amount: 72, currency: "USD" },
      ],
      listings: [
        {
          listing_id: 1,
          vendor_name: "Divinikey",
          regions: ["America"],
          url: "https://divinikey.com/products/swg-space-cadet-keycaps",
          gb_end: "2026-11-15",
          eta: null,
          eta_precision: null,
          ship_date: null,
          ship_date_precision: null,
          kit_prices: [
            { id: 1, name: "Classic Base", amount: 65, currency: "USD" },
            { id: 2, name: "Blue Base", amount: 65, currency: "USD" },
            { id: 3, name: "Novelties", amount: 16, currency: "USD" },
            { id: 4, name: "Classic Numpad", amount: 12, currency: "USD" },
            { id: 5, name: "Blue Numpad", amount: 12, currency: "USD" },
          ],
        },
        {
          listing_id: 2,
          vendor_name: "Oblotzky Industries",
          regions: ["Europe"],
          url: "https://oblotzky.industries/products/swg-cadet",
          gb_end: "2026-11-12",
          eta: null,
          eta_precision: null,
          ship_date: null,
          ship_date_precision: null,
          kit_prices: [],
        },
        {
          listing_id: 3,
          vendor_name: "Alpha Caps",
          regions: ["Asia"],
          url: null,
          gb_end: null,
          eta: null,
          eta_precision: null,
          ship_date: null,
          ship_date_precision: null,
          kit_prices: [],
        },
      ],
    },
  },
});

export const SalesImage = meta.story({
  args: {
    keyset: {
      ...katLich,
      thumbnail: katLichThumbnail,
      listings: [
        {
          listing_id: 1,
          vendor_name: "Protozoa",
          regions: ["Europe"],
          url: null,
          gb_end: null,
          eta: null,
          eta_precision: null,
          ship_date: null,
          ship_date_precision: null,
          kit_prices: [],
        },
      ],
    },
  },
});

export const ThirdPartySalesImage = SalesImage.extend({
  args: {
    keyset: {
      ...katLich,
      thumbnail: katLichThumbnail,
      sales_images: katLich.sales_images.map((image) => ({ ...image, third_party: true })),
    },
  },
});

export const SeveralSalesImages = SalesImage.extend({
  args: {
    keyset: {
      ...katLich,
      thumbnail: katLichThumbnail,
      sales_images: [...katLich.sales_images, { id: 2, url: katLichThumbnail, third_party: true }],
    },
  },
});

export const SalesImageOnPhone = SalesImage.extend({
  globals: { viewport: { value: "mobile2", isRotated: false } },
});

export const SalesImageUnavailable = meta.story({
  args: {
    keyset: {
      ...katLich,
      thumbnail: katLichThumbnail,
      sales_images: [{ id: 1, url: "/missing-sales-image.png", third_party: false }],
    },
  },
});

export const Phone = meta.story({
  globals: { viewport: { value: "mobile2", isRotated: false } },
});

export const ShippingDate = meta.story({
  args: {
    keyset: {
      ...katLich,
      thumbnail: katLichThumbnail,
      ship_date: "2021-04-01",
      ship_date_precision: "day",
    },
  },
});

export const ShippingMonthOnPhone = meta.story({
  args: {
    keyset: {
      ...katLich,
      thumbnail: katLichThumbnail,
      ship_date: "2021-03-01",
      ship_date_precision: "month",
    },
  },
  globals: { viewport: { value: "mobile2", isRotated: false } },
});

export const Unshipped = meta.story({
  args: { keyset: { ...katLich, thumbnail: katLichThumbnail, shipped: false } },
});

function liveKeyset(daysLeft: number) {
  const current = today("UTC");
  return {
    ...katLich,
    thumbnail: katLichThumbnail,
    status: "ongoing",
    shipped: null,
    gb_launch: current.subtract({ days: 14 }).toString(),
    gb_launch_precision: "day",
    gb_end: current.add({ days: daysLeft - 1 }).toString(),
  } as const;
}

export const Live = meta.story({
  args: { keyset: liveKeyset(21) },
});

export const LiveFinalWeek = meta.story({
  args: { keyset: liveKeyset(3) },
});

export const UnshippedOnPhone = Unshipped.extend({
  globals: { viewport: { value: "mobile2", isRotated: false } },
});

export const ShippingUnknown = meta.story({
  args: { keyset: { ...katLich, thumbnail: katLichThumbnail, shipped: null } },
});

export const Revision = meta.story({
  args: {
    keyset: {
      ...katLich,
      profile: "SA",
      colorway: "Pulse",
      revision: "MK II",
      thumbnail: katLichThumbnail,
    },
  },
});

export const RevisionOnPhone = Revision.extend({
  globals: { viewport: { value: "mobile2", isRotated: false } },
});

export const Material = meta.story({
  args: {
    keyset: {
      ...katLich,
      profile: "MT3",
      colorway: "Susuwatari",
      material: "PBT",
      non_default_material: "PBT",
      thumbnail: katLichThumbnail,
    },
  },
});

export const SignedOut = meta.story({
  args: {
    actions: (
      <PublicDetailActions
        shareUrl={shareUrl}
        seedColor="#dfcde7"
        accentColor="#eec06e"
        preservePrimaryChroma
      />
    ),
  },
  beforeEach() {
    const cleanup = mockShareSupport(undefined, undefined);
    return () => cleanup.dispose();
  },
  play: async ({ canvas, userEvent }) => {
    const copyLink = canvas.getByRole("button", { name: "Copy link to clipboard" });
    const seed = canvas.getByRole("button", { name: "Seed colour" });
    await expect(copyLink).toBeVisible();
    await expect(seed).toBeVisible();
    await expect(canvas.queryByRole("button", { name: "Favourite" })).not.toBeInTheDocument();
    await userEvent.tab();
    await expect(canvas.getByRole("link", { name: "Open page" })).toHaveFocus();
    await userEvent.tab();
    await expect(canvas.getByRole("button", { name: "Open KAT Lich sales" })).toHaveFocus();
    await userEvent.tab();
    await expect(copyLink).toHaveFocus();
    await userEvent.keyboard("{End}");
    await expect(seed).toHaveFocus();
  },
});

export const SignedOutOnPhone = SignedOut.extend({
  globals: { viewport: { value: "mobile2", isRotated: false } },
});

const applySeedColour = fn();

export const ApplySeedColour = SignedOut.extend({
  decorators: [
    (Story) => (
      <SeedColorContext value={{ seedColor: null, setSeedColor: applySeedColour }}>
        <Story />
      </SeedColorContext>
    ),
  ],
  play: async ({ canvas, userEvent }) => {
    const seed = canvas.getByRole("button", { name: "Seed colour" });
    await userEvent.click(seed);
    await waitFor(() =>
      expect(applySeedColour).toHaveBeenCalledWith("#dfcde7", {
        accentColor: "#eec06e",
        preservePrimaryChroma: true,
      }),
    );
    await expect(seed).toHaveFocus();
    await expect(canvas.getByRole("heading", { name: "KAT Lich", level: 1 })).toBeVisible();
  },
});

export const ApplySeedColourOnPhone = ApplySeedColour.extend({
  globals: { viewport: { value: "mobile2", isRotated: false } },
});

const shareKeyset = fn(async (_data: ShareData) => {});

export const NativeSharing = SignedOut.extend({
  beforeEach() {
    const cleanup = mockShareSupport(shareKeyset, () => true);
    return () => cleanup.dispose();
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Share this link" }));
    await expect(shareKeyset).toHaveBeenCalledWith({ url: shareUrl });
    await expect(canvas.getByRole("button", { name: "Seed colour" })).toBeVisible();
  },
});

interface InteractiveSavedSetsProps {
  collectionCount?: number;
  canEdit?: boolean;
}

const deleteKeyset = fn();

function InteractiveSavedSets({ canEdit, collectionCount }: InteractiveSavedSetsProps) {
  const [selected, setSelected] = useState<Array<UserKeysetCategory>>(["hidden"]);
  return (
    <SavedSetButtons
      keysetId={katLich.id}
      shareUrl={shareUrl}
      selected={selected}
      seedColor={katLich.seed_color}
      canEdit={canEdit}
      onDelete={canEdit ? deleteKeyset : undefined}
      renderCollectionsButton={({ vertical }) => (
        <CollectionsButton count={collectionCount} vertical={vertical} onClick={fn()} />
      )}
      onToggle={({ category, selected: wasSelected }) =>
        setSelected((previous) =>
          wasSelected ? previous.filter((item) => item !== category) : [...previous, category],
        )
      }
    />
  );
}

export const SavedSets = meta.story({
  args: { actions: <InteractiveSavedSets /> },
  play: async ({ canvas, userEvent }) => {
    const favourite = canvas.getByRole("button", { name: "Favourite" });
    const hidden = canvas.getByRole("button", { name: "Hidden" });
    await expect(hidden).toHaveAttribute("aria-pressed", "true");
    await userEvent.click(favourite);
    await expect(favourite).toHaveAttribute("aria-pressed", "true");
    await expect(hidden).toHaveAttribute("aria-pressed", "true");
    await userEvent.click(favourite);
    await expect(favourite).toHaveAttribute("aria-pressed", "false");
    const toolbar = canvas.getByRole("toolbar", { name: "Keyset actions" });
    await expect(toolbar).toHaveAttribute("aria-orientation", "vertical");
    await userEvent.keyboard("{ArrowDown}");
    await expect(hidden).toHaveFocus();
  },
});

export const SavedSetsOnPhone = meta.story({
  args: { actions: <InteractiveSavedSets /> },
  globals: { viewport: { value: "mobile2", isRotated: false } },
  play: async ({ canvas, userEvent }) => {
    const favourite = canvas.getByRole("button", { name: "Favourite" });
    await userEvent.click(favourite);
    await expect(favourite).toHaveAttribute("aria-pressed", "true");
    await userEvent.keyboard("{ArrowRight}");
    await expect(canvas.getByRole("button", { name: "Hidden" })).toHaveFocus();
  },
});

export const InCollections = meta.story({
  args: { actions: <InteractiveSavedSets collectionCount={2} /> },
  play: async ({ canvas }) => {
    const button = canvas.getByRole("button", { name: copy.collections });
    await expect(button).toHaveAccessibleDescription("In 2 collections");
  },
});

export const InCollectionsOnPhone = InCollections.extend({
  globals: { viewport: { value: "mobile2", isRotated: false } },
});

export const EditorActions = meta.story({
  args: { actions: <InteractiveSavedSets canEdit /> },
  play: async ({ canvas, userEvent }) => {
    const edit = canvas.getByRole("link", { name: "Edit keyset" });
    await expect(edit).toBeVisible();
    await expect(edit).toHaveAttribute("href", `/manage/keysets/edit/${katLich.id}`);
    await userEvent.click(canvas.getByRole("button", { name: "Favourite" }));
    await userEvent.keyboard("{End}");
    await expect(edit).toHaveFocus();
    await userEvent.click(canvas.getByRole("button", { name: "Delete keyset" }));
    await expect(deleteKeyset).toHaveBeenCalledOnce();
  },
});

export const EditorActionsOnPhone = EditorActions.extend({
  globals: { viewport: { value: "mobile2", isRotated: false } },
  play: async ({ canvas, userEvent }) => {
    const more = canvas.getByRole("button", { name: "More actions" });
    await userEvent.click(more);
    await userEvent.click(canvas.getByRole("menuitem", { name: "Delete keyset" }));
    await expect(deleteKeyset).toHaveBeenCalledOnce();
    await expect(more).toHaveFocus();
    await userEvent.click(more);
    await waitFor(() =>
      expect(canvas.getByRole("menuitem", { name: "Delete keyset" })).toBeVisible(),
    );
  },
});

export const DeletingKeyset = meta.story({
  args: {
    actions: (
      <SavedSetsStatus
        keysetId={katLich.id}
        shareUrl={shareUrl}
        seedColor={katLich.seed_color}
        canEdit
        onDelete={fn()}
        deleting
      />
    ),
  },
});

export const EditorActionsLoading = meta.story({
  args: {
    actions: (
      <SavedSetsStatus
        keysetId={katLich.id}
        shareUrl={shareUrl}
        seedColor={katLich.seed_color}
        canEdit
        onDelete={fn()}
      >
        <LoadingIndicator label={copy.savedSets.loading} />
      </SavedSetsStatus>
    ),
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("link", { name: "Edit keyset" })).toBeVisible();
    await expect(canvas.getByRole("progressbar")).toHaveAccessibleName(copy.savedSets.loading);
  },
});

export const SavedSetsWithoutSeedColour = meta.story({
  args: {
    keyset: { ...katLich, thumbnail: katLichThumbnail, seed_color: null, keyset_colors: [] },
    actions: (
      <SavedSetButtons
        keysetId={katLich.id}
        shareUrl={shareUrl}
        selected={[]}
        seedColor={null}
        onToggle={fn()}
        renderCollectionsButton={({ vertical }) => (
          <CollectionsButton vertical={vertical} onClick={fn()} />
        )}
      />
    ),
  },
});

export const SavedSetsLoadingOnPhone = meta.story({
  args: {
    actions: (
      <SavedSetsStatus keysetId={katLich.id} shareUrl={shareUrl} seedColor={katLich.seed_color}>
        <LoadingIndicator label={copy.savedSets.loading} />
      </SavedSetsStatus>
    ),
  },
  globals: { viewport: { value: "mobile2", isRotated: false } },
});

const retrySavedSets = fn();

export const SavedSetsErrorOnPhone = meta.story({
  args: {
    actions: (
      <SavedSetsError
        keysetId={katLich.id}
        shareUrl={shareUrl}
        seedColor={katLich.seed_color}
        reset={retrySavedSets}
      />
    ),
  },
  globals: { viewport: { value: "mobile2", isRotated: false } },
  play: async ({ canvas, userEvent }) => {
    await waitFor(() =>
      expect(canvas.getByText(copy.savedSets.loadError, { exact: true })).toBeVisible(),
    );
    await expect(canvas.queryByRole("alert")).not.toBeInTheDocument();
    await userEvent.click(canvas.getByRole("button", { name: "Retry" }));
    await expect(retrySavedSets).toHaveBeenCalledOnce();
  },
});

export const ImpreciseLaunchPeriod = meta.story({
  args: {
    keyset: {
      ...katLich,
      thumbnail: katLichThumbnail,
      gb_launch: "2026-07-01",
      gb_launch_precision: "quarter",
      gb_end: null,
    },
  },
});

export const InterestCheckDate = meta.story({
  args: {
    keyset: { ...katLich, thumbnail: katLichThumbnail, gb_launch: null, gb_end: null },
  },
});

export const LongNames = meta.story({
  args: {
    keyset: {
      ...katLich,
      thumbnail: katLichThumbnail,
      colorway: "Lich with international, novelty, and alternative modifier kits",
      designers: ["Example designer", "A designer with a longer name"],
    },
  },
});

export const WithoutSeedColour = meta.story({
  args: { keyset: { ...wsMizu, thumbnail: wsMizuThumbnail, seed_color: null } },
});

export const WithoutThumbnail = meta.story({
  args: { keyset: { ...katLich, thumbnail: "" } },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("img", { name: "KAT Lich: image unavailable" })).toBeVisible();
  },
});

export const ImageUnavailable = meta.story({
  args: { keyset: { ...katLich, thumbnail: "data:image/png;base64,invalid" } },
  play: async ({ canvas }) => {
    await expect(
      canvas.findByRole("img", { name: "KAT Lich: image unavailable" }),
    ).resolves.toBeVisible();
  },
});
