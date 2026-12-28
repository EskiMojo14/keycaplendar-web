import * as f from "@formisch/react";
import { useMutation } from "@tanstack/react-query";
import { useId } from "react";
import BEMHelper from "react-bem-helper";
import * as v from "valibot";

import { CollectionCreator } from "#/routes/(keysets)/-components/collection-creator";
import * as creatorCopy from "#/routes/(keysets)/-components/collection-creator/copy";
import { Button } from "#/shared/components/buttons/button";
import { Dialog, DialogContent } from "#/shared/components/dialog";
import { FieldRequirements } from "#/shared/components/field-requirements";
import { RadioButton } from "#/shared/components/radio-button";
import { TextField } from "#/shared/components/text-field";
import type { PublicProfile } from "#/shared/lib/auth/account";
import {
  createCollection,
  updateCollection,
  type Collection,
} from "#/shared/lib/keysets/collections";
import { showSnackbar } from "#/shared/lib/snackbar";
import { useAppDispatch } from "#/shared/store/hooks";
import { Constants, type AppSupabaseClient } from "#types/supabase";

import * as copy from "./copy";
import { IconPicker } from "./icon-picker";
import { useCollectionSharedSnackbar } from "./use-shared-snackbar";

const bem = BEMHelper("collection-form");
const nameSchema = v.pipe(v.string(), v.trim(), v.minLength(1, copy.nameRequired));
const iconSchema = v.picklist(Constants.public.Enums.collection_icon);
const createSchema = v.object({ name: nameSchema, icon: iconSchema, shared: v.boolean() });
const editSchema = v.object({ name: nameSchema, icon: iconSchema });

interface CollectionFormProps {
  supabase: AppSupabaseClient;
  accountId: string;
  onClose: () => void;
}

export interface CreateCollectionDialogProps extends CollectionFormProps {
  /** How other people see the account, previewed before it shares a collection. */
  creator: PublicProfile;
  /** A keyset to put in the new collection. */
  keysetId?: string;
}

export interface EditCollectionDialogProps extends CollectionFormProps {
  collection: Pick<Collection, "id" | "name" | "icon">;
}

export function CreateCollectionDialog({
  supabase,
  accountId,
  creator,
  keysetId,
  onClose,
}: CreateCollectionDialogProps) {
  const dispatch = useAppDispatch();
  const { showShared } = useCollectionSharedSnackbar();
  const formId = useId();
  const form = f.useForm({
    schema: createSchema,
    initialInput: { name: "", icon: "collections_bookmark", shared: false },
  });
  const creation = useMutation({
    ...createCollection({ supabase, accountId }, keysetId),
    onError: (error) => console.error("Could not create a collection.", error),
  });

  return (
    <Dialog
      open
      closedby="closerequest"
      onCancel={(event) => {
        if (form.isSubmitting) event.preventDefault();
      }}
      onClose={onClose}
    >
      {({ close, requestClose }) => (
        <DialogContent
          title={copy.create}
          error={creation.isError ? copy.createError : undefined}
          actions={
            <>
              <Button color="text" disabled={form.isSubmitting} onClick={() => requestClose()}>
                {copy.cancel}
              </Button>
              <Button type="submit" form={formId} loading={form.isSubmitting}>
                {copy.createAction}
              </Button>
            </>
          }
        >
          <FieldRequirements marking="optional">
            <f.Form
              {...bem()}
              id={formId}
              of={form}
              onSubmit={async (collection) => {
                const { id, shareToken } = await creation.mutateAsync(collection);
                close();
                if (shareToken !== null) showShared({ id, name: collection.name, shareToken });
                else if (keysetId !== undefined)
                  dispatch(showSnackbar({ message: copy.added(collection.name) }));
              }}
            >
              <f.Field of={form} path={["name"]}>
                {(field) => (
                  <TextField
                    {...field.props}
                    variant="outlined"
                    label={copy.name}
                    supportingText={copy.nameExample}
                    required
                    disabled={form.isSubmitting}
                    value={field.input}
                    error={f.getDeepError(form, { path: ["name"] }) ?? undefined}
                  />
                )}
              </f.Field>
              <f.Field of={form} path={["icon"]}>
                {(field) => (
                  <IconPicker
                    value={field.input}
                    onValueChange={field.onChange}
                    disabled={form.isSubmitting}
                  />
                )}
              </f.Field>
              <f.Field of={form} path={["shared"]}>
                {(field) => (
                  <fieldset {...bem("visibility")} disabled={form.isSubmitting}>
                    <legend>{copy.visibility.legend}</legend>
                    <RadioButton
                      name={field.props.name}
                      value="private"
                      checked={!field.input}
                      onChange={() => field.onChange(false)}
                    >
                      {copy.visibility.private}
                    </RadioButton>
                    <RadioButton
                      name={field.props.name}
                      value="shared"
                      checked={field.input === true}
                      disabled={creator.name === null}
                      onChange={() => field.onChange(true)}
                    >
                      {copy.visibility.shared}
                    </RadioButton>
                    {creator.name === null && <p {...bem("note")}>{copy.visibility.nameNeeded}</p>}
                    <div aria-live="polite">
                      {field.input === true && (
                        <div {...bem("creator")}>
                          <p>{creatorCopy.warning}</p>
                          <CollectionCreator creator={creator} preview />
                        </div>
                      )}
                    </div>
                  </fieldset>
                )}
              </f.Field>
            </f.Form>
          </FieldRequirements>
        </DialogContent>
      )}
    </Dialog>
  );
}

export function EditCollectionDialog({
  supabase,
  accountId,
  collection,
  onClose,
}: EditCollectionDialogProps) {
  const formId = useId();
  const form = f.useForm({
    schema: editSchema,
    initialInput: { name: collection.name, icon: collection.icon },
  });
  const edit = useMutation({
    ...updateCollection({ supabase, accountId }, collection.id),
    onError: (error) => console.error("Could not save a collection.", error),
  });

  return (
    <Dialog
      open
      closedby="closerequest"
      onCancel={(event) => {
        if (form.isSubmitting) event.preventDefault();
      }}
      onClose={onClose}
    >
      {({ close, requestClose }) => (
        <DialogContent
          title={copy.edit}
          error={edit.isError ? copy.editError : undefined}
          actions={
            <>
              <Button color="text" disabled={form.isSubmitting} onClick={() => requestClose()}>
                {copy.cancel}
              </Button>
              <Button type="submit" form={formId} loading={form.isSubmitting}>
                {copy.save}
              </Button>
            </>
          }
        >
          <FieldRequirements marking="optional">
            <f.Form
              {...bem()}
              id={formId}
              of={form}
              onSubmit={(values) => edit.mutateAsync(values).then(() => close())}
            >
              <f.Field of={form} path={["name"]}>
                {(field) => (
                  <TextField
                    {...field.props}
                    variant="outlined"
                    label={copy.name}
                    required
                    disabled={form.isSubmitting}
                    value={field.input}
                    error={f.getDeepError(form, { path: ["name"] }) ?? undefined}
                  />
                )}
              </f.Field>
              <f.Field of={form} path={["icon"]}>
                {(field) => (
                  <IconPicker
                    value={field.input}
                    onValueChange={field.onChange}
                    disabled={form.isSubmitting}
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
