import { useMutation } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useRef, useState } from "react";

import { catalogueFilterOptionsKey } from "#/routes/(keysets)/(explore)/-queries";
import { isKeysetFamilyQuery } from "#/shared/lib/keyset-query-keys";
import { showSnackbar, snackbarDismissed } from "#/shared/lib/snackbar";
import { useAppDispatch } from "#/shared/store/hooks";

import type { KeysetFormOutput } from "./-constants";
import * as copy from "./-copy";
import { saveKeysetFn } from "./-save";

export function useSaveKeyset(id?: string, expectedVersion?: string) {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const save = useServerFn(saveKeysetFn);
  const active = useRef(true);
  const saveError = useRef<string>(undefined);
  const [staleDraft, setStaleDraft] = useState<{ id?: string; version?: string }>();
  const [thumbnailError, setThumbnailError] = useState<string>();
  const [createConflict, setCreateConflict] = useState(false);
  const [missingConflict, setMissingConflict] = useState(false);
  const [createRequestId] = useState(() => crypto.randomUUID());
  useEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
      if (saveError.current) dispatch(snackbarDismissed(saveError.current));
    };
  }, [dispatch]);

  const mutation = useMutation({
    mutationFn: (output: KeysetFormOutput) => {
      if (saveError.current) {
        dispatch(snackbarDismissed(saveError.current));
        saveError.current = undefined;
      }
      setThumbnailError(undefined);
      const { thumbnail, supplemental_images, sales_graph, ...fields } = output;
      const data = new FormData();
      if (id !== undefined) data.set("id", id);
      else data.set("create_request_id", createRequestId);
      if (expectedVersion !== undefined) data.set("expected_version", expectedVersion);
      data.set("fields", JSON.stringify(fields));
      data.set("thumbnail", thumbnail);
      for (const image of supplemental_images) data.append("supplemental_images", image);
      if (sales_graph !== null) data.set("sales_graph", sales_graph);
      return save({ data });
    },
    onSuccess: async (savedId, _output, _result, { client }) => {
      await client.invalidateQueries({
        predicate: (query) =>
          query.queryKey[0] === "keyset-editor" ||
          query.queryKey[0] === catalogueFilterOptionsKey ||
          ["profiles", "designers", "vendors", "manufacturers", "materials"].includes(
            String(query.queryKey[0]),
          ) ||
          isKeysetFamilyQuery(query),
        refetchType: "none",
      });
      if (active.current) {
        await navigate({ to: "/keysets/$id/{-$displayName}", params: { id: savedId } });
      }
    },
    onError: (error) => {
      if (!active.current) return;
      if (error.message === copy.staleSaveError) {
        setStaleDraft({ id, version: expectedVersion });
        return;
      }
      if (error.message === copy.thumbnailSizeError) {
        setThumbnailError(error.message);
        return;
      }
      if (error.message === copy.createRetryConflict) {
        setCreateConflict(true);
        return;
      }
      if (error.message === copy.missingSaveError) {
        setMissingConflict(true);
        return;
      }
      const message = error.message === copy.imageSaveError ? error.message : copy.saveError;
      saveError.current = dispatch(
        showSnackbar({ message, sound: "error", showCloseButton: true }),
      );
    },
  });

  const submit = async (output: KeysetFormOutput) => {
    try {
      await mutation.mutateAsync(output);
    } catch (error) {
      // Formisch retains the input, while the mutation owns user-facing feedback.
      console.error("Keyset submission failed.", error);
    }
  };
  return {
    submit,
    thumbnailError,
    createConflict: id === undefined && createConflict,
    missingConflict: id !== undefined && missingConflict,
    clearThumbnailError: () => setThumbnailError(undefined),
    isStale: id !== undefined && staleDraft?.id === id && staleDraft.version === expectedVersion,
  };
}
