import * as f from "@formisch/react";
import { useMutation, useSuspenseQuery } from "@tanstack/react-query";
import { getRouteApi } from "@tanstack/react-router";
import { useId, useState } from "react";
import * as v from "valibot";

import * as copy from "#/routes/_signed-in/manage/data/designers/-copy";
import { getAllDesigners, saveDesigner } from "#/routes/_signed-in/manage/data/designers/-query";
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
  username: v.pipe(v.string(), v.trim(), v.minLength(1, copy.usernameRequired)),
});

export function CreateDesignerFab() {
  const dispatch = useAppDispatch();
  return (
    <Fab
      color="tertiary-container"
      size="medium"
      icon={<MdSymbol>add</MdSymbol>}
      tooltip={copy.create}
      onClick={() => dispatch(modalOpened("designer"))}
    />
  );
}

interface DesignerFormProps {
  original?: string;
  onClose?: () => void;
}

function DesignerForm({ original, onClose }: DesignerFormProps) {
  const { supabase } = routeApi.useRouteContext();
  const dispatch = useAppDispatch();
  const formId = useId();
  const form = f.useForm({ schema: formSchema, initialInput: { username: original ?? "" } });
  const mutation = useMutation({
    ...saveDesigner(supabase, original),
    onError: (error) => console.error("Could not save designer", error),
  });

  return (
    <Dialog
      open
      closedby="closerequest"
      onCancel={(event) => {
        if (form.isSubmitting) event.preventDefault();
      }}
      onClose={() => {
        dispatch(modalClosed("designer"));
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
              onSubmit={({ username }) => mutation.mutateAsync(username).then(() => close())}
            >
              <f.Field of={form} path={["username"]}>
                {(field) => (
                  <TextField
                    {...field.props}
                    variant="outlined"
                    leadingIcon={<MdSymbol>person</MdSymbol>}
                    label={copy.username}
                    required
                    disabled={form.isSubmitting}
                    value={field.input}
                    error={f.getDeepError(form, { path: ["username"] }) ?? undefined}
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

interface SelectedDesignerDialogProps {
  original: string;
  onClose?: () => void;
}

function SelectedDesignerDialog({ original, onClose }: SelectedDesignerDialogProps) {
  const { supabase } = routeApi.useRouteContext();
  const dispatch = useAppDispatch();
  const { data } = useSuspenseQuery(getAllDesigners(supabase));
  const [designer] = useState(() => data.find((item) => item.username === original));
  if (designer) return <DesignerForm original={designer.username} onClose={onClose} />;

  return (
    <Dialog
      open
      closedby="closerequest"
      onClose={() => {
        dispatch(modalClosed("designer"));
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

interface DesignerDialogsProps {
  onClose?: () => void;
}

export function DesignerDialogs({ onClose }: DesignerDialogsProps) {
  const selected = useAppSelector((state) => selectModalProps(state, "designer"));
  if (!selected) return null;
  return selected.username === undefined ? (
    <DesignerForm onClose={onClose} />
  ) : (
    <SelectedDesignerDialog
      key={selected.username}
      original={selected.username}
      onClose={onClose}
    />
  );
}
