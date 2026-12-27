import * as f from "@formisch/react";
import { useRef, useState, type Ref } from "react";

import type { Colour } from "#/routes/_signed-in/manage/data/colours/-query";
import type { keysetFormSchema } from "#/routes/_signed-in/manage/keysets/-constants";
import { Button } from "#/shared/components/buttons/button";
import { IconButton } from "#/shared/components/buttons/icon-button";
import { Dialog, DialogContent } from "#/shared/components/dialog";
import { List, ListItem } from "#/shared/components/list";
import { MdSymbol } from "#/shared/components/symbol";
import { AutocompleteField } from "#/shared/components/text-field";

import * as copy from "./copy";

type KeysetFormStore = f.FormStore<typeof keysetFormSchema>;

interface ColoursProps {
  form: KeysetFormStore;
  catalogue: ReadonlyArray<Colour>;
  onAddColour: () => void;
  onCreateColour: () => void;
  onAddSystem: () => void;
  createColourRef: Ref<HTMLButtonElement>;
  addSystemRef: Ref<HTMLButtonElement>;
}

export function Colours({
  form,
  catalogue,
  onAddColour,
  onCreateColour,
  onAddSystem,
  createColourRef,
  addSystemRef,
}: ColoursProps) {
  const addRef = useRef<HTMLButtonElement>(null);
  const fieldArray = f.useFieldArray(form, { path: ["keyset_colors"] });
  const colours = f.useField(form, { path: ["keyset_colors"] }).input ?? [];

  function paletteSelector(role: "is_primary" | "is_accent", label: string) {
    const options = colours.map((colour) => {
      if (!colour?.system_name || !colour.color_code)
        throw new Error("Colour assignment is missing its identity.");
      const match = catalogue.find(
        (item) => item.system_name === colour.system_name && item.code === colour.color_code,
      );
      return {
        value: JSON.stringify([colour.system_name, colour.color_code]),
        label: `${colour.system_name} ${colour.color_code}`,
        icon: match?.hex ? (
          <span
            className="data-management-colour-swatch"
            style={{ backgroundColor: match.hex }}
            aria-hidden="true"
          />
        ) : undefined,
        disabled: !match?.hex && !colour[role],
      };
    });
    const current = colours.find((colour) => colour?.[role]);
    const value = current ? JSON.stringify([current.system_name, current.color_code]) : "none";
    const selectedOption = options.find((option) => option.value === value);
    return (
      <AutocompleteField
        label={label}
        supportingText={copy.fields.paletteColourHelp}
        leadingIcon={selectedOption?.icon}
        options={[{ value: "none", label: copy.fields.noPaletteColour }, ...options]}
        value={value}
        disabled={form.isSubmitting}
        onValueChange={(selected) => {
          const updated = colours.map((colour) => {
            if (
              !colour?.system_name ||
              !colour.color_code ||
              colour.is_primary === undefined ||
              colour.is_accent === undefined
            )
              throw new Error("Colour assignment is incomplete.");
            const identity = JSON.stringify([colour.system_name, colour.color_code]);
            return {
              system_name: colour.system_name,
              color_code: colour.color_code,
              is_primary: role === "is_primary" ? identity === selected : colour.is_primary,
              is_accent: role === "is_accent" ? identity === selected : colour.is_accent,
            };
          });
          f.setInput(form, { path: ["keyset_colors"], input: updated });
        }}
      />
    );
  }

  return (
    <section className="keyset-form__section" aria-label={copy.fields.colours}>
      <h2 className="keyset-form__section-label">{copy.fields.colours}</h2>
      {fieldArray.items.length > 0 && (
        <List aria-label={copy.fields.colours}>
          {fieldArray.items.map((id, index) => {
            const colour = colours[index];
            if (!colour?.system_name || !colour.color_code)
              throw new Error("Colour assignment is missing its identity.");
            const hex = catalogue.find(
              (item) => item.system_name === colour.system_name && item.code === colour.color_code,
            )?.hex;
            return (
              <ListItem
                key={id}
                leading={
                  hex ? (
                    <span
                      className="data-management-colour-swatch"
                      style={{ backgroundColor: hex }}
                      aria-hidden="true"
                    />
                  ) : (
                    <MdSymbol>palette</MdSymbol>
                  )
                }
                supporting={colour.system_name}
                trailing={
                  <IconButton
                    color="standard"
                    tooltip={copy.fields.removeColour(colour.system_name, colour.color_code)}
                    icon={<MdSymbol>delete</MdSymbol>}
                    disabled={form.isSubmitting}
                    onClick={() => {
                      f.remove(form, { path: ["keyset_colors"], at: index });
                      queueMicrotask(() => addRef.current?.focus());
                    }}
                  />
                }
              >
                {colour.color_code}
              </ListItem>
            );
          })}
        </List>
      )}
      {colours.length > 0 && (
        <div className="keyset-form__palette-fields">
          {paletteSelector("is_primary", copy.fields.primaryColour)}
          {paletteSelector("is_accent", copy.fields.accentColour)}
        </div>
      )}
      <div className="keyset-form__listing-actions">
        <Button
          ref={addRef}
          color="text"
          icon={<MdSymbol>add</MdSymbol>}
          disabled={form.isSubmitting}
          onClick={onAddColour}
        >
          {copy.fields.addColour}
        </Button>
        <Button
          ref={createColourRef}
          color="text"
          icon={<MdSymbol>add</MdSymbol>}
          disabled={form.isSubmitting}
          onClick={onCreateColour}
        >
          {copy.fields.createColour}
        </Button>
        <Button
          ref={addSystemRef}
          color="text"
          icon={<MdSymbol>add</MdSymbol>}
          disabled={form.isSubmitting}
          onClick={onAddSystem}
        >
          {copy.fields.addColourSystem}
        </Button>
      </div>
    </section>
  );
}

interface ColourDialogProps {
  form: KeysetFormStore;
  colours: ReadonlyArray<Colour>;
  onClose: () => void;
}

export function ColourDialog({ form, colours, onClose }: ColourDialogProps) {
  const [selected, setSelected] = useState("");
  const assigned = f.getInput(form, { path: ["keyset_colors"] }) ?? [];
  const available = colours.filter(
    (colour) =>
      !assigned.some(
        (item) => item?.system_name === colour.system_name && item.color_code === colour.code,
      ),
  );
  const options = available.map((colour) => ({
    value: JSON.stringify([colour.system_name, colour.code]),
    label: `${colour.system_name} ${colour.code}`,
  }));
  const selectedColour = available.find(
    (colour) => JSON.stringify([colour.system_name, colour.code]) === selected,
  );

  return (
    <Dialog open closedby="closerequest" onClose={onClose}>
      {({ close, requestClose }) => (
        <DialogContent
          title={copy.fields.addColour}
          actions={
            <>
              <Button color="text" onClick={() => requestClose()}>
                {copy.fields.cancel}
              </Button>
              <Button
                disabled={!selectedColour}
                onClick={() => {
                  if (!selectedColour) return;
                  f.insert(form, {
                    path: ["keyset_colors"],
                    initialInput: {
                      system_name: selectedColour.system_name,
                      color_code: selectedColour.code,
                      is_primary: false,
                      is_accent: false,
                    },
                  });
                  close();
                }}
              >
                {copy.fields.addColour}
              </Button>
            </>
          }
        >
          <AutocompleteField
            variant="outlined"
            label={copy.fields.colour}
            options={options}
            value={selected}
            onValueChange={setSelected}
          />
        </DialogContent>
      )}
    </Dialog>
  );
}
