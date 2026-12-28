import * as f from "@formisch/react";
import { useId, useRef, useState, type Ref } from "react";

import { listingReference, listingSchema } from "#/routes/_signed-in/manage/keysets/-constants";
import type { keysetFormSchema } from "#/routes/_signed-in/manage/keysets/-constants";
import { Button } from "#/shared/components/buttons/button";
import { IconButton } from "#/shared/components/buttons/icon-button";
import { ResponsiveDatePicker } from "#/shared/components/date-time-pickers/date-picker";
import { PrecisionDatePicker } from "#/shared/components/date-time-pickers/precision-date-picker";
import { Dialog, DialogContent } from "#/shared/components/dialog";
import { FieldRequirements, RequiredFieldsKey } from "#/shared/components/field-requirements";
import { List, ListItem } from "#/shared/components/list";
import { MdSymbol } from "#/shared/components/symbol";
import { AutocompleteField, TextField } from "#/shared/components/text-field";
import type { AutocompleteFieldOption } from "#/shared/components/text-field/autocomplete-field";

import * as copy from "./copy";
import { dateDraftClass, reportInvalidDateDraft } from "./date-validation";

type KeysetFormStore = f.FormStore<typeof keysetFormSchema>;

interface ListingsProps {
  form: KeysetFormStore;
  onEdit: (index: number | "new") => void;
  onAddVendor: () => void;
  addVendorRef: Ref<HTMLButtonElement>;
  onAddRegion: () => void;
  addRegionRef: Ref<HTMLButtonElement>;
}

export function Listings({
  form,
  onEdit,
  onAddVendor,
  addVendorRef,
  onAddRegion,
  addRegionRef,
}: ListingsProps) {
  const addRef = useRef<HTMLButtonElement>(null);
  const [conflictReference, setConflictReference] = useState<string | null>(null);
  const fieldArray = f.useFieldArray(form, { path: ["listings"] });
  const listings = f.useField(form, { path: ["listings"] }).input ?? [];
  const prices = f.useField(form, { path: ["kit_prices"] }).input ?? [];
  const hasConflict = (reference: string) =>
    prices.some(
      (price) =>
        price?.listing_ref === reference &&
        prices.some(
          (other) =>
            other?.listing_ref === null &&
            price.name?.trim() === other.name?.trim() &&
            price.currency?.trim().toUpperCase() === other.currency?.trim().toUpperCase(),
        ),
    );

  return (
    <section className="keyset-form__section" aria-label={copy.fields.listings}>
      <h2 className="keyset-form__section-label">{copy.fields.listings}</h2>
      {fieldArray.items.length > 0 && (
        <List aria-label={copy.fields.listings}>
          {fieldArray.items.map((id, index) => {
            const listing = listings[index];
            if (!listing || listing.vendor_name === undefined)
              throw new Error("Listing is missing its vendor.");
            return (
              <ListItem
                key={id}
                leading={<MdSymbol>storefront</MdSymbol>}
                supporting={listing.regions?.join(", ")}
                trailing={
                  <>
                    <IconButton
                      color="standard"
                      tooltip={copy.fields.editNamedListing(listing.vendor_name)}
                      icon={<MdSymbol>edit</MdSymbol>}
                      disabled={form.isSubmitting}
                      onClick={() => onEdit(index)}
                    />
                    <IconButton
                      color="standard"
                      tooltip={copy.fields.deleteListing(listing.vendor_name)}
                      icon={<MdSymbol>delete</MdSymbol>}
                      disabled={form.isSubmitting}
                      onClick={() => {
                        const reference = listingReference(listing);
                        if (hasConflict(reference)) {
                          setConflictReference(reference);
                          return;
                        }
                        prices.forEach((price, priceIndex) => {
                          if (price?.listing_ref === reference) {
                            f.setInput(form, {
                              path: ["kit_prices", priceIndex, "listing_ref"],
                              input: null,
                            });
                          }
                        });
                        f.remove(form, { path: ["listings"], at: index });
                        setConflictReference(null);
                        queueMicrotask(() => addRef.current?.focus());
                      }}
                    />
                  </>
                }
              >
                {listing.vendor_name}
              </ListItem>
            );
          })}
        </List>
      )}
      {conflictReference !== null && hasConflict(conflictReference) && (
        <p role="alert">{copy.listingPriceConflict}</p>
      )}
      <div className="keyset-form__listing-actions">
        <Button
          ref={addRef}
          color="text"
          icon={<MdSymbol>add</MdSymbol>}
          disabled={form.isSubmitting}
          onClick={() => onEdit("new")}
        >
          {copy.fields.addListing}
        </Button>
        <Button
          ref={addVendorRef}
          color="text"
          icon={<MdSymbol>add</MdSymbol>}
          disabled={form.isSubmitting}
          onClick={onAddVendor}
        >
          {copy.fields.addVendor}
        </Button>
        <Button
          ref={addRegionRef}
          color="text"
          icon={<MdSymbol>add</MdSymbol>}
          disabled={form.isSubmitting}
          onClick={onAddRegion}
        >
          {copy.fields.addRegion}
        </Button>
      </div>
    </section>
  );
}

interface ListingDialogProps {
  form: KeysetFormStore;
  index: number | "new";
  vendors: ReadonlyArray<AutocompleteFieldOption>;
  regions: ReadonlyArray<AutocompleteFieldOption>;
  onClose: () => void;
}

export function ListingDialog({ form, index, vendors, regions, onClose }: ListingDialogProps) {
  const formId = useId();
  const listings = f.getInput(form, { path: ["listings"] }) ?? [];
  const initialInput = index === "new" ? undefined : listings[index];
  if (index !== "new" && !initialInput) throw new Error("Listing is missing.");
  const draft = f.useForm({
    schema: listingSchema,
    initialInput: {
      listing_id: initialInput?.listing_id,
      draft_id: initialInput?.draft_id,
      vendor_name: initialInput?.vendor_name ?? "",
      regions: initialInput?.regions ?? null,
      url: initialInput?.url ?? null,
      gb_end: initialInput?.gb_end ?? null,
      eta: initialInput?.eta ?? null,
      eta_precision: initialInput?.eta_precision ?? "day",
      ship_date: initialInput?.ship_date ?? null,
      ship_date_precision: initialInput?.ship_date_precision ?? "day",
    },
  });

  return (
    <Dialog open className="keyset-form__listing-modal" closedby="closerequest" onClose={onClose}>
      {({ close, requestClose }) => (
        <DialogContent
          title={index === "new" ? copy.fields.addListing : copy.fields.editListing}
          actions={
            <>
              <Button color="text" onClick={() => requestClose()}>
                {copy.fields.cancel}
              </Button>
              <Button type="submit" form={formId}>
                {copy.fields.saveListing}
              </Button>
            </>
          }
        >
          <FieldRequirements marking="asterisk">
            <f.Form
              id={formId}
              className="keyset-form__listing-dialog"
              of={draft}
              onSubmitCapture={(event) => {
                if (reportInvalidDateDraft(event.currentTarget)) {
                  event.preventDefault();
                  event.stopPropagation();
                }
              }}
              onSubmit={(output) => {
                if (index === "new") {
                  f.insert(form, {
                    path: ["listings"],
                    initialInput: { ...output, draft_id: crypto.randomUUID() },
                  });
                } else {
                  f.setInput(form, { path: ["listings", index], input: output });
                }
                close();
              }}
            >
              <RequiredFieldsKey />
              <f.Field of={draft} path={["vendor_name"]}>
                {(field) => (
                  <AutocompleteField
                    variant="outlined"
                    label={copy.fields.vendor}
                    ref={field.props.ref}
                    options={
                      field.input && !vendors.some((option) => option.value === field.input)
                        ? [...vendors, { value: field.input, label: field.input }]
                        : vendors
                    }
                    value={field.input ?? ""}
                    onValueChange={field.onChange}
                    required
                    error={f.getDeepError(draft, { path: ["vendor_name"] }) ?? undefined}
                  />
                )}
              </f.Field>
              <f.Field of={draft} path={["regions"]}>
                {(field) => {
                  const missing = (field.input ?? []).filter(
                    (name) => !regions.some((option) => option.value === name),
                  );
                  return (
                    <AutocompleteField
                      variant="outlined"
                      label={copy.fields.regions}
                      ref={field.props.ref}
                      options={[
                        ...regions,
                        // Another editor may have renamed or deleted a selected region. Keep it
                        // listed so that it can be deselected.
                        ...missing.map((name) => ({ value: name, label: name })),
                      ]}
                      value={field.input ?? []}
                      onValueChange={(values) => field.onChange([...values])}
                      multiple
                      error={missing.length ? copy.missingRegions(missing) : undefined}
                    />
                  );
                }}
              </f.Field>
              <f.Field of={draft} path={["url"]}>
                {(field) => (
                  <TextField
                    variant="outlined"
                    {...field.props}
                    label={copy.fields.listingUrl}
                    type="url"
                    value={field.input ?? ""}
                    error={f.getDeepError(draft, { path: ["url"] }) ?? undefined}
                  />
                )}
              </f.Field>
              <f.Field of={draft} path={["gb_end"]}>
                {(field) => (
                  <ResponsiveDatePicker
                    textFieldVariant="outlined"
                    className={dateDraftClass}
                    label={copy.fields.gbEnd}
                    ref={field.props.ref}
                    value={field.input ?? null}
                    onValueChange={field.onChange}
                    error={f.getDeepError(draft, { path: ["gb_end"] }) ?? undefined}
                  />
                )}
              </f.Field>
              <f.Field of={draft} path={["eta"]}>
                {(date) => (
                  <f.Field of={draft} path={["eta_precision"]}>
                    {(precision) => (
                      <PrecisionDatePicker
                        textFieldVariant="outlined"
                        className={dateDraftClass}
                        label={copy.fields.eta}
                        ref={date.props.ref}
                        value={date.input ?? null}
                        onValueChange={date.onChange}
                        precision={precision.input ?? "day"}
                        onPrecisionChange={precision.onChange}
                        error={f.getDeepError(draft, { path: ["eta"] }) ?? undefined}
                      />
                    )}
                  </f.Field>
                )}
              </f.Field>
              <f.Field of={draft} path={["ship_date"]}>
                {(date) => (
                  <f.Field of={draft} path={["ship_date_precision"]}>
                    {(precision) => (
                      <PrecisionDatePicker
                        textFieldVariant="outlined"
                        className={dateDraftClass}
                        label={copy.fields.shipDate}
                        ref={date.props.ref}
                        value={date.input ?? null}
                        onValueChange={date.onChange}
                        precision={precision.input ?? "day"}
                        onPrecisionChange={precision.onChange}
                        error={f.getDeepError(draft, { path: ["ship_date"] }) ?? undefined}
                      />
                    )}
                  </f.Field>
                )}
              </f.Field>
            </f.Form>
          </FieldRequirements>
        </DialogContent>
      )}
    </Dialog>
  );
}
