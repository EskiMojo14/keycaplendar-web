import { createFileRoute } from "@tanstack/react-router";
import * as v from "valibot";

import {
  extractThumbnailSeeds,
  KeysetImageValidationError,
  normaliseThumbnail,
  readKeysetImage,
  ThumbnailTooSmallError,
} from "#/routes/_signed-in/manage/keysets/-images.server";
import { signedInFromClaims } from "#/shared/lib/auth/auth-claims";
import { createAdminClient, createClient } from "#/shared/lib/supabase";

import { exceedsUploadLimit } from "./-image-limits";
import { keysetImageBucket, parseStoredImageUrl } from "./-image-paths";

export const Route = createFileRoute("/_signed-in/manage/keysets/thumbnail-candidates")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const supabase = createClient();
        const claims = await supabase.auth.getClaims();
        if (!signedInFromClaims(claims)) return new Response("Sign-in required", { status: 401 });
        const { data: roles, error: roleError } = await supabase.rpc("current_roles");
        if (roleError) throw roleError;
        if (!roles.some((role) => role === "editor" || role === "admin")) {
          return new Response("Editor access required", { status: 403 });
        }

        const body = await request.formData();
        const data = v.parse(
          v.object({
            id: v.optional(v.pipe(v.string(), v.nonEmpty())),
            thumbnail: v.union([v.pipe(v.string(), v.trim(), v.url()), v.file()]),
          }),
          { id: body.get("id") ?? undefined, thumbnail: body.get("thumbnail") },
        );
        if (exceedsUploadLimit(data.thumbnail, "thumbnail")) {
          return Response.json(
            { code: "invalid" },
            { status: 422, headers: { "Cache-Control": "private, no-store" } },
          );
        }
        let unchanged = false;
        if (data.id && typeof data.thumbnail === "string") {
          const { data: existing, error } = await supabase
            .from("keysets")
            .select("thumbnail")
            .eq("id", data.id)
            .maybeSingle();
          if (error) throw error;
          unchanged = existing?.thumbnail === data.thumbnail;
        }

        const bucket = createAdminClient().storage.from(keysetImageBucket);
        const publicRoot = bucket.getPublicUrl("").data.publicUrl;
        let source = data.thumbnail;
        const stored =
          typeof source === "string" ? parseStoredImageUrl(source, publicRoot) : undefined;
        if (stored) {
          const { data: image, error } = await bucket.download(stored.path);
          if (error) throw error;
          source = new File([image], stored.path);
        }
        let image;
        try {
          image = await readKeysetImage(source, AbortSignal.timeout(15_000));
        } catch (error) {
          if (!(error instanceof KeysetImageValidationError)) throw error;
          return Response.json(
            { code: "invalid" },
            { status: 422, headers: { "Cache-Control": "private, no-store" } },
          );
        }
        try {
          const bytes = unchanged ? image.bytes : await normaliseThumbnail(image.bytes);
          const candidates = await extractThumbnailSeeds(bytes);
          return Response.json(candidates, { headers: { "Cache-Control": "private, no-store" } });
        } catch (error) {
          if (error instanceof ThumbnailTooSmallError) {
            return Response.json(
              { code: "too-small" },
              { status: 422, headers: { "Cache-Control": "private, no-store" } },
            );
          }
          throw error;
        }
      },
    },
  },
});
