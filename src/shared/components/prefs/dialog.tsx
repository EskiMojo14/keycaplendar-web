import { useDebouncer } from "@tanstack/react-pacer";
import { startTransition, useEffect, useId, useRef, useState } from "react";
import BEMHelper from "react-bem-helper";

import { Button } from "#/shared/components/buttons/button";
import { ButtonGroup } from "#/shared/components/buttons/button-group";
import { IconButton } from "#/shared/components/buttons/icon-button";
import { ColorPicker } from "#/shared/components/color-picker";
import { Dialog, DialogContent } from "#/shared/components/dialog";
import { MdSymbol } from "#/shared/components/symbol";
import { Tab, TabList, TabPanel, TabPanels, Tabs } from "#/shared/components/tabs";
import { AutocompleteField, type AutocompleteFieldOption } from "#/shared/components/text-field";
import {
  contrastPreference,
  densityPreference,
  defaultSeedColor,
  themePreference,
} from "#/shared/constants/preferences";

import { useContrast, useDensity, useSeedColor, useSeedColorPreview, useTheme } from "./context";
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

function SeedColorEditor() {
  const { seedColor, setSeedColor } = useSeedColor();
  const { setPreviewColor } = useSeedColorPreview();
  const pendingFrame = useRef<number | undefined>(undefined);
  const save = useDebouncer<(hex: string) => void, { pendingColor?: string }>(
    (hex) => {
      if (pendingFrame.current !== undefined) cancelAnimationFrame(pendingFrame.current);
      startTransition(() => {
        setSeedColor(hex === defaultSeedColor ? null : hex);
        setPreviewColor(undefined);
      });
    },
    { wait: 450, onUnmount: (debouncer) => debouncer.flush() },
    (state) => ({ pendingColor: state.isPending ? state.lastArgs?.[0] : undefined }),
  );
  useEffect(
    () => () => {
      if (pendingFrame.current !== undefined) cancelAnimationFrame(pendingFrame.current);
    },
    [],
  );
  const selected = save.state.pendingColor ?? seedColor ?? defaultSeedColor;
  const isDefault = selected === defaultSeedColor;

  function previewAndSave(hex: string) {
    if (pendingFrame.current !== undefined) cancelAnimationFrame(pendingFrame.current);
    pendingFrame.current = requestAnimationFrame(() => {
      pendingFrame.current = undefined;
      setPreviewColor(hex);
    });
    save.maybeExecute(hex);
  }

  function restoreDefault() {
    save.cancel();
    if (pendingFrame.current !== undefined) cancelAnimationFrame(pendingFrame.current);
    pendingFrame.current = undefined;
    startTransition(() => {
      setPreviewColor(undefined);
      setSeedColor(null);
    });
  }

  return (
    <div {...preferencesBem({ element: "seed" })}>
      <ColorPicker
        label={copy.seedColor}
        hideLabel
        value={selected}
        onValueChange={previewAndSave}
        hexTrailingIcon={
          <IconButton
            color="standard"
            aria-label={copy.restorePalette}
            title={copy.restorePalette}
            icon={<MdSymbol>restore</MdSymbol>}
            disabled={isDefault}
            onClick={restoreDefault}
          />
        }
      />
    </div>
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
        <Tabs defaultValue="general" {...preferencesBem({ element: "tabs" })}>
          <DialogContent
            title={copy.title}
            description={copy.description}
            headerContent={
              <TabList aria-label={copy.title}>
                <Tab value="general" icon={<MdSymbol>tune</MdSymbol>}>
                  {copy.general}
                </Tab>
                <Tab value="seed" icon={<MdSymbol>palette</MdSymbol>}>
                  {copy.seedColor}
                </Tab>
              </TabList>
            }
            actions={
              <Button color="text" onClick={() => close()}>
                {copy.done}
              </Button>
            }
          >
            <TabPanels>
              <TabPanel value="general" tabIndex={-1}>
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
              </TabPanel>
              <TabPanel value="seed" tabIndex={-1}>
                {open && <SeedColorEditor />}
              </TabPanel>
            </TabPanels>
          </DialogContent>
        </Tabs>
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
