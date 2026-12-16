import { createServerFn } from "@tanstack/react-start";
import * as v from "valibot";

import { requireCurrentUser } from "#/shared/lib/auth/current-user";
import { createAdminClient } from "#/shared/lib/supabase";

import { keysetSaveFields, listingReference, supplementalImageSchema } from "./-constants";
import * as copy from "./-copy";
import { extractThumbnailSeed, readKeysetImage } from "./-images.server";

const storedImagePath = /^[a-f0-9-]{36}\.(png|jpg|webp|gif|avif)$/;

const requestSchema = v.object({
  id: v.optional(v.pipe(v.string(), v.nonEmpty())),
  expectedVersion: v.optional(v.pipe(v.string(), v.nonEmpty())),
  fields: keysetSaveFields,
  thumbnail: supplementalImageSchema,
  supplementalImages: v.array(supplementalImageSchema),
  salesGraph: v.nullable(supplementalImageSchema),
});

export const saveKeysetFn = createServerFn({ method: "POST" })
  .middleware([requireCurrentUser])
  .validator((body: FormData) => {
    const json = body.get("fields");
    if (typeof json !== "string") throw new Error(copy.saveError);
    const fields: unknown = JSON.parse(json);
    return v.parse(requestSchema, {
      id: body.get("id") ?? undefined,
      expectedVersion: body.get("expected_version") ?? undefined,
      fields,
      thumbnail: body.get("thumbnail"),
      supplementalImages: body.getAll("supplemental_images"),
      salesGraph: body.get("sales_graph"),
    });
  })
  .handler(async ({ data, context }) => {
    const { supabase } = context;
    const { data: roles, error: roleError } = await supabase.rpc("current_roles");
    if (roleError) throw roleError;
    if (!roles.some((role) => role === "editor" || role === "admin")) {
      throw new Response(copy.saveError, { status: 403 });
    }

    let existingThumbnail: { thumbnail: string; seed_color: string | null } | null = null;
    if (data.id) {
      const { data: existing, error } = await supabase
        .from("keysets")
        .select("thumbnail, seed_color")
        .eq("id", data.id)
        .maybeSingle();
      if (error) throw error;
      existingThumbnail = existing;
    }

    const listings = data.fields.listings.map((listing) => ({
      ...listing,
      ref: listingReference(listing),
    }));
    const bucket = createAdminClient().storage.from("keyset-images");
    const publicRoot = bucket.getPublicUrl("").data.publicUrl;
    const uploadedPaths: Array<string> = [];
    const importedUrls = new Map<string, string>();
    let seedColor: string | null = null;

    async function storeImage(source: File | string, purpose?: "thumbnail") {
      if (typeof source === "string") {
        const imported = importedUrls.get(source);
        if (imported) return imported;
        const path = source.slice(publicRoot.length);
        if (source.startsWith(publicRoot) && storedImagePath.test(path)) {
          if (
            purpose === "thumbnail" &&
            existingThumbnail?.thumbnail === source &&
            existingThumbnail.seed_color !== null
          ) {
            const { error } = await bucket.info(path);
            if (error) throw error;
            seedColor = existingThumbnail.seed_color;
          } else if (purpose === "thumbnail") {
            const { data: image, error } = await bucket.download(path);
            if (error) throw error;
            const bytes = Buffer.from(await image.arrayBuffer());
            seedColor = await extractThumbnailSeed(bytes);
          } else {
            const { error } = await bucket.info(path);
            if (error) throw error;
          }
          importedUrls.set(source, source);
          return source;
        }
      }

      const { bytes, extension, type } = await readKeysetImage(source, AbortSignal.timeout(15_000));
      if (purpose === "thumbnail") seedColor = await extractThumbnailSeed(bytes);
      const path = `${crypto.randomUUID()}.${extension}`;
      const { error } = await bucket.upload(path, bytes, { contentType: type });
      if (error) throw error;

      uploadedPaths.push(path);
      const url = bucket.getPublicUrl(path).data.publicUrl;
      if (typeof source === "string") importedUrls.set(source, url);
      return url;
    }

    async function removeUploads() {
      if (!uploadedPaths.length) return;
      const { error } = await bucket.remove(uploadedPaths);
      if (error) console.error("Could not remove images from a failed keyset save.", error);
    }

    let thumbnail: string;
    let salesGraph: string | null;
    const supplementalImages: Array<string> = [];
    try {
      thumbnail = await storeImage(data.thumbnail, "thumbnail");
      for (const image of data.supplementalImages) {
        supplementalImages.push(await storeImage(image));
      }
      salesGraph = data.salesGraph === null ? null : await storeImage(data.salesGraph);
    } catch (error) {
      console.error("Could not store keyset images.", error);
      await removeUploads();
      throw new Error(copy.imageSaveError, { cause: error });
    }

    const {
      data: id,
      error,
      status,
    } = await supabase.rpc("save_keyset_form_checked", {
      p_id: data.id,
      p_expected_version: data.expectedVersion,
      p_form: {
        ...data.fields,
        listings,
        thumbnail,
        seed_color: seedColor,
        supplemental_images: supplementalImages,
        sales_graph: salesGraph,
        sales_graph_third_party: salesGraph === null ? null : data.fields.sales_graph_third_party,
      },
    });
    if (error) {
      console.error("Could not save keyset.", error);
      // Only remove uploads when the RPC rejected the write, not when its outcome is unknown.
      if (status >= 400 && status < 500 && error.code) await removeUploads();
      throw new Error(
        error.code === "P0001" && error.message === "Keyset has changed since it was loaded"
          ? copy.staleSaveError
          : copy.saveError,
      );
    }
    return id;
  });
