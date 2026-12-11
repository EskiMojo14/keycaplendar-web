import * as f from "@formisch/react";
import { useMutation, useSuspenseQuery } from "@tanstack/react-query";
import { getRouteApi } from "@tanstack/react-router";
import { useEffect, useId, useState } from "react";
import bem from "react-bem-helper";
import * as v from "valibot";

import {
  getAllProfiles,
  profileSelectors,
  updateProfile,
  type Profile,
} from "#/routes/_signed-in/manage/profiles/-query";
import { Button } from "#/shared/components/buttons/button";
import { Checkbox } from "#/shared/components/checkbox";
import { Dialog, DialogContent } from "#/shared/components/dialog";
import { TextField } from "#/shared/components/text-field";
import { useAppDispatch, useAppSelector } from "#/shared/store/hooks";
import { modalClosed, selectModalProps } from "#/shared/store/ui";

import * as copy from "./-copy";

const formSchema = v.object({
  name: v.pipe(v.string(), v.minLength(1, "Name is required")),
  cherry: v.boolean(),
});

const dialogBem = bem("profile-dialog");
const routeApi = getRouteApi("/_signed-in/manage/profiles/");

interface UpdateProfileFormProps {
  profile: Profile;
}

function UpdateProfileForm({ profile }: UpdateProfileFormProps) {
  const { supabase } = routeApi.useRouteContext();
  const dispatch = useAppDispatch();
  const formId = useId();
  const profileForm = f.useForm({ schema: formSchema, initialInput: profile });
  const mutation = useMutation({
    ...updateProfile(supabase, profile.name),
    onError: (error) => {
      console.error("Could not update profile", error);
    },
  });

  return (
    <Dialog
      open
      closedby="closerequest"
      onCancel={(event) => {
        if (profileForm.isSubmitting) event.preventDefault();
      }}
      onClose={() => dispatch(modalClosed("updateProfile"))}
      {...dialogBem()}
    >
      {({ close, requestClose }) => (
        <DialogContent
          title={copy.title}
          error={mutation.isError ? copy.failedToUpdateProfile : undefined}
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
                {copy.actions.save}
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

  if (profile) return <UpdateProfileForm profile={profile} />;

  return (
    <Dialog open closedby="closerequest" onClose={() => dispatch(modalClosed("updateProfile"))}>
      {({ requestClose }) => (
        <DialogContent
          title={copy.title}
          actions={
            <Button color="text" onClick={() => requestClose()}>
              {copy.actions.cancel}
            </Button>
          }
        >
          <p role="alert">{copy.profileUnavailable}</p>
        </DialogContent>
      )}
    </Dialog>
  );
}

export function UpdateProfileDialog() {
  const dispatch = useAppDispatch();
  const profile = useAppSelector((state) => selectModalProps(state, "updateProfile"));

  useEffect(
    () => () => {
      dispatch(modalClosed("updateProfile"));
    },
    [dispatch],
  );

  return profile && <SelectedProfileDialog key={profile.name} name={profile.name} />;
}
