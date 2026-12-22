import * as f from "@formisch/react";
import { useMutation, useSuspenseQuery } from "@tanstack/react-query";
import { getRouteApi } from "@tanstack/react-router";
import { useId, useState } from "react";
import * as v from "valibot";

import * as copy from "#/routes/_signed-in/manage/data/manufacturers/-copy";
import {
  getAllManufacturers,
  saveManufacturer,
  type Manufacturer,
} from "#/routes/_signed-in/manage/data/manufacturers/-query";
import { Button } from "#/shared/components/buttons/button";
import { Fab } from "#/shared/components/buttons/fab";
import { Dialog, DialogContent } from "#/shared/components/dialog";
import { FieldRequirements } from "#/shared/components/field-requirements";
import { MdSymbol } from "#/shared/components/symbol";
import { TextField } from "#/shared/components/text-field";
import { useAppDispatch, useAppSelector } from "#/shared/store/hooks";
import { modalClosed, modalOpened, selectModalProps } from "#/shared/store/ui";
import { countryCodeToFlag, hasCountryCodeFormat } from "#/utils";

const routeApi = getRouteApi("/_signed-in/manage");
const formSchema = v.object({
  name: v.pipe(v.string(), v.trim(), v.minLength(1, copy.nameRequired)),
  country: v.pipe(
    v.string(),
    v.trim(),
    v.regex(/^(?:[A-Za-z]{2})?$/, copy.countryInvalid),
    v.toUpperCase(),
    v.transform((country) => country || null),
  ),
});

export function CreateManufacturerFab() {
  const dispatch = useAppDispatch();
  return (
    <Fab
      color="tertiary-container"
      size="medium"
      icon={<MdSymbol>add</MdSymbol>}
      tooltip={copy.create}
      onClick={() => dispatch(modalOpened("manufacturer"))}
    />
  );
}

interface ManufacturerFormProps {
  original?: Manufacturer;
  onClose?: () => void;
}

function ManufacturerForm({ original, onClose }: ManufacturerFormProps) {
  const { supabase } = routeApi.useRouteContext();
  const dispatch = useAppDispatch();
  const formId = useId();
  const form = f.useForm({
    schema: formSchema,
    initialInput: { name: original?.name ?? "", country: original?.country ?? "" },
  });
  const mutation = useMutation({
    ...saveManufacturer(supabase, original?.name),
    onError: (error) => console.error("Could not save manufacturer", error),
  });

  return (
    <Dialog
      open
      closedby="closerequest"
      onCancel={(event) => {
        if (form.isSubmitting) event.preventDefault();
      }}
      onClose={() => {
        dispatch(modalClosed("manufacturer"));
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
              onSubmit={(manufacturer) => mutation.mutateAsync(manufacturer).then(() => close())}
            >
              <f.Field of={form} path={["name"]}>
                {(field) => (
                  <TextField
                    {...field.props}
                    variant="outlined"
                    leadingIcon={<MdSymbol>factory</MdSymbol>}
                    label={copy.nameLabel}
                    required
                    disabled={form.isSubmitting}
                    value={field.input}
                    error={f.getDeepError(form, { path: ["name"] }) ?? undefined}
                  />
                )}
              </f.Field>
              <f.Field of={form} path={["country"]}>
                {(field) => {
                  const countryCode = field.input?.trim() ?? "";
                  const flag = hasCountryCodeFormat(countryCode)
                    ? countryCodeToFlag(countryCode)
                    : undefined;
                  return (
                    <TextField
                      {...field.props}
                      variant="outlined"
                      leadingIcon={<MdSymbol>public</MdSymbol>}
                      label={copy.country}
                      supportingText={copy.countryHint}
                      disabled={form.isSubmitting}
                      value={field.input}
                      error={f.getDeepError(form, { path: ["country"] }) ?? undefined}
                      autoCapitalize="characters"
                      spellCheck={false}
                      trailingIcon={
                        flag && (
                          <span className="data-management-country-flag" aria-hidden="true">
                            {flag}
                          </span>
                        )
                      }
                    />
                  );
                }}
              </f.Field>
            </f.Form>
          </FieldRequirements>
        </DialogContent>
      )}
    </Dialog>
  );
}

interface SelectedManufacturerDialogProps {
  name: string;
  onClose?: () => void;
}

function SelectedManufacturerDialog({ name, onClose }: SelectedManufacturerDialogProps) {
  const { supabase } = routeApi.useRouteContext();
  const dispatch = useAppDispatch();
  const { data } = useSuspenseQuery(getAllManufacturers(supabase));
  const [manufacturer] = useState(() => data.find((item) => item.name === name));
  if (manufacturer) return <ManufacturerForm original={manufacturer} onClose={onClose} />;

  return (
    <Dialog
      open
      closedby="closerequest"
      onClose={() => {
        dispatch(modalClosed("manufacturer"));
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

interface ManufacturerDialogsProps {
  /** Called after either dialog closes, such as to return focus to the control that opened it. */
  onClose?: () => void;
}

export function ManufacturerDialogs({ onClose }: ManufacturerDialogsProps) {
  const selected = useAppSelector((state) => selectModalProps(state, "manufacturer"));
  if (!selected) return null;
  return selected.name === undefined ? (
    <ManufacturerForm onClose={onClose} />
  ) : (
    <SelectedManufacturerDialog key={selected.name} name={selected.name} onClose={onClose} />
  );
}
