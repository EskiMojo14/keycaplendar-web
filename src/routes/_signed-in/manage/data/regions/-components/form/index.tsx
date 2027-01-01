import * as f from "@formisch/react";
import { useMutation } from "@tanstack/react-query";
import { getRouteApi } from "@tanstack/react-router";
import * as v from "valibot";

import { DataDialogs } from "#/routes/_signed-in/manage/data/-components/dialogs";
import { DataFormDialog } from "#/routes/_signed-in/manage/data/-components/form-dialog";
import * as dataCopy from "#/routes/_signed-in/manage/data/-copy";
import * as copy from "#/routes/_signed-in/manage/data/regions/-copy";
import {
  getAllRegions,
  saveRegion,
  type Region,
} from "#/routes/_signed-in/manage/data/regions/-query";
import { MdSymbol } from "#/shared/components/symbol";
import { TextField } from "#/shared/components/text-field";

const routeApi = getRouteApi("/_signed-in/manage");
const formSchema = v.object({
  name: v.pipe(
    v.string(),
    v.trim(),
    v.minLength(1, dataCopy.nameRequired),
    v.transform((name) => name.replace(/\s+/g, " ")),
  ),
});

interface RegionFormProps {
  original?: Region;
  onClose: () => void;
}

function RegionForm({ original, onClose }: RegionFormProps) {
  const { supabase } = routeApi.useRouteContext();
  const form = f.useForm({
    schema: formSchema,
    initialInput: { name: original?.name ?? "" },
  });
  const mutation = useMutation({
    ...saveRegion(supabase, original?.name),
    onError: (error) => console.error("Could not save region", error),
  });

  return (
    <DataFormDialog
      form={form}
      submitting={form.isSubmitting}
      editing={original !== undefined}
      copy={copy}
      failed={mutation.isError}
      onSubmit={(region) => mutation.mutateAsync(region)}
      onClose={onClose}
    >
      <f.Field of={form} path={["name"]}>
        {(field) => (
          <TextField
            {...field.props}
            variant="outlined"
            leadingIcon={<MdSymbol>public</MdSymbol>}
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

interface RegionDialogsProps {
  onClose?: () => void;
}

export function RegionDialogs({ onClose }: RegionDialogsProps) {
  const { supabase } = routeApi.useRouteContext();
  return (
    <DataDialogs
      modal="region"
      query={getAllRegions(supabase)}
      find={(regions, name) => regions.find((region) => region.name === name)}
      copy={copy}
      onClose={onClose}
    >
      {(original, close) => <RegionForm original={original} onClose={close} />}
    </DataDialogs>
  );
}
