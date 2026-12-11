import * as f from "@formisch/react";
import { useMutation, useSuspenseQuery } from "@tanstack/react-query";
import { getRouteApi } from "@tanstack/react-router";
import { useEffect, useId, useState } from "react";
import * as v from "valibot";

import * as copy from "#/routes/_signed-in/manage/data/designers/-copy";
import { getAllDesigners, saveDesigner } from "#/routes/_signed-in/manage/data/designers/-query";
import { Button } from "#/shared/components/buttons/button";
import { Fab } from "#/shared/components/buttons/fab";
import { Dialog, DialogContent } from "#/shared/components/dialog";
import { MdSymbol } from "#/shared/components/symbol";
import { TextField } from "#/shared/components/text-field";
import { useAppDispatch, useAppSelector } from "#/shared/store/hooks";
import { modalClosed, modalOpened, selectModalOpen, selectModalProps } from "#/shared/store/ui";

const routeApi = getRouteApi("/_signed-in/manage/data/designers/");
const formSchema = v.object({
  username: v.pipe(v.string(), v.minLength(1, copy.usernameRequired)),
});

export function CreateDesignerFab() {
  const dispatch = useAppDispatch();
  return (
    <Fab
      color="tertiary-container"
      size="medium"
      icon={<MdSymbol>add</MdSymbol>}
      tooltip={copy.create}
      tooltipAsLabel
      onClick={() => dispatch(modalOpened("createDesigner"))}
    />
  );
}

interface DesignerFormProps {
  original?: string;
}

function DesignerForm({ original }: DesignerFormProps) {
  const { supabase } = routeApi.useRouteContext();
  const dispatch = useAppDispatch();
  const formId = useId();
  const modal = original === undefined ? "createDesigner" : "updateDesigner";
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
      onClose={() => dispatch(modalClosed(modal))}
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
        </DialogContent>
      )}
    </Dialog>
  );
}

function SelectedDesignerDialog({ original }: { original: string }) {
  const { supabase } = routeApi.useRouteContext();
  const dispatch = useAppDispatch();
  const { data } = useSuspenseQuery(getAllDesigners(supabase));
  const [designer] = useState(() => data.find((item) => item.username === original));
  if (designer) return <DesignerForm original={designer.username} />;

  return (
    <Dialog open closedby="closerequest" onClose={() => dispatch(modalClosed("updateDesigner"))}>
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

export function DesignerDialogs() {
  const dispatch = useAppDispatch();
  const createOpen = useAppSelector((state) => selectModalOpen(state, "createDesigner"));
  const selected = useAppSelector((state) => selectModalProps(state, "updateDesigner"));
  useEffect(
    () => () => {
      dispatch(modalClosed("createDesigner"));
      dispatch(modalClosed("updateDesigner"));
    },
    [dispatch],
  );
  return (
    <>
      {createOpen && <DesignerForm />}
      {selected && <SelectedDesignerDialog key={selected.username} original={selected.username} />}
    </>
  );
}
