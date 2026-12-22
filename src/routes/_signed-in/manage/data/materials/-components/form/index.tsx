import * as f from "@formisch/react";
import { useMutation, useSuspenseQuery } from "@tanstack/react-query";
import { getRouteApi } from "@tanstack/react-router";
import { useId, useState } from "react";
import * as v from "valibot";

import * as copy from "#/routes/_signed-in/manage/data/materials/-copy";
import {
  getAllMaterials,
  saveMaterial,
  type Material,
} from "#/routes/_signed-in/manage/data/materials/-query";
import { Button } from "#/shared/components/buttons/button";
import { Fab } from "#/shared/components/buttons/fab";
import { Dialog, DialogContent } from "#/shared/components/dialog";
import { FieldRequirements } from "#/shared/components/field-requirements";
import { MdSymbol } from "#/shared/components/symbol";
import { TextField } from "#/shared/components/text-field";
import { useAppDispatch, useAppSelector } from "#/shared/store/hooks";
import { modalClosed, modalOpened, selectModalProps } from "#/shared/store/ui";

const routeApi = getRouteApi("/_signed-in/manage");
const formSchema = v.object({
  name: v.pipe(v.string(), v.trim(), v.minLength(1, copy.nameRequired)),
});

export function CreateMaterialFab() {
  const dispatch = useAppDispatch();
  return (
    <Fab
      color="tertiary-container"
      size="medium"
      icon={<MdSymbol>add</MdSymbol>}
      tooltip={copy.create}
      onClick={() => dispatch(modalOpened("material"))}
    />
  );
}

interface MaterialFormProps {
  original?: Material;
  onClose?: () => void;
}

function MaterialForm({ original, onClose }: MaterialFormProps) {
  const { supabase } = routeApi.useRouteContext();
  const dispatch = useAppDispatch();
  const formId = useId();
  const form = f.useForm({
    schema: formSchema,
    initialInput: { name: original?.name ?? "" },
  });
  const mutation = useMutation({
    ...saveMaterial(supabase, original?.name),
    onError: (error) => console.error("Could not save material", error),
  });

  return (
    <Dialog
      open
      closedby="closerequest"
      onCancel={(event) => {
        if (form.isSubmitting) event.preventDefault();
      }}
      onClose={() => {
        dispatch(modalClosed("material"));
        onClose?.();
      }}
    >
      {({ close, requestClose }) => (
        <DialogContent
          title={original === undefined ? copy.create : copy.edit}
          error={
            mutation.isError
              ? original === undefined
                ? copy.createError
                : copy.updateError
              : undefined
          }
          actions={
            <>
              <Button color="text" disabled={form.isSubmitting} onClick={() => requestClose()}>
                {copy.cancel}
              </Button>
              <Button type="submit" form={formId} loading={form.isSubmitting}>
                {original === undefined ? copy.createAction : copy.save}
              </Button>
            </>
          }
        >
          <FieldRequirements marking="optional">
            <f.Form
              id={formId}
              className="data-management-form"
              of={form}
              onSubmit={(material) => mutation.mutateAsync(material).then(() => close())}
            >
              <f.Field of={form} path={["name"]}>
                {(field) => (
                  <TextField
                    {...field.props}
                    variant="outlined"
                    leadingIcon={<MdSymbol>texture</MdSymbol>}
                    label={copy.nameLabel}
                    required
                    disabled={form.isSubmitting}
                    value={field.input}
                    error={f.getDeepError(form, { path: ["name"] }) ?? undefined}
                  />
                )}
              </f.Field>
            </f.Form>
          </FieldRequirements>
        </DialogContent>
      )}
    </Dialog>
  );
}

interface SelectedMaterialDialogProps {
  name: string;
  onClose?: () => void;
}

function SelectedMaterialDialog({ name, onClose }: SelectedMaterialDialogProps) {
  const { supabase } = routeApi.useRouteContext();
  const dispatch = useAppDispatch();
  const { data } = useSuspenseQuery(getAllMaterials(supabase));
  const [material] = useState(() => data.find((item) => item.name === name));
  if (material) return <MaterialForm original={material} onClose={onClose} />;

  return (
    <Dialog
      open
      closedby="closerequest"
      onClose={() => {
        dispatch(modalClosed("material"));
        onClose?.();
      }}
    >
      {({ requestClose }) => (
        <DialogContent
          title={copy.edit}
          actions={
            <Button color="text" onClick={() => requestClose()}>
              {copy.cancel}
            </Button>
          }
        >
          <p role="alert">{copy.unavailable}</p>
        </DialogContent>
      )}
    </Dialog>
  );
}

interface MaterialDialogsProps {
  /** Called after either dialog closes, such as to return focus to the control that opened it. */
  onClose?: () => void;
}

export function MaterialDialogs({ onClose }: MaterialDialogsProps) {
  const selected = useAppSelector((state) => selectModalProps(state, "material"));
  if (!selected) return null;
  return selected.name === undefined ? (
    <MaterialForm onClose={onClose} />
  ) : (
    <SelectedMaterialDialog key={selected.name} name={selected.name} onClose={onClose} />
  );
}
