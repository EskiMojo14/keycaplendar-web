import * as f from "@formisch/react";
import {
  QueryErrorResetBoundary,
  useMutation,
  useQueryClient,
  useSuspenseQueries,
} from "@tanstack/react-query";
import { CatchBoundary, getRouteApi, type ErrorComponentProps } from "@tanstack/react-router";
import { createContext, Suspense, useContext, useState } from "react";
import * as v from "valibot";

import { useFetchErrorSnackbar } from "#/routes/(keysets)/-components/use-fetch-error-snackbar";
import { DataDialogs } from "#/routes/_signed-in/manage/data/-components/dialogs";
import { DataFormDialog } from "#/routes/_signed-in/manage/data/-components/form-dialog";
import * as dataCopy from "#/routes/_signed-in/manage/data/-copy";
import { getAllManufacturers } from "#/routes/_signed-in/manage/data/manufacturers/-query";
import { getAllMaterials } from "#/routes/_signed-in/manage/data/materials/-query";
import * as copy from "#/routes/_signed-in/manage/data/profiles/-copy";
import {
  getAllProfiles,
  saveProfile,
  type Profile,
} from "#/routes/_signed-in/manage/data/profiles/-query";
import { Button } from "#/shared/components/buttons/button";
import { Checkbox } from "#/shared/components/checkbox";
import { Dialog, DialogContent } from "#/shared/components/dialog";
import { RequiredFieldsKey } from "#/shared/components/field-requirements";
import { MdSymbol } from "#/shared/components/symbol";
import { AutocompleteField, TextField } from "#/shared/components/text-field";
import { useQueryRetry } from "#/shared/hooks/use-query-retry";
import { resetFailedQuery } from "#/shared/lib/query";
import { promiseAllKeyed } from "#/utils";

const routeApi = getRouteApi("/_signed-in/manage");

interface ProfileDialogContextValue {
  editing: boolean;
  onClose: () => void;
}

// A context, as the error boundary renders its fallback without props of ours.
const ProfileDialogContext = createContext<ProfileDialogContextValue>({
  editing: false,
  onClose: () => {},
});

const formSchema = v.object({
  name: v.pipe(v.string(), v.trim(), v.minLength(1, dataCopy.nameRequired)),
  cherry: v.boolean(),
  default_manufacturer: v.string(),
  default_material: v.string(),
  default_sculpt: v.string(),
});

interface ProfileFormProps {
  original?: Profile;
}

function ProfileForm({ original }: ProfileFormProps) {
  const { supabase } = routeApi.useRouteContext();
  const { editing, onClose } = useContext(ProfileDialogContext);
  const [manufacturers, materials] = useSuspenseQueries({
    queries: [getAllManufacturers(supabase), getAllMaterials(supabase)],
  });
  useFetchErrorSnackbar({
    failed: manufacturers.isRefetchError || materials.isRefetchError,
    errorUpdatedAt: Math.max(manufacturers.errorUpdatedAt, materials.errorUpdatedAt),
    message: copy.defaultsError,
    retryLabel: dataCopy.retry,
    retry: () =>
      promiseAllKeyed({ manufacturers: manufacturers.refetch(), materials: materials.refetch() }),
  });
  const manufacturerOptions = manufacturers.data.map(({ name }) => ({ value: name, label: name }));
  const materialOptions = materials.data.map(({ name }) => ({ value: name, label: name }));
  const form = f.useForm({
    schema: formSchema,
    initialInput: {
      name: original?.name ?? "",
      cherry: original?.cherry ?? false,
      default_manufacturer: original?.default_manufacturer ?? "",
      default_material: original?.default_material ?? "",
      default_sculpt: original?.default_sculpt ?? "",
    },
  });
  const mutation = useMutation({
    ...saveProfile(supabase, original?.name),
    onError: (error) => console.error("Could not save profile", error),
  });

  return (
    <DataFormDialog
      form={form}
      submitting={form.isSubmitting}
      editing={editing}
      copy={copy}
      failed={mutation.isError}
      marking="asterisk"
      onSubmit={({ default_manufacturer, default_material, default_sculpt, ...profile }) =>
        mutation.mutateAsync({
          ...profile,
          default_manufacturer: default_manufacturer || null,
          default_material: default_material || null,
          default_sculpt: default_sculpt.trim() || null,
        })
      }
      onClose={onClose}
    >
      <RequiredFieldsKey />
      <f.Field of={form} path={["name"]}>
        {(field) => (
          <TextField
            {...field.props}
            variant="outlined"
            leadingIcon={<MdSymbol>keyboard_keys</MdSymbol>}
            label={dataCopy.nameLabel}
            required
            disabled={form.isSubmitting}
            value={field.input}
            error={f.getDeepError(form, { path: ["name"] }) ?? undefined}
          />
        )}
      </f.Field>
      <f.Field of={form} path={["default_manufacturer"]}>
        {(field) => (
          <AutocompleteField
            label={copy.manufacturer}
            variant="outlined"
            ref={field.props.ref}
            options={
              field.input && !manufacturerOptions.some((option) => option.value === field.input)
                ? [...manufacturerOptions, { value: field.input, label: field.input }]
                : manufacturerOptions
            }
            value={field.input ?? ""}
            onValueChange={field.onChange}
            disabled={form.isSubmitting}
          />
        )}
      </f.Field>
      <f.Field of={form} path={["default_material"]}>
        {(field) => (
          <AutocompleteField
            label={copy.material}
            variant="outlined"
            ref={field.props.ref}
            options={
              field.input && !materialOptions.some((option) => option.value === field.input)
                ? [...materialOptions, { value: field.input, label: field.input }]
                : materialOptions
            }
            value={field.input ?? ""}
            onValueChange={field.onChange}
            disabled={form.isSubmitting}
          />
        )}
      </f.Field>
      <f.Field of={form} path={["default_sculpt"]}>
        {(field) => (
          <TextField
            {...field.props}
            variant="outlined"
            label={copy.sculpt}
            supportingText={copy.sculptHint}
            disabled={mutation.isPending}
            value={field.input}
            error={f.getDeepError(form, { path: ["default_sculpt"] }) ?? undefined}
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
    </DataFormDialog>
  );
}

interface ProfileFormFallbackProps {
  error?: boolean;
  retry?: () => void;
}

function ProfileFormFallback({ error, retry }: ProfileFormFallbackProps) {
  const { editing, onClose } = useContext(ProfileDialogContext);
  return (
    <Dialog open closedby="closerequest" onClose={onClose}>
      {({ requestClose }) => (
        <DialogContent
          title={editing ? copy.edit : copy.create}
          actions={
            <>
              <Button color="text" onClick={() => requestClose()}>
                {dataCopy.cancel}
              </Button>
              {retry && <Button onClick={retry}>{dataCopy.retry}</Button>}
            </>
          }
        >
          {error ? <p role="alert">{copy.defaultsError}</p> : <p>{copy.loadingDefaults}</p>}
        </DialogContent>
      )}
    </Dialog>
  );
}

function ProfileFormBoundary({ original }: ProfileFormProps) {
  const { supabase } = routeApi.useRouteContext();
  const queryClient = useQueryClient();
  // Opening the form fetches again after a failed preload. This runs once, outside the Suspense
  // boundary, so the form's own failures still reach the error component.
  useState(() => {
    resetFailedQuery(queryClient, getAllManufacturers(supabase).queryKey);
    resetFailedQuery(queryClient, getAllMaterials(supabase).queryKey);
  });
  return (
    <QueryErrorResetBoundary>
      {() => (
        <CatchBoundary
          getResetKey={() => original?.name ?? "create"}
          onCatch={(error) => console.error("Could not load profile options", error)}
          errorComponent={ProfileFormError}
        >
          <Suspense fallback={<ProfileFormFallback />}>
            <ProfileForm original={original} />
          </Suspense>
        </CatchBoundary>
      )}
    </QueryErrorResetBoundary>
  );
}

function ProfileFormError({ reset }: ErrorComponentProps) {
  const retry = useQueryRetry(reset);
  return <ProfileFormFallback error retry={retry} />;
}

/**
 * Returns focus to the empty list's button. The dialog can't always do so itself, because a
 * separate loading dialog may have opened first.
 */
function focusEmptyAction() {
  queueMicrotask(() => {
    const addProfile = [...document.querySelectorAll<HTMLButtonElement>("button")].find((button) =>
      button.textContent?.includes(copy.emptyAction),
    );
    addProfile?.focus();
  });
}

interface ProfileDialogsProps {
  onClose?: () => void;
}

export function ProfileDialogs({ onClose = focusEmptyAction }: ProfileDialogsProps) {
  const { supabase } = routeApi.useRouteContext();
  return (
    <DataDialogs
      modal="profile"
      query={getAllProfiles(supabase)}
      find={(profiles, name) => profiles.find((profile) => profile.name === name)}
      copy={copy}
      onClose={onClose}
    >
      {(original, close) => (
        <ProfileDialogContext value={{ editing: original !== undefined, onClose: close }}>
          <ProfileFormBoundary original={original} />
        </ProfileDialogContext>
      )}
    </DataDialogs>
  );
}
