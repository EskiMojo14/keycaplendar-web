import * as f from "@formisch/react";
import { useMutation, useSuspenseQuery } from "@tanstack/react-query";
import { getRouteApi } from "@tanstack/react-router";
import { useEffect, useId, useState } from "react";
import * as v from "valibot";

import * as copy from "#/routes/_signed-in/manage/data/profiles/-copy";
import {
  getAllProfiles,
  profileSelectors,
  saveProfile,
  type Profile,
} from "#/routes/_signed-in/manage/data/profiles/-query";
import { Button } from "#/shared/components/buttons/button";
import { Fab } from "#/shared/components/buttons/fab";
import { Checkbox } from "#/shared/components/checkbox";
import { Dialog, DialogContent } from "#/shared/components/dialog";
import { MdSymbol } from "#/shared/components/symbol";
import { TextField } from "#/shared/components/text-field";
import { useAppDispatch, useAppSelector } from "#/shared/store/hooks";
import { modalClosed, modalOpened, selectModalOpen, selectModalProps } from "#/shared/store/ui";

const routeApi = getRouteApi("/_signed-in/manage/data/profiles/");
const formSchema = v.object({
  name: v.pipe(v.string(), v.minLength(1, copy.nameRequired)),
  cherry: v.boolean(),
});

export function CreateProfileFab() {
  const dispatch = useAppDispatch();
  return (
    <Fab
      color="tertiary-container"
      size="medium"
      icon={<MdSymbol>add</MdSymbol>}
      tooltip={copy.create}
      tooltipAsLabel
      onClick={() => dispatch(modalOpened("createProfile"))}
    />
  );
}

interface ProfileFormProps {
  original?: Profile;
}

function ProfileForm({ original }: ProfileFormProps) {
  const { supabase } = routeApi.useRouteContext();
  const dispatch = useAppDispatch();
  const formId = useId();
  const modal = original === undefined ? "createProfile" : "updateProfile";
  const form = f.useForm({
    schema: formSchema,
    initialInput: { name: original?.name ?? "", cherry: original?.cherry ?? false },
  });
  const mutation = useMutation({
    ...saveProfile(supabase, original?.name),
    onError: (error) => console.error("Could not save profile", error),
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
            onSubmit={(profile) => mutation.mutateAsync(profile).then(() => close())}
          >
            <f.Field of={form} path={["name"]}>
              {(field) => (
                <TextField
                  {...field.props}
                  leadingIcon={<MdSymbol>keyboard_keys</MdSymbol>}
                  label={copy.nameLabel}
                  required
                  disabled={form.isSubmitting}
                  value={field.input}
                  error={f.getDeepError(form, { path: ["name"] }) ?? undefined}
                />
              )}
            </f.Field>
            <f.Field of={form} path={["cherry"]}>
              {(field) => (
                <Checkbox
                  name="cherry"
                  checked={field.input}
                  disabled={form.isSubmitting}
                  onChange={field.props.onChange}
                >
                  {copy.cherry}
                </Checkbox>
              )}
            </f.Field>
          </f.Form>
        </DialogContent>
      )}
    </Dialog>
  );
}

interface SelectedProfileDialogProps {
  name: string;
}

function SelectedProfileDialog({ name }: SelectedProfileDialogProps) {
  const { supabase } = routeApi.useRouteContext();
  const dispatch = useAppDispatch();
  const { data } = useSuspenseQuery({
    ...getAllProfiles(supabase),
    select: (profiles) => profileSelectors.selectById(profiles, name),
  });
  const [profile] = useState(() => data);
  if (profile) return <ProfileForm original={profile} />;

  return (
    <Dialog open closedby="closerequest" onClose={() => dispatch(modalClosed("updateProfile"))}>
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

export function ProfileDialogs() {
  const dispatch = useAppDispatch();
  const createOpen = useAppSelector((state) => selectModalOpen(state, "createProfile"));
  const selected = useAppSelector((state) => selectModalProps(state, "updateProfile"));
  useEffect(
    () => () => {
      dispatch(modalClosed("createProfile"));
      dispatch(modalClosed("updateProfile"));
    },
    [dispatch],
  );
  return (
    <>
      {createOpen && <ProfileForm />}
      {selected && <SelectedProfileDialog key={selected.name} name={selected.name} />}
    </>
  );
}
