import * as f from "@formisch/react";
import { useMutation } from "@tanstack/react-query";
import { getRouteApi } from "@tanstack/react-router";
import * as v from "valibot";

import { CountryField } from "#/routes/_signed-in/manage/data/-components/country-field";
import { countryCodeSchema } from "#/routes/_signed-in/manage/data/-components/country-field/schema";
import { DataDialogs } from "#/routes/_signed-in/manage/data/-components/dialogs";
import { DataFormDialog } from "#/routes/_signed-in/manage/data/-components/form-dialog";
import * as dataCopy from "#/routes/_signed-in/manage/data/-copy";
import * as copy from "#/routes/_signed-in/manage/data/manufacturers/-copy";
import {
  getAllManufacturers,
  saveManufacturer,
  type Manufacturer,
} from "#/routes/_signed-in/manage/data/manufacturers/-query";
import { MdSymbol } from "#/shared/components/symbol";
import { TextField } from "#/shared/components/text-field";

const routeApi = getRouteApi("/_signed-in/manage");
const formSchema = v.object({
  name: v.pipe(v.string(), v.trim(), v.minLength(1, dataCopy.nameRequired)),
  country: countryCodeSchema,
});

interface ManufacturerFormProps {
  original?: Manufacturer;
  onClose: () => void;
}

function ManufacturerForm({ original, onClose }: ManufacturerFormProps) {
  const { supabase } = routeApi.useRouteContext();
  const form = f.useForm({
    schema: formSchema,
    initialInput: { name: original?.name ?? "", country: original?.country ?? "" },
  });
  const mutation = useMutation({
    ...saveManufacturer(supabase, original?.name),
    onError: (error) => console.error("Could not save manufacturer", error),
  });

  return (
    <DataFormDialog
      form={form}
      submitting={form.isSubmitting}
      editing={original !== undefined}
      copy={copy}
      failed={mutation.isError}
      onSubmit={(manufacturer) => mutation.mutateAsync(manufacturer)}
      onClose={onClose}
    >
      <f.Field of={form} path={["name"]}>
        {(field) => (
          <TextField
            {...field.props}
            variant="outlined"
            leadingIcon={<MdSymbol>factory</MdSymbol>}
            label={dataCopy.nameLabel}
            required
            disabled={form.isSubmitting}
            value={field.input}
            error={f.getDeepError(form, { path: ["name"] }) ?? undefined}
          />
        )}
      </f.Field>
      <f.Field of={form} path={["country"]}>
        {(field) => (
          <CountryField
            {...field.props}
            disabled={form.isSubmitting}
            value={field.input}
            error={f.getDeepError(form, { path: ["country"] }) ?? undefined}
          />
        )}
      </f.Field>
    </DataFormDialog>
  );
}

interface ManufacturerDialogsProps {
  onClose?: () => void;
}

export function ManufacturerDialogs({ onClose }: ManufacturerDialogsProps) {
  const { supabase } = routeApi.useRouteContext();
  return (
    <DataDialogs
      modal="manufacturer"
      query={getAllManufacturers(supabase)}
      find={(manufacturers, name) =>
        manufacturers.find((manufacturer) => manufacturer.name === name)
      }
      copy={copy}
      onClose={onClose}
    >
      {(original, close) => <ManufacturerForm original={original} onClose={close} />}
    </DataDialogs>
  );
}
