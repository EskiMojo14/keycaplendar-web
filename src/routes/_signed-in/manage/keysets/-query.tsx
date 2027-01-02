import { queryOptions } from "@tanstack/react-query";
import { notFound } from "@tanstack/react-router";
import * as v from "valibot";

import { batchQuery } from "#/shared/lib/supabase";
import type { AppSupabaseClient } from "#types/supabase";

import { seedColourSchema } from "./-constants";
import { thumbnailInvalidError, thumbnailSizeError } from "./-copy";

export class ThumbnailCandidateSizeError extends Error {
  constructor() {
    super(thumbnailSizeError);
  }
}

export class ThumbnailCandidateImageError extends Error {
  constructor() {
    super(thumbnailInvalidError);
  }
}

const imageIds = new WeakMap<File, string>();

function imageKey(image: File | string) {
  if (typeof image === "string") return image;
  let id = imageIds.get(image);
  if (!id) {
    id = crypto.randomUUID();
    imageIds.set(image, id);
  }
  return id;
}

export function thumbnailCandidatesOptions(image: File | string, id: string | undefined) {
  return queryOptions({
    queryKey: ["thumbnail-candidates", id, imageKey(image)],
    staleTime: Infinity,
    retry: false,
    queryFn: async ({ signal }) => {
      const body = new FormData();
      body.set("thumbnail", image);
      if (id) body.set("id", id);
      const response = await fetch("/manage/keysets/thumbnail-candidates", {
        method: "POST",
        body,
        signal,
      });
      if (response.status === 422) {
        const result = v.parse(
          v.object({ code: v.picklist(["too-small", "invalid"]) }),
          await response.json(),
        );
        if (result.code === "too-small") {
          throw new ThumbnailCandidateSizeError();
        }
        throw new ThumbnailCandidateImageError();
      }
      if (!response.ok) throw new Error(`Thumbnail colour request failed (${response.status}).`);
      return v.parse(v.pipe(v.array(seedColourSchema), v.maxLength(4)), await response.json());
    },
  });
}

export const getAllProfileOptions = (supabase: AppSupabaseClient) =>
  queryOptions({
    queryKey: ["profiles", "__all__", "options"],
    queryFn: async ({ signal }) => {
      return batchQuery(
        supabase
          .from("profiles")
          .select("name, default_manufacturer, default_material, default_sculpt")
          .order("name"),
        signal,
      );
    },
  });

export function keysetEditorOptions(supabase: AppSupabaseClient, id: string) {
  return queryOptions({
    queryKey: ["keyset-editor", id],
    retry: 1,
    queryFn: async ({ signal }) => {
      const { data, error } = await supabase
        .from("keysets")
        .select(
          `id,
          editor_version,
          profile,
          colorway,
          revision,
          manufacturer,
          material,
          sculpt,
          ic_date,
          details,
          thumbnail,
          seed_color,
          supplemental_images,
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
          ...designers(designers:username),
          keyset_colors(system_name, color_code, is_primary, is_accent),
          listings!listings_keyset_id_fkey(
            listing_id,
            vendor_name,
            ...listing_regions(regions:region_name),
            url,
            gb_end,
            eta,
            eta_precision,
            ship_date,
            ship_date_precision
          ),
          kit_prices!kit_prices_keyset_id_fkey(id, name, amount, currency, listing_id),
          sales_images(id, url, third_party)`,
        )
        .eq("id", id)
        .order("region_name", { referencedTable: "listings.listing_regions" })
        .order("position", { referencedTable: "sales_images" })
        .abortSignal(signal)
        .maybeSingle();
      if (error) {
        if (!signal.aborted) console.error("Could not load keyset for editing.", error);
        throw error;
      }
      if (!data) throw notFound();
      return data;
    },
  });
}

export type KeysetEditorData = Awaited<
  ReturnType<NonNullable<ReturnType<typeof keysetEditorOptions>["queryFn"]>>
>;
