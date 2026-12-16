import { useMutation } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useRef } from "react";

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
      const { thumbnail, supplemental_images, sales_graph, ...fields } = output;
      const data = new FormData();
      if (id !== undefined) data.set("id", id);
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
      const message =
        error.message === copy.imageSaveError || error.message === copy.staleSaveError
          ? error.message
          : copy.saveError;
      saveError.current = dispatch(
        showSnackbar({ message, sound: "error", showCloseButton: true }),
      );
    },
  });

  return async (output: KeysetFormOutput) => {
    try {
      await mutation.mutateAsync(output);
    } catch (error) {
      // Formisch retains the input, while the mutation owns user-facing feedback.
      console.error("Keyset submission failed.", error);
    }
  };
}
