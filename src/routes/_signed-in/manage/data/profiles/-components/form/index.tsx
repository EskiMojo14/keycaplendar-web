import * as f from "@formisch/react";
import {
  QueryErrorResetBoundary,
  useMutation,
  useQueryClient,
  useQueryErrorResetBoundary,
  useSuspenseQueries,
  useSuspenseQuery,
} from "@tanstack/react-query";
import { CatchBoundary, getRouteApi, type ErrorComponentProps } from "@tanstack/react-router";
import { createContext, Suspense, useContext, useId, useState } from "react";
import * as v from "valibot";

import { useFetchErrorSnackbar } from "#/routes/(keysets)/-components/use-fetch-error-snackbar";
import { getAllManufacturers } from "#/routes/_signed-in/manage/data/manufacturers/-query";
import { getAllMaterials } from "#/routes/_signed-in/manage/data/materials/-query";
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
import { FieldRequirements, RequiredFieldsKey } from "#/shared/components/field-requirements";
import { MdSymbol } from "#/shared/components/symbol";
import { AutocompleteField, TextField } from "#/shared/components/text-field";
import { resetFailedQuery } from "#/shared/lib/query";
import { useAppDispatch, useAppSelector } from "#/shared/store/hooks";
import { modalClosed, modalOpened, selectModalProps } from "#/shared/store/ui";
import { promiseAllKeyed } from "#/utils";

const routeApi = getRouteApi("/_signed-in/manage");
const ProfileCloseContext = createContext<(() => void) | undefined>(undefined);
const formSchema = v.object({
  name: v.pipe(v.string(), v.trim(), v.minLength(1, copy.nameRequired)),
  cherry: v.boolean(),
  default_manufacturer: v.string(),
  default_material: v.string(),
  default_sculpt: v.string(),
});

export function CreateProfileFab() {
  const dispatch = useAppDispatch();
  return (
    <Fab
      color="tertiary-container"
      size="medium"
      icon={<MdSymbol>add</MdSymbol>}
      tooltip={copy.create}
      onClick={() => dispatch(modalOpened("profile"))}
    />
  );
}

interface ProfileFormProps {
  original?: Profile;
}

function ProfileForm({ original }: ProfileFormProps) {
  const { supabase } = routeApi.useRouteContext();
  const dispatch = useAppDispatch();
  const onClose = useContext(ProfileCloseContext);
  const formId = useId();
  const [manufacturers, materials] = useSuspenseQueries({
    queries: [getAllManufacturers(supabase), getAllMaterials(supabase)],
  });
  useFetchErrorSnackbar({
    failed: manufacturers.isRefetchError || materials.isRefetchError,
    errorUpdatedAt: Math.max(manufacturers.errorUpdatedAt, materials.errorUpdatedAt),
    message: copy.defaultsError,
    retryLabel: copy.retry,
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
    <Dialog
      open
      closedby="closerequest"
      onCancel={(event) => {
        if (form.isSubmitting) event.preventDefault();
      }}
      onClose={() => {
        dispatch(modalClosed("profile"));
        if (onClose) {
          onClose();
        } else if (original === undefined) {
          queueMicrotask(() => {
            const addProfile = [...document.querySelectorAll<HTMLButtonElement>("button")].find(
              (button) => button.textContent?.includes("Add a profile"),
            );
            addProfile?.focus();
          });
        }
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
          <FieldRequirements marking="asterisk">
            <f.Form
              id={formId}
              className="data-management-form"
              of={form}
              onSubmit={({ default_manufacturer, default_material, default_sculpt, ...profile }) =>
                mutation
                  .mutateAsync({
                    ...profile,
                    default_manufacturer: default_manufacturer || null,
                    default_material: default_material || null,
                    default_sculpt: default_sculpt.trim() || null,
                  })
                  .then(() => close())
              }
            >
              <RequiredFieldsKey />
              <f.Field of={form} path={["name"]}>
                {(field) => (
                  <TextField
                    {...field.props}
                    variant="outlined"
                    leadingIcon={<MdSymbol>keyboard_keys</MdSymbol>}
                    label={copy.nameLabel}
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
                      field.input &&
                      !manufacturerOptions.some((option) => option.value === field.input)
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
            </f.Form>
          </FieldRequirements>
        </DialogContent>
      )}
    </Dialog>
  );
}

function ProfileFormFallback({
  editing,
  error,
  retry,
}: {
  editing: boolean;
  error?: boolean;
  retry?: () => void;
}) {
  const dispatch = useAppDispatch();
  const onClose = useContext(ProfileCloseContext);
  return (
    <Dialog
      open
      closedby="closerequest"
      onClose={() => {
        dispatch(modalClosed("profile"));
        onClose?.();
      }}
    >
      {({ requestClose }) => (
        <DialogContent
          title={editing ? copy.edit : copy.create}
          actions={
            <>
              <Button color="text" onClick={() => requestClose()}>
                {copy.cancel}
              </Button>
              {retry && <Button onClick={retry}>{copy.retry}</Button>}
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
          <Suspense fallback={<ProfileFormFallback editing={original !== undefined} />}>
            <ProfileForm original={original} />
          </Suspense>
        </CatchBoundary>
      )}
    </QueryErrorResetBoundary>
  );
}

function ProfileFormError({ reset }: ErrorComponentProps) {
  const queryReset = useQueryErrorResetBoundary();
  const selected = useAppSelector((state) => selectModalProps(state, "profile"));
  return (
    <ProfileFormFallback
      editing={selected?.name !== undefined}
      error
      retry={() => {
        queryReset.reset();
        reset();
      }}
    />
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
  if (profile) return <ProfileFormBoundary original={profile} />;

  return (
    <Dialog open closedby="closerequest" onClose={() => dispatch(modalClosed("profile"))}>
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

interface ProfileDialogsProps {
  onClose?: () => void;
}

export function ProfileDialogs({ onClose }: ProfileDialogsProps) {
  const selected = useAppSelector((state) => selectModalProps(state, "profile"));
  if (!selected) return null;
  return (
    <ProfileCloseContext.Provider value={onClose}>
      {selected.name === undefined ? (
        <ProfileFormBoundary />
      ) : (
        <SelectedProfileDialog key={selected.name} name={selected.name} />
      )}
    </ProfileCloseContext.Provider>
  );
}
