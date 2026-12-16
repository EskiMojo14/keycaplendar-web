import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";

import { KeysetForm } from "#/routes/_signed-in/manage/keysets/-components/form";
import * as copy from "#/routes/_signed-in/manage/keysets/-copy";
import { keysetEditorOptions } from "#/routes/_signed-in/manage/keysets/-query";
import { useSaveKeyset } from "#/routes/_signed-in/manage/keysets/-use-save-keyset";
import { pageMetadata } from "#/shared/lib/metadata";

export const Route = createFileRoute("/_signed-in/manage/keysets/edit/$id")({
  staticData: { appBar: { title: copy.edit.title } },
  loader: async ({ context: { queryClient, supabase }, params: { id } }) => {
    const keyset = await queryClient.query({ ...keysetEditorOptions(supabase, id), staleTime: 0 });
    return keyset;
  },
  head: ({ params: { id } }) =>
    pageMetadata({
      ...copy.edit,
      canonicalPath: `/manage/keysets/edit/${encodeURIComponent(id)}`,
      noIndex: true,
    }),
  component: EditKeyset,
});

// oxlint-disable-next-line react/only-export-components
function EditKeyset() {
  const loadedKeyset = Route.useLoaderData();
  const [initialKeyset, setInitialKeyset] = useState(() => loadedKeyset);
  if (initialKeyset.id !== loadedKeyset.id) setInitialKeyset(loadedKeyset);
  const {
    id,
    editor_version,
    profile,
    colorway,
    revision,
    manufacturer,
    material,
    sculpt,
    designers,
    ic_date,
    details,
    thumbnail,
    seed_color,
    supplemental_images,
    keyset_colors,
    listings,
    kit_prices,
    sales_graph,
    sales_graph_third_party,
    status_override,
    gb_launch,
    gb_launch_precision,
    gb_end,
    eta,
    eta_precision,
    original_eta,
    original_eta_precision,
    shipped,
    ship_date,
    ship_date_precision,
    notes,
  } = initialKeyset;
  const { submit, isStale, missingConflict, thumbnailError, clearThumbnailError } = useSaveKeyset(
    id,
    editor_version,
  );
  return (
    <KeysetForm
      key={id}
      keysetId={id}
      isStale={isStale}
      missingConflict={missingConflict}
      thumbnailError={thumbnailError}
      onThumbnailChange={clearThumbnailError}
      initialInput={{
        profile,
        colorway,
        revision,
        manufacturer,
        material,
        sculpt,
        designers,
        ic_date,
        details,
        thumbnail,
        seed_color,
        supplemental_images,
        keyset_colors,
        listings,
        kit_prices: kit_prices.map(({ listing_id, ...price }) => ({
          ...price,
          listing_ref: listing_id === null ? null : `saved:${listing_id}`,
        })),
        sales_graph,
        sales_graph_third_party,
        status_override,
        gb_launch,
        gb_launch_precision,
        gb_end,
        eta,
        eta_precision: eta_precision ?? "day",
        original_eta,
        original_eta_precision: original_eta_precision ?? "day",
        shipped,
        ship_date,
        ship_date_precision: ship_date_precision ?? "day",
        notes,
      }}
      onSubmit={submit}
    />
  );
}
