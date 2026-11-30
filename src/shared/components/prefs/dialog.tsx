import { useId, useState } from "react";
import BEMHelper from "react-bem-helper";

import { Button } from "#/shared/components/buttons/button";
import { ButtonGroup } from "#/shared/components/buttons/button-group";
import { IconButton } from "#/shared/components/buttons/icon-button";
import { Dialog, DialogContent } from "#/shared/components/dialog";
import { MdSymbol } from "#/shared/components/symbol";
import { AutocompleteField, type AutocompleteFieldOption } from "#/shared/components/text-field";
import {
  contrastPreference,
  densityPreference,
  themePreference,
} from "#/shared/constants/preferences";

import { useContrast, useDensity, useTheme } from "./context";
import * as copy from "./copy";

const preferencesBem = BEMHelper("preferences-dialog");

function createOptions<Value extends string>(
  values: ReadonlyArray<Value>,
  optionCopy: Record<NoInfer<Value>, copy.PreferenceOptionCopy>,
): Array<AutocompleteFieldOption<Value>> {
  return values.map((value) => {
    const { label, icon } = optionCopy[value];
    return { value, label, icon: <MdSymbol>{icon}</MdSymbol> };
  });
}

const themeOptions = createOptions(themePreference.schema.options, copy.theme.options);
const contrastOptions = createOptions(contrastPreference.schema.options, copy.contrast.options);
const densityOptions = createOptions(densityPreference.schema.options, copy.density.options);

interface PreferencePickerProps<Value extends string> {
  label: string;
  options: ReadonlyArray<AutocompleteFieldOption<Value>>;
  value: NoInfer<Value>;
  onChange: (value: NoInfer<Value>) => void;
}

function PreferencePicker<Value extends string>({
  label,
  options,
  value,
  onChange,
}: PreferencePickerProps<Value>) {
  const labelId = useId();
  const selectedOption = options.find((option) => option.value === value);

  function select(next: Value | "") {
    if (next !== "" && next !== value) onChange(next);
  }

  return (
    <>
      <div {...preferencesBem({ element: "group" })}>
        <h2 {...preferencesBem({ element: "label" })} id={labelId}>
          {label}
        </h2>
        <ButtonGroup variant="connected" aria-labelledby={labelId}>
          {options.map((option) => (
            <Button
              key={option.value}
              color="tonal"
              icon={option.icon}
              selected={option.value === value}
              onClick={() => select(option.value)}
            >
              {option.label}
            </Button>
          ))}
        </ButtonGroup>
      </div>
      <AutocompleteField
        {...preferencesBem({ element: "field" })}
        label={label}
        leadingIcon={selectedOption?.icon}
        options={options}
        value={value}
        onValueChange={select}
      />
    </>
  );
}

interface PreferencesDialogProps {
  open: boolean;
  onClose: () => void;
}

function PreferencesDialog({ open, onClose }: PreferencesDialogProps) {
  const { theme, setTheme } = useTheme();
  const { contrast, setContrast } = useContrast();
  const { density, setDensity } = useDensity();

  return (
    <Dialog open={open} onClose={onClose} variant="standard">
      {({ close }) => (
        <DialogContent
          title={copy.title}
          description={copy.description}
          actions={
            <Button color="text" onClick={() => close()}>
              {copy.done}
            </Button>
          }
        >
          <div {...preferencesBem({ element: "pickers" })}>
            <PreferencePicker
              label={copy.theme.label}
              options={themeOptions}
              value={theme}
              onChange={setTheme}
            />
            <PreferencePicker
              label={copy.contrast.label}
              options={contrastOptions}
              value={contrast}
              onChange={setContrast}
            />
            <PreferencePicker
              label={copy.density.label}
              options={densityOptions}
              value={density}
              onChange={setDensity}
            />
          </div>
        </DialogContent>
      )}
    </Dialog>
  );
}

export function PreferencesAction() {
  const [open, setOpen] = useState(false);

  return (
    <>
      <IconButton
        color="standard"
        aria-label={copy.title}
        aria-haspopup="dialog"
        icon={<MdSymbol>settings</MdSymbol>}
        onClick={() => setOpen(true)}
      />
      <PreferencesDialog open={open} onClose={() => setOpen(false)} />
    </>
  );
}
