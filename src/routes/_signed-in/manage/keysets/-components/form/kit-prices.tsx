import * as f from "@formisch/react";
import { useId, useRef } from "react";

import { kitPriceSchema, listingReference } from "#/routes/_signed-in/manage/keysets/-constants";
import type { keysetFormSchema } from "#/routes/_signed-in/manage/keysets/-constants";
import { Button } from "#/shared/components/buttons/button";
import { IconButton } from "#/shared/components/buttons/icon-button";
import { Dialog, DialogContent } from "#/shared/components/dialog";
import { FieldRequirements } from "#/shared/components/field-requirements";
import { List, ListItem } from "#/shared/components/list";
import { MdSymbol } from "#/shared/components/symbol";
import { AutocompleteField, TextField } from "#/shared/components/text-field";

import * as copy from "./copy";

type KeysetFormStore = f.FormStore<typeof keysetFormSchema>;

interface KitPricesProps {
  form: KeysetFormStore;
  onEdit: (index: number | "new") => void;
}

export function KitPrices({ form, onEdit }: KitPricesProps) {
  const addRef = useRef<HTMLButtonElement>(null);
  const fieldArray = f.useFieldArray(form, { path: ["kit_prices"] });
  const prices = f.useField(form, { path: ["kit_prices"] }).input ?? [];
  const listings = f.useField(form, { path: ["listings"] }).input ?? [];

  return (
    <section className="keyset-form__section" aria-label={copy.fields.kitPrices}>
      <h2 className="keyset-form__section-label">{copy.fields.kitPrices}</h2>
      {fieldArray.items.length > 0 && (
        <List aria-label={copy.fields.kitPrices}>
          {fieldArray.items.map((id, index) => {
            const price = prices[index];
            if (!price?.name) throw new Error("Kit price is missing its name.");
            const listing = listings.find(
              (item) => item && listingReference(item) === price.listing_ref,
            );
            return (
              <ListItem
                key={id}
                leading={<MdSymbol>payments</MdSymbol>}
                supporting={[`${price.currency} ${price.amount}`, listing?.vendor_name]
                  .filter(Boolean)
                  .join(" · ")}
                trailing={
                  <>
                    <IconButton
                      color="standard"
                      tooltip={copy.fields.editNamedKitPrice(price.name)}
                      icon={<MdSymbol>edit</MdSymbol>}
                      disabled={form.isSubmitting}
                      onClick={() => onEdit(index)}
                    />
                    <IconButton
                      color="standard"
                      tooltip={copy.fields.deleteKitPrice(price.name)}
                      icon={<MdSymbol>delete</MdSymbol>}
                      disabled={form.isSubmitting}
                      onClick={() => {
                        f.remove(form, { path: ["kit_prices"], at: index });
                        queueMicrotask(() => addRef.current?.focus());
                      }}
                    />
                  </>
                }
              >
                {price.name}
              </ListItem>
            );
          })}
        </List>
      )}
      <Button
        ref={addRef}
        color="text"
        icon={<MdSymbol>add</MdSymbol>}
        disabled={form.isSubmitting}
        onClick={() => onEdit("new")}
      >
        {copy.fields.addKitPrice}
      </Button>
    </section>
  );
}

interface KitPriceDialogProps {
  form: KeysetFormStore;
  index: number | "new";
  onClose: () => void;
}

export function KitPriceDialog({ form, index, onClose }: KitPriceDialogProps) {
  const formId = useId();
  const prices = f.getInput(form, { path: ["kit_prices"] }) ?? [];
  const listings = f.getInput(form, { path: ["listings"] }) ?? [];
  const initialInput = index === "new" ? undefined : prices[index];
  if (index !== "new" && !initialInput) throw new Error("Kit price is missing.");
  const options = listings.map((listing, position) => {
    if (!listing?.vendor_name) throw new Error("Listing is missing its vendor.");
    const region = listing.regions?.join(", ");
    const label = [listing.vendor_name, region, `#${position + 1}`].filter(Boolean).join(" · ");
    return { value: listingReference(listing), label };
  });
  const draft = f.useForm({
    schema: kitPriceSchema,
    initialInput: {
      id: initialInput?.id,
      listing_ref: initialInput?.listing_ref ?? null,
      name: initialInput?.name ?? "",
      amount: initialInput?.amount ?? "",
      currency: initialInput?.currency ?? "",
    },
  });

  return (
    <Dialog open closedby="closerequest" onClose={onClose}>
      {({ close, requestClose }) => (
        <DialogContent
          title={index === "new" ? copy.fields.addKitPrice : copy.fields.editKitPrice}
          actions={
            <>
              <Button color="text" onClick={() => requestClose()}>
                {copy.fields.cancel}
              </Button>
              <Button type="submit" form={formId}>
                {copy.fields.saveKitPrice}
              </Button>
            </>
          }
        >
          <FieldRequirements marking="optional">
            <f.Form
              id={formId}
              className="keyset-form__kit-price-dialog"
              of={draft}
              onSubmit={(output) => {
                const duplicate = prices.some(
                  (price, priceIndex) =>
                    priceIndex !== index &&
                    price?.listing_ref === output.listing_ref &&
                    price?.name?.trim() === output.name &&
                    price?.currency?.trim().toUpperCase() === output.currency,
                );
                if (duplicate) {
                  f.setErrors(draft, { path: ["name"], errors: [copy.duplicateKitPrice] });
                  return;
                }
                if (index === "new") {
                  f.insert(form, { path: ["kit_prices"], initialInput: output });
                } else {
                  f.setInput(form, { path: ["kit_prices", index], input: output });
                }
                close();
              }}
            >
              <f.Field of={draft} path={["name"]}>
                {(field) => (
                  <TextField
                    variant="outlined"
                    {...field.props}
                    label={copy.fields.kitName}
                    value={field.input}
                    required
                    error={f.getDeepError(draft, { path: ["name"] }) ?? undefined}
                  />
                )}
              </f.Field>
              <div className="keyset-form__kit-price-amount">
                <f.Field of={draft} path={["amount"]}>
                  {(field) => (
                    <TextField
                      variant="outlined"
                      label={copy.fields.kitAmount}
                      connectedEdges={["inline-end"]}
                      name={field.props.name}
                      ref={field.props.ref}
                      inputMode="decimal"
                      value={String(field.input ?? "")}
                      onChange={(event) => field.onChange(event.currentTarget.value)}
                      required
                      error={f.getDeepError(draft, { path: ["amount"] }) ?? undefined}
                    />
                  )}
                </f.Field>
                <f.Field of={draft} path={["currency"]}>
                  {(field) => (
                    <TextField
                      variant="outlined"
                      {...field.props}
                      label={copy.fields.kitCurrency}
                      connectedEdges={["inline-start"]}
                      supportingText={copy.fields.kitCurrencyExample}
                      value={field.input}
                      required
                      error={f.getDeepError(draft, { path: ["currency"] }) ?? undefined}
                    />
                  )}
                </f.Field>
              </div>
              <f.Field of={draft} path={["listing_ref"]}>
                {(field) => (
                  <AutocompleteField
                    variant="outlined"
                    label={copy.fields.listing}
                    ref={field.props.ref}
                    options={options}
                    value={field.input ?? ""}
                    onValueChange={(value) => field.onChange(value || null)}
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
