import * as f from "@formisch/react";
import { useMutation } from "@tanstack/react-query";
import { getRouteApi } from "@tanstack/react-router";
import * as v from "valibot";

import { DataDialogs } from "#/routes/_signed-in/manage/data/-components/dialogs";
import { DataFormDialog } from "#/routes/_signed-in/manage/data/-components/form-dialog";
import * as dataCopy from "#/routes/_signed-in/manage/data/-copy";
import * as copy from "#/routes/_signed-in/manage/data/designers/-copy";
import { getAllDesigners, saveDesigner } from "#/routes/_signed-in/manage/data/designers/-query";
import { MdSymbol } from "#/shared/components/symbol";
import { TextField } from "#/shared/components/text-field";

const routeApi = getRouteApi("/_signed-in/manage");
const formSchema = v.object({
  username: v.pipe(v.string(), v.trim(), v.minLength(1, dataCopy.nameRequired)),
});

interface DesignerFormProps {
  original?: string;
  onClose: () => void;
}

function DesignerForm({ original, onClose }: DesignerFormProps) {
  const { supabase } = routeApi.useRouteContext();
  const form = f.useForm({ schema: formSchema, initialInput: { username: original ?? "" } });
  const mutation = useMutation({
    ...saveDesigner(supabase, original),
    onError: (error) => console.error("Could not save designer", error),
  });

  return (
    <DataFormDialog
      form={form}
      submitting={form.isSubmitting}
      editing={original !== undefined}
      copy={copy}
      failed={mutation.isError}
      onSubmit={({ username }) => mutation.mutateAsync(username)}
      onClose={onClose}
    >
      <f.Field of={form} path={["username"]}>
        {(field) => (
          <TextField
            {...field.props}
            variant="outlined"
            leadingIcon={<MdSymbol>person</MdSymbol>}
            label={dataCopy.nameLabel}
            required
            disabled={form.isSubmitting}
            value={field.input}
            error={f.getDeepError(form, { path: ["username"] }) ?? undefined}
          />
        )}
      </f.Field>
    </DataFormDialog>
  );
}

interface DesignerDialogsProps {
  onClose?: () => void;
}

export function DesignerDialogs({ onClose }: DesignerDialogsProps) {
  const { supabase } = routeApi.useRouteContext();
  return (
    <DataDialogs
      modal="designer"
      query={getAllDesigners(supabase)}
      find={(designers, name) => designers.find((designer) => designer.username === name)}
      copy={copy}
      onClose={onClose}
    >
      {(original, close) => <DesignerForm original={original?.username} onClose={close} />}
    </DataDialogs>
  );
}
