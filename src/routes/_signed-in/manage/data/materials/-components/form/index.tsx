import * as f from "@formisch/react";
import { useMutation } from "@tanstack/react-query";
import { getRouteApi } from "@tanstack/react-router";
import * as v from "valibot";

import { DataDialogs } from "#/routes/_signed-in/manage/data/-components/dialogs";
import { DataFormDialog } from "#/routes/_signed-in/manage/data/-components/form-dialog";
import * as dataCopy from "#/routes/_signed-in/manage/data/-copy";
import * as copy from "#/routes/_signed-in/manage/data/materials/-copy";
import {
  getAllMaterials,
  saveMaterial,
  type Material,
} from "#/routes/_signed-in/manage/data/materials/-query";
import { MdSymbol } from "#/shared/components/symbol";
import { TextField } from "#/shared/components/text-field";

const routeApi = getRouteApi("/_signed-in/manage");
const formSchema = v.object({
  name: v.pipe(v.string(), v.trim(), v.minLength(1, dataCopy.nameRequired)),
});

interface MaterialFormProps {
  original?: Material;
  onClose: () => void;
}

function MaterialForm({ original, onClose }: MaterialFormProps) {
  const { supabase } = routeApi.useRouteContext();
  const form = f.useForm({
    schema: formSchema,
    initialInput: { name: original?.name ?? "" },
  });
  const mutation = useMutation({
    ...saveMaterial(supabase, original?.name),
    onError: (error) => console.error("Could not save material", error),
  });

  return (
    <DataFormDialog
      form={form}
      submitting={form.isSubmitting}
      editing={original !== undefined}
      copy={copy}
      failed={mutation.isError}
      onSubmit={(material) => mutation.mutateAsync(material)}
      onClose={onClose}
    >
      <f.Field of={form} path={["name"]}>
        {(field) => (
          <TextField
            {...field.props}
            variant="outlined"
            leadingIcon={<MdSymbol>texture</MdSymbol>}
            label={dataCopy.nameLabel}
            required
            disabled={form.isSubmitting}
            value={field.input}
            error={f.getDeepError(form, { path: ["name"] }) ?? undefined}
          />
        )}
      </f.Field>
    </DataFormDialog>
  );
}

interface MaterialDialogsProps {
  onClose?: () => void;
}

export function MaterialDialogs({ onClose }: MaterialDialogsProps) {
  const { supabase } = routeApi.useRouteContext();
  return (
    <DataDialogs
      modal="material"
      query={getAllMaterials(supabase)}
      find={(materials, name) => materials.find((material) => material.name === name)}
      copy={copy}
      onClose={onClose}
    >
      {(original, close) => <MaterialForm original={original} onClose={close} />}
    </DataDialogs>
  );
}
