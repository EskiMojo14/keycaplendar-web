import { createServerFn } from "@tanstack/react-start";
import * as v from "valibot";

import { requireCurrentUser } from "#/shared/lib/auth/current-user";
import { createAdminClient } from "#/shared/lib/supabase";

import {
  keysetSaveFields,
  listingReference,
  salesImageFileSchema,
  supplementalImageSchema,
  thumbnailSchema,
} from "./-constants";
import * as copy from "./-copy";
import { exceedsTotalUploadLimit } from "./-image-limits";
import {
  type KeysetImageKind,
  keysetImageBucket,
  keysetImageCacheControl,
  keysetImageFolders,
  keysetImagePath,
  parseStoredImageUrl,
} from "./-image-paths";
import {
  fingerprintCreateRequest,
  fingerprintImage,
  encodeSalesImage,
  encodeThumbnail,
  normaliseSquareThumbnail,
  normaliseThumbnail,
  readKeysetImage,
  ThumbnailTooSmallError,
} from "./-images.server";

/**
 * How long, in milliseconds, a save can spend on its images before it gives up. Netlify stops a
 * function after 60 seconds, which would leave stored images behind and give no reason. Work on an
 * image can't be stopped once it has downloaded, so this leaves time to finish one and clean up.
 */
const imageTimeLimit = 30_000;

const requestSchema = v.pipe(
  v.object({
    id: v.optional(v.pipe(v.string(), v.nonEmpty())),
    expectedVersion: v.optional(v.pipe(v.string(), v.nonEmpty())),
    createRequestId: v.optional(v.pipe(v.string(), v.uuid())),
    fields: keysetSaveFields,
    thumbnail: thumbnailSchema,
    supplementalImages: v.array(supplementalImageSchema),
    salesImages: v.array(salesImageFileSchema),
  }),
  v.check((images) => !exceedsTotalUploadLimit(images), copy.imageSaveError),
  v.check(
    ({ fields, salesImages }) => fields.sales_images.length === salesImages.length,
    copy.saveError,
  ),
);

export const saveKeysetFn = createServerFn({ method: "POST" })
  .middleware([requireCurrentUser])
  .validator((body: FormData) => {
    const json = body.get("fields");
    if (typeof json !== "string") throw new Error(copy.saveError);
    const fields: unknown = JSON.parse(json);
    return v.parse(requestSchema, {
      id: body.get("id") ?? undefined,
      expectedVersion: body.get("expected_version") ?? undefined,
      createRequestId: body.get("create_request_id") ?? undefined,
      fields,
      thumbnail: body.get("thumbnail"),
      supplementalImages: body.getAll("supplemental_images"),
      salesImages: body.getAll("sales_images"),
    });
  })
  .handler(async ({ data, context }) => {
    const { supabase } = context;
    const { data: roles, error: roleError } = await supabase.rpc("current_roles");
    if (roleError) throw roleError;
    if (!roles.some((role) => role === "editor" || role === "admin")) {
      throw new Response(copy.saveError, { status: 403 });
    }
    if ((data.id === undefined) !== (data.createRequestId !== undefined)) {
      throw new Error(copy.saveError);
    }

    let fingerprint: string | undefined;
    if (data.createRequestId) {
      try {
        const thumbnailFingerprint = await fingerprintImage(data.thumbnail);
        const supplementalFingerprints = [];
        for (const image of data.supplementalImages) {
          supplementalFingerprints.push(await fingerprintImage(image));
        }
        const salesFingerprints = [];
        for (const image of data.salesImages) {
          salesFingerprints.push(await fingerprintImage(image));
        }
        fingerprint = fingerprintCreateRequest({
          fields: data.fields,
          thumbnail: thumbnailFingerprint,
          supplementalImages: supplementalFingerprints,
          salesImages: salesFingerprints,
        });
      } catch (error) {
        console.error("Could not fingerprint keyset images.", error);
        throw new Error(copy.imageSaveError, { cause: error });
      }
      const { data: previous, error } = await supabase
        .rpc("keyset_create_result", {
          p_request_id: data.createRequestId,
          p_fingerprint: fingerprint,
        })
        .maybeSingle();
      if (error) {
        console.error("Could not check the previous keyset create request.", error);
        throw new Error(
          error.code === "P0001" &&
            error.message === "The original create request may already have saved"
            ? copy.saveConflicts.createRetry
            : copy.saveError,
        );
      }
      if (previous) return previous.keyset_id;
    }

    let existingImages: Record<KeysetImageKind, ReadonlySet<string>> | null = null;
    // The thumbnail and its square crop come from the same image, unless the keyset keeps both.
    let squareThumbnailSource = data.thumbnail;
    if (data.id) {
      const { data: existing, error } = await supabase
        .from("keysets")
        .select("thumbnail, square_thumbnail, supplemental_images, sales_images(url)")
        .eq("id", data.id)
        .maybeSingle();
      if (error) throw error;
      if (!existing) throw new Error(copy.saveConflicts.missing);
      existingImages = {
        thumbnail: new Set([existing.thumbnail]),
        squareThumbnail: new Set([existing.square_thumbnail]),
        supplementalImage: new Set(existing.supplemental_images),
        salesGraph: new Set(existing.sales_images.map((image) => image.url)),
      };
      if (data.thumbnail === existing.thumbnail) squareThumbnailSource = existing.square_thumbnail;
    }

    const listings = data.fields.listings.map((listing) => ({
      ...listing,
      ref: listingReference(listing),
    }));
    const bucket = createAdminClient().storage.from(keysetImageBucket);
    const publicRoot = bucket.getPublicUrl("").data.publicUrl;
    const uploadedPaths: Array<string> = [];
    const importedUrls = new Map<string, string>();
    const seedColor = data.fields.seed_color;

    const imageDeadline = AbortSignal.timeout(imageTimeLimit);
    const images = new Map<File | string, ReturnType<typeof readKeysetImage>>();

    /** Reads an image once, however many kinds are stored from it. */
    function readImage(source: File | string) {
      let image = images.get(source);
      if (!image) {
        image = downloadStoredImage(source).then((input) =>
          readKeysetImage(input, AbortSignal.any([imageDeadline, AbortSignal.timeout(15_000)])),
        );
        images.set(source, image);
      }
      return image;
    }

    async function downloadStoredImage(source: File | string) {
      const stored =
        typeof source === "string" ? parseStoredImageUrl(source, publicRoot) : undefined;
      if (!stored) return source;
      const { data: image, error } = await bucket.download(stored.path);
      if (error) throw error;
      return new File([image], stored.path);
    }

    async function storeImage(source: File | string, kind: KeysetImageKind) {
      const cacheKey = typeof source === "string" ? `${kind}:${source}` : null;
      const unchanged = typeof source === "string" && !!existingImages?.[kind].has(source);
      if (typeof source === "string") {
        const imported = cacheKey === null ? undefined : importedUrls.get(cacheKey);
        if (imported) return imported;
        const stored = parseStoredImageUrl(source, publicRoot);
        if (stored) {
          // Reuse a stored image already in this kind's folder, or one the keyset
          // already uses as this kind from before the folders existed; copy any other.
          const reusable =
            stored.folder === keysetImageFolders[kind]
              ? (kind !== "thumbnail" && kind !== "squareThumbnail") || unchanged
              : stored.folder === undefined && unchanged;
          if (reusable) {
            const { error } = await bucket.info(stored.path);
            if (error) throw error;
            if (cacheKey !== null) importedUrls.set(cacheKey, source);
            return source;
          }
        }
      }

      imageDeadline.throwIfAborted();
      const image = await readImage(source);
      let stored = image;
      if (kind === "thumbnail") {
        stored = await encodeThumbnail(
          unchanged ? image.bytes : await normaliseThumbnail(image.bytes),
        );
      } else if (kind === "squareThumbnail") {
        stored = await encodeThumbnail(await normaliseSquareThumbnail(image.bytes));
      } else if (kind === "salesGraph") {
        stored = await encodeSalesImage(image);
      }
      const path = keysetImagePath({
        kind,
        id: crypto.randomUUID(),
        extension: stored.extension,
      });
      uploadedPaths.push(path);
      const { error } = await bucket.upload(path, stored.bytes, {
        contentType: stored.type,
        cacheControl: keysetImageCacheControl,
      });
      if (error) throw error;

      const url = bucket.getPublicUrl(path).data.publicUrl;
      if (cacheKey !== null) importedUrls.set(cacheKey, url);
      return url;
    }

    async function removeUploads() {
      if (!uploadedPaths.length) return;
      const { error } = await bucket.remove(uploadedPaths);
      if (error) console.error("Could not remove images from a failed keyset save.", error);
    }

    let thumbnail: string;
    let squareThumbnail: string;
    const supplementalImages: Array<string> = [];
    const salesImageUrls: Array<string> = [];
    try {
      thumbnail = await storeImage(data.thumbnail, "thumbnail");
      if (typeof squareThumbnailSource === "string" && squareThumbnailSource !== data.thumbnail) {
        // The form doesn't show the square, so one that has gone mustn't block the save.
        const stored = parseStoredImageUrl(squareThumbnailSource, publicRoot);
        if (stored) {
          // Any other storage failure throws, rather than replacing a square that still exists.
          const { data: exists, error } = await bucket.exists(stored.path);
          if (!exists) {
            console.warn("The square thumbnail is missing, so cropping the thumbnail.", error);
            squareThumbnailSource = data.thumbnail;
          }
        } else {
          try {
            await readImage(squareThumbnailSource);
          } catch (error) {
            console.warn("Could not read the square thumbnail, so cropping the thumbnail.", error);
            squareThumbnailSource = data.thumbnail;
          }
        }
      }
      squareThumbnail = await storeImage(squareThumbnailSource, "squareThumbnail");
      for (const image of data.supplementalImages) {
        supplementalImages.push(await storeImage(image, "supplementalImage"));
      }
      for (const image of data.salesImages) {
        salesImageUrls.push(await storeImage(image, "salesGraph"));
      }
    } catch (error) {
      console.error("Could not store keyset images.", error);
      await removeUploads();
      if (error instanceof ThumbnailTooSmallError) {
        throw new Error(copy.thumbnailSizeError, { cause: error });
      }
      if (imageDeadline.aborted) throw new Error(copy.imageTimeoutError, { cause: error });
      throw new Error(copy.imageSaveError, { cause: error });
    }

    const form = {
      ...data.fields,
      listings,
      thumbnail,
      square_thumbnail: squareThumbnail,
      seed_color: seedColor,
      supplemental_images: supplementalImages,
      sales_images: data.fields.sales_images.map((image, index) => ({
        ...image,
        url: salesImageUrls[index]!,
      })),
    };
    const save = () =>
      data.createRequestId && fingerprint
        ? supabase
            .rpc("create_keyset_form_idempotent", {
              p_form: form,
              p_request_id: data.createRequestId,
              p_fingerprint: fingerprint,
            })
            .single()
        : supabase.rpc("save_keyset_form_checked", {
            p_id: data.id,
            p_expected_version: data.expectedVersion,
            p_form: form,
          });
    let result = await save();
    for (
      let retries = 0;
      retries < 2 && ["40P01", "40001"].includes(result.error?.code ?? "");
      retries++
    ) {
      result = await save();
    }
    const { error, status } = result;
    if (error) {
      console.error("Could not save keyset.", error);
      // Only remove uploads when the RPC rejected the write, not when its outcome is unknown.
      if (
        (status >= 400 && status < 500 && error.code) ||
        ["P0002", "40001", "40P01"].includes(error.code)
      ) {
        await removeUploads();
      }
      throw new Error(
        error.code === "P0001" && error.message === "Keyset has changed since it was loaded"
          ? copy.saveConflicts.stale
          : error.code === "P0001" &&
              error.message === "The original create request may already have saved"
            ? copy.saveConflicts.createRetry
            : error.code === "P0002"
              ? copy.saveConflicts.missing
              : error.code === "23503" && error.message.includes("listing_regions_region_name_fkey")
                ? copy.missingRegionSaveError
                : copy.saveError,
      );
    }
    if (typeof result.data === "string") return result.data;
    if (!result.data.created) await removeUploads();
    return result.data.keyset_id;
  });
