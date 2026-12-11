import * as f from "@formisch/react";
import { useMutation, useSuspenseQuery } from "@tanstack/react-query";
import { getRouteApi } from "@tanstack/react-router";
import { useEffect, useId, useState } from "react";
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
import { MdSymbol } from "#/shared/components/symbol";
import { TextField } from "#/shared/components/text-field";
import { useAppDispatch, useAppSelector } from "#/shared/store/hooks";
import { modalClosed, modalOpened, selectModalOpen, selectModalProps } from "#/shared/store/ui";
import { countryCodeToFlag, hasCountryCodeFormat } from "#/utils";

const routeApi = getRouteApi("/_signed-in/manage/data/manufacturers/");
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
      tooltipAsLabel
      onClick={() => dispatch(modalOpened("createManufacturer"))}
    />
  );
}

interface ManufacturerFormProps {
  original?: Manufacturer;
}

function ManufacturerForm({ original }: ManufacturerFormProps) {
  const { supabase } = routeApi.useRouteContext();
  const dispatch = useAppDispatch();
  const formId = useId();
  const modal = original === undefined ? "createManufacturer" : "updateManufacturer";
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
            onSubmit={(manufacturer) => mutation.mutateAsync(manufacturer).then(() => close())}
          >
            <f.Field of={form} path={["name"]}>
              {(field) => (
                <TextField
                  {...field.props}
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
        </DialogContent>
      )}
    </Dialog>
  );
}

function SelectedManufacturerDialog({ name }: { name: string }) {
  const { supabase } = routeApi.useRouteContext();
  const dispatch = useAppDispatch();
  const { data } = useSuspenseQuery(getAllManufacturers(supabase));
  const [manufacturer] = useState(() => data.find((item) => item.name === name));
  if (manufacturer) return <ManufacturerForm original={manufacturer} />;

  return (
    <Dialog
      open
      closedby="closerequest"
      onClose={() => dispatch(modalClosed("updateManufacturer"))}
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

export function ManufacturerDialogs() {
  const dispatch = useAppDispatch();
  const createOpen = useAppSelector((state) => selectModalOpen(state, "createManufacturer"));
  const selected = useAppSelector((state) => selectModalProps(state, "updateManufacturer"));
  useEffect(
    () => () => {
      dispatch(modalClosed("createManufacturer"));
      dispatch(modalClosed("updateManufacturer"));
    },
    [dispatch],
  );
  return (
    <>
      {createOpen && <ManufacturerForm />}
      {selected && <SelectedManufacturerDialog key={selected.name} name={selected.name} />}
    </>
  );
}
