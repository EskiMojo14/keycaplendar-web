import { createFileRoute, stripSearchParams } from "@tanstack/react-router";
import { useState } from "react";
import * as v from "valibot";

import { KeysetForm } from "#/routes/_signed-in/manage/keysets/-components/form";
import { preloadKeysetForm } from "#/routes/_signed-in/manage/keysets/-components/form/queries";
import { ReviewIssuesAction } from "#/routes/_signed-in/manage/keysets/-components/review-issues-action";
import { ReviewIssuesSheet } from "#/routes/_signed-in/manage/keysets/-components/review-issues-sheet";
import * as copy from "#/routes/_signed-in/manage/keysets/-copy";
import { keysetEditorOptions } from "#/routes/_signed-in/manage/keysets/-query";
import type { KeysetEditorData } from "#/routes/_signed-in/manage/keysets/-query";
import { useSaveKeyset } from "#/routes/_signed-in/manage/keysets/-use-save-keyset";
import { getReviewSubjects } from "#/routes/_signed-in/manage/review/-query";
import { pageMetadata } from "#/shared/lib/metadata";

import issueListStyles from "#/routes/_signed-in/manage/review/-components/review-issue-list/index.css?url";
import sheetStyles from "./-components/review-issues-sheet/index.css?url";

const searchSchema = v.object({
  /** Opens the review issues sheet, as the review queue's Edit keyset link does. */
  issues: v.optional(v.boolean()),
});

function noop() {}

export const Route = createFileRoute("/_signed-in/manage/keysets/edit/$id")({
  validateSearch: searchSchema,
  search: { middlewares: [stripSearchParams({ issues: undefined })] },
  staticData: { appBar: { title: copy.edit.title, actions: <ReviewIssuesAction /> } },
  loader: async ({ context: { queryClient, supabase }, params: { id } }) => {
    // The review issues are supplementary, so the editor doesn't wait for them.
    void queryClient.query({ ...getReviewSubjects(supabase), staleTime: "static" }).catch(noop);
    preloadKeysetForm({ queryClient, supabase });
    const keyset = await queryClient.query({ ...keysetEditorOptions(supabase, id), staleTime: 0 });
    return keyset;
  },
  head: ({ params: { id } }) => {
    const metadata = pageMetadata({
      ...copy.edit,
      canonicalPath: `/manage/keysets/edit/${encodeURIComponent(id)}`,
      noIndex: true,
    });
    return {
      ...metadata,
      links: [
        ...metadata.links,
        { rel: "stylesheet", href: issueListStyles },
        { rel: "stylesheet", href: sheetStyles },
      ],
    };
  },
  component: EditKeyset,
});

// oxlint-disable-next-line react/only-export-components
function EditKeyset() {
  const keyset = Route.useLoaderData();
  return <KeysetEditor key={keyset.id} keyset={keyset} />;
}

interface KeysetEditorProps {
  keyset: KeysetEditorData;
}

// oxlint-disable-next-line react/only-export-components
function KeysetEditor({ keyset }: KeysetEditorProps) {
  // Keeps the keyset as it was opened, so a refetch can't change the version that a save expects.
  const [initialKeyset] = useState(keyset);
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
    sales_images,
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
  const { submit, conflict, thumbnailError, clearThumbnailError } = useSaveKeyset(
    id,
    editor_version,
  );
  return (
    <div className="keyset-editor">
      <KeysetForm
        keysetId={id}
        conflict={conflict}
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
          sales_images: sales_images.map(({ url, ...image }) => ({ ...image, image: url })),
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
      <ReviewIssuesSheet />
    </div>
  );
}
