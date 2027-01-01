import * as f from "@formisch/react";
import { useMutation } from "@tanstack/react-query";
import { getRouteApi } from "@tanstack/react-router";
import * as v from "valibot";

import { CountryField } from "#/routes/_signed-in/manage/data/-components/country-field";
import { countryCodeSchema } from "#/routes/_signed-in/manage/data/-components/country-field/schema";
import { DataDialogs } from "#/routes/_signed-in/manage/data/-components/dialogs";
import { DataFormDialog } from "#/routes/_signed-in/manage/data/-components/form-dialog";
import * as dataCopy from "#/routes/_signed-in/manage/data/-copy";
import * as copy from "#/routes/_signed-in/manage/data/vendors/-copy";
import {
  getAllVendors,
  saveVendor,
  type Vendor,
} from "#/routes/_signed-in/manage/data/vendors/-query";
import { MdSymbol } from "#/shared/components/symbol";
import { TextField } from "#/shared/components/text-field";

const routeApi = getRouteApi("/_signed-in/manage");
const formSchema = v.object({
  name: v.pipe(v.string(), v.trim(), v.minLength(1, dataCopy.nameRequired)),
  country: countryCodeSchema,
});

interface VendorFormProps {
  original?: Vendor;
  onClose: () => void;
}

function VendorForm({ original, onClose }: VendorFormProps) {
  const { supabase } = routeApi.useRouteContext();
  const form = f.useForm({
    schema: formSchema,
    initialInput: { name: original?.name ?? "", country: original?.country ?? "" },
  });
  const mutation = useMutation({
    ...saveVendor(supabase, original?.name),
    onError: (error) => console.error("Could not save vendor", error),
  });

  return (
    <DataFormDialog
      form={form}
      submitting={form.isSubmitting}
      editing={original !== undefined}
      copy={copy}
      failed={mutation.isError}
      onSubmit={(vendor) => mutation.mutateAsync(vendor)}
      onClose={onClose}
    >
      <f.Field of={form} path={["name"]}>
        {(field) => (
          <TextField
            {...field.props}
            variant="outlined"
            leadingIcon={<MdSymbol>store</MdSymbol>}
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

interface VendorDialogsProps {
  onClose?: () => void;
}

export function VendorDialogs({ onClose }: VendorDialogsProps) {
  const { supabase } = routeApi.useRouteContext();
  return (
    <DataDialogs
      modal="vendor"
      query={getAllVendors(supabase)}
      find={(vendors, name) => vendors.find((vendor) => vendor.name === name)}
      copy={copy}
      onClose={onClose}
    >
      {(original, close) => <VendorForm original={original} onClose={close} />}
    </DataDialogs>
  );
}
