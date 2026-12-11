import * as f from "@formisch/react";
import { useMutation } from "@tanstack/react-query";
import { getRouteApi } from "@tanstack/react-router";
import { useEffect, useId } from "react";
import bem from "react-bem-helper";
import * as v from "valibot";

import { createProfile } from "#/routes/_signed-in/manage/profiles/-query";
import { Button } from "#/shared/components/buttons/button";
import { Fab } from "#/shared/components/buttons/fab";
import { Checkbox } from "#/shared/components/checkbox";
import { Dialog, DialogContent } from "#/shared/components/dialog";
import { MdSymbol } from "#/shared/components/symbol";
import { TextField } from "#/shared/components/text-field";
import { useAppDispatch, useAppSelector } from "#/shared/store/hooks";
import { modalClosed, modalOpened, selectModalOpen } from "#/shared/store/ui";

import * as copy from "./-copy";

export function CreateProfileFab() {
  const dispatch = useAppDispatch();

  return (
    <Fab
      color="secondary"
      icon={<MdSymbol>add</MdSymbol>}
      tooltip="Create profile"
      tooltipAsLabel
      onClick={() => dispatch(modalOpened("createProfile"))}
    />
  );
}

const formSchema = v.object({
  name: v.pipe(v.string(), v.minLength(1, "Name is required")),
  cherry: v.boolean(),
});

const dialogBem = bem("profile-dialog");

const routeApi = getRouteApi("/_signed-in/manage/profiles/");

function CreateProfileForm() {
  const { supabase } = routeApi.useRouteContext();
  const dispatch = useAppDispatch();
  const formId = useId();
  const profileForm = f.useForm({
    schema: formSchema,
    initialInput: {
      name: "",
      cherry: false,
    },
  });
  const mutation = useMutation({
    ...createProfile(supabase),
    onError: (error) => {
      console.error("Could not create profile", error);
    },
  });

  return (
    <Dialog
      closedby="closerequest"
      open
      onCancel={(event) => {
        if (profileForm.isSubmitting) event.preventDefault();
      }}
      onClose={() => dispatch(modalClosed("createProfile"))}
      {...dialogBem()}
    >
      {({ close, requestClose }) => (
        <DialogContent
          title={copy.title}
          error={mutation.isError ? copy.failedToCreateProfile : undefined}
          actions={
            <>
              <Button
                color="text"
                disabled={profileForm.isSubmitting}
                onClick={() => requestClose()}
              >
                {copy.actions.cancel}
              </Button>
              <Button type="submit" form={formId} loading={profileForm.isSubmitting}>
                {copy.actions.create}
              </Button>
            </>
          }
        >
          <f.Form
            id={formId}
            of={profileForm}
            onSubmit={(values) => mutation.mutateAsync(values).then(() => close())}
          >
            <f.Field of={profileForm} path={["name"]}>
              {(field) => (
                <TextField
                  {...field.props}
                  label={copy.fields.name}
                  required
                  disabled={profileForm.isSubmitting}
                  value={field.input}
                  error={f.getDeepError(profileForm, { path: ["name"] }) ?? undefined}
                />
              )}
            </f.Field>
            <f.Field of={profileForm} path={["cherry"]}>
              {(field) => (
                <Checkbox
                  name="cherry"
                  checked={field.input}
                  disabled={profileForm.isSubmitting}
                  onChange={field.props.onChange}
                >
                  {copy.fields.cherry}
                </Checkbox>
              )}
            </f.Field>
          </f.Form>
        </DialogContent>
      )}
    </Dialog>
  );
}

export function CreateProfileDialog() {
  const dispatch = useAppDispatch();
  const open = useAppSelector((state) => selectModalOpen(state, "createProfile"));

  useEffect(
    () => () => {
      dispatch(modalClosed("createProfile"));
    },
    [dispatch],
  );

  return open && <CreateProfileForm />;
}
