import { useDebouncer } from "@tanstack/react-pacer";
import { radEventListeners } from "rad-event-listeners";
import { lazy, startTransition, useEffect, useId, useRef, useState } from "react";
import BEMHelper from "react-bem-helper";
import { createPortal } from "react-dom";

import { Button } from "#/shared/components/buttons/button";
import { ButtonGroup } from "#/shared/components/buttons/button-group";
import { Dialog, DialogContent } from "#/shared/components/dialog";
import { loadPreviewPalette } from "#/shared/components/prefs/use-preview-palette";
import {
  loadSeedPalette,
  revealPaletteChange,
} from "#/shared/components/prefs/use-seed-color-transition";
import { Switch } from "#/shared/components/switch";
import { MdSymbol } from "#/shared/components/symbol";
import { TuneSymbol } from "#/shared/components/symbol/tune";
import { Tab, TabList, TabPanel, TabPanels, Tabs } from "#/shared/components/tabs";
import { AutocompleteField, type AutocompleteFieldOption } from "#/shared/components/text-field";
import {
  colorStylePreference,
  contrastPreference,
  densityPreference,
  seedColorPickerFallback,
  themePreference,
  viewPreference,
} from "#/shared/constants/preferences";
import { triggerHaptic } from "#/shared/lib/feedback/haptics";
import { playSound } from "#/shared/lib/feedback/sounds";
import { durationInMilliseconds } from "#/shared/styles/motion/time";

import {
  useColorStyle,
  useContrast,
  useDensity,
  useSeedColor,
  useSeedColorPreview,
  useSound,
  useHaptics,
  useTheme,
  useView,
} from "./context";
import * as copy from "./copy";
import { useColorStyleTransition } from "./use-color-style-transition";

const preferencesBem = BEMHelper("preferences-dialog");

// The picker brings the colour maths library, so load it when the dialog opens
// rather than on every page. Its tab panel shows a loading placeholder meanwhile.
const ColorPicker = lazy(async () => {
  const { ColorPicker: Picker } = await import("#/shared/components/color-picker/color-picker");
  return { default: Picker };
});

function createOptions<Value extends string>(
  values: ReadonlyArray<Value>,
  optionCopy: Record<NoInfer<Value>, copy.PreferenceOptionCopy>,
): Array<AutocompleteFieldOption<Value>> {
  return values.map((value) => {
    const { label, icon, canFill } = optionCopy[value];
    return {
      value,
      label,
      icon: (
        <MdSymbol registered canFill={canFill}>
          {icon}
        </MdSymbol>
      ),
    };
  });
}

const themeOptions = createOptions(themePreference.schema.options, copy.theme.options);
const contrastOptions = createOptions(contrastPreference.schema.options, copy.contrast.options);
const colorStyleOptions = createOptions(
  colorStylePreference.schema.options,
  copy.colorStyle.options,
);
const densityOptions = createOptions(densityPreference.schema.options, copy.density.options);
const viewOptions = createOptions(viewPreference.schema.options, copy.view.options);

const soundLicenseUrl = "https://creativecommons.org/licenses/by/4.0/";

interface PreferencePickerProps<Value extends string> {
  label: string;
  options: ReadonlyArray<AutocompleteFieldOption<Value>>;
  value: NoInfer<Value>;
  /** Receives the control that chose the value, for changes that are revealed from it. */
  onChange: (value: NoInfer<Value>, origin: HTMLElement) => void;
  /** Called when a value is hovered or focused, so that choosing it can be quicker. */
  onIntent?: (value: NoInfer<Value>) => void;
  onIntentEnd?: () => void;
}

function PreferencePicker<Value extends string>({
  label,
  options,
  value,
  onChange,
  onIntent,
  onIntentEnd,
}: PreferencePickerProps<Value>) {
  const labelId = useId();
  const fieldRef = useRef<HTMLInputElement>(null);
  const selectedOption = options.find((option) => option.value === value);

  function select(next: Value | "", origin: HTMLElement | null) {
    if (next !== "" && next !== value) onChange(next, origin ?? document.body);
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
              onPointerEnter={() => option.value !== value && onIntent?.(option.value)}
              onPointerLeave={onIntentEnd}
              onFocus={() => option.value !== value && onIntent?.(option.value)}
              onBlur={onIntentEnd}
              onClick={(event) => {
                if (option.value === value) {
                  event.preventDefault();
                  return;
                }
                select(option.value, event.currentTarget);
              }}
            >
              {option.label}
            </Button>
          ))}
        </ButtonGroup>
      </div>
      <AutocompleteField
        variant="outlined"
        {...preferencesBem({ element: "field" })}
        label={label}
        leadingIcon={selectedOption?.icon}
        options={options}
        value={value}
        ref={fieldRef}
        onValueChange={(next) => select(next, fieldRef.current)}
      />
    </>
  );
}

function ColorStyleSetting() {
  const { selectedStyle, applyStyle, preloadStyle, cancelPreload } = useColorStyleTransition();
  return (
    <PreferencePicker
      label={copy.colorStyle.label}
      options={colorStyleOptions}
      value={selectedStyle}
      onChange={(style, origin) => void applyStyle(style, origin)}
      onIntent={preloadStyle}
      onIntentEnd={cancelPreload}
    />
  );
}

function SoundSetting() {
  const { sound, setSound } = useSound();
  const labelId = useId();
  const switchId = useId();
  const creditId = useId();

  return (
    <div {...preferencesBem({ element: "setting" })}>
      <div {...preferencesBem({ element: "setting-text" })}>
        <label {...preferencesBem({ element: "label" })} id={labelId} htmlFor={switchId}>
          {copy.sound.label}
        </label>
        <p {...preferencesBem({ element: "supporting-text" })} id={creditId}>
          {copy.sound.creditPrefix}
          <a {...preferencesBem({ element: "link" })} href={soundLicenseUrl}>
            {copy.sound.license}
          </a>
        </p>
      </div>
      <Switch
        id={switchId}
        aria-labelledby={labelId}
        aria-describedby={creditId}
        checked={sound}
        onCheckedChange={(checked) => {
          // The switch only plays sounds while they are on, so confirm turning them back on here.
          if (checked) playSound("toggleOn");
          setSound(checked);
        }}
        selectedIcon={<MdSymbol>volume_up</MdSymbol>}
        unselectedIcon={<MdSymbol>volume_off</MdSymbol>}
      />
    </div>
  );
}

function HapticsSetting() {
  const { haptics, setHaptics } = useHaptics();
  const labelId = useId();
  const switchId = useId();

  return (
    <div {...preferencesBem({ element: "setting" })}>
      <div {...preferencesBem({ element: "setting-text" })}>
        <label {...preferencesBem({ element: "label" })} id={labelId} htmlFor={switchId}>
          {copy.haptics.label}
        </label>
      </div>
      <Switch
        id={switchId}
        aria-labelledby={labelId}
        checked={haptics}
        hapticFeedback={false}
        onCheckedChange={(checked) => {
          if (checked) triggerHaptic("selection");
          setHaptics(checked);
        }}
        selectedIcon={<MdSymbol>mobile_vibrate</MdSymbol>}
        unselectedIcon={<MdSymbol>mobile</MdSymbol>}
      />
    </div>
  );
}

function SeedColorEditor() {
  const { seedColor, setSeedColor } = useSeedColor();
  const { setPreviewColor } = useSeedColorPreview();
  const { colorStyle } = useColorStyle();
  const pendingFrame = useRef<number | undefined>(undefined);
  const save = useDebouncer<(hex: string) => void, { pendingColor?: string }>(
    (hex) => {
      if (pendingFrame.current !== undefined) cancelAnimationFrame(pendingFrame.current);
      startTransition(() => {
        setSeedColor(hex);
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
  const selected = save.state.pendingColor ?? seedColor ?? seedColorPickerFallback;
  const selectedPreset = save.state.pendingColor ?? seedColor;
  const isDefault = seedColor === null && save.state.pendingColor === undefined;

  function previewAndSave(hex: string) {
    if (pendingFrame.current !== undefined) cancelAnimationFrame(pendingFrame.current);
    pendingFrame.current = requestAnimationFrame(() => {
      pendingFrame.current = undefined;
      setPreviewColor(hex);
    });
    save.maybeExecute(hex);
  }

  async function handlePresetSelect(hex: string, origin: HTMLElement) {
    if (hex !== selected || seedColor !== null || save.state.pendingColor !== undefined) return;
    // The preview must render inside the reveal's update, so load its generator first.
    await Promise.all([loadSeedPalette(hex, { style: colorStyle }), loadPreviewPalette()]);
    await revealPaletteChange(origin, () => {
      setPreviewColor(hex);
      save.maybeExecute(hex);
    });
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
        textFieldVariant="outlined"
        label={copy.seedColor}
        hideLabel
        value={selected}
        selectedPreset={selectedPreset}
        onPresetSelect={handlePresetSelect}
        onValueChange={previewAndSave}
        resetAction={
          <Button
            color="outlined"
            icon={<MdSymbol>restore</MdSymbol>}
            size="small"
            disabled={isDefault}
            onClick={restoreDefault}
          >
            {copy.restorePalette}
          </Button>
        }
      />
    </div>
  );
}

interface PreferencesDialogProps {
  open: boolean;
  onClose: () => void;
}

interface PendingTabResize {
  blockSize: number;
  overflowing: boolean;
}

function usePreferencesTabResize(open: boolean) {
  const tabsRef = useRef<HTMLDivElement>(null);
  const pendingResize = useRef<PendingTabResize | null>(null);
  const animationRef = useRef<Animation | null>(null);

  useEffect(() => {
    const tabs = tabsRef.current;
    if (!open || !tabs) return undefined;

    const preference = matchMedia("(prefers-reduced-motion: reduce)");
    let pendingFrame: number | undefined;
    const cancelAnimation = () => {
      if (pendingFrame !== undefined) cancelAnimationFrame(pendingFrame);
      pendingFrame = undefined;
      animationRef.current?.cancel();
      animationRef.current = null;
      tabs.removeAttribute("data-resizing");
      tabs.removeAttribute("data-resizing-no-overflow");
      pendingResize.current = null;
    };
    const resize = () => {
      pendingFrame = undefined;
      if (!pendingResize.current) return;
      const selectedTab = tabs.querySelector<HTMLButtonElement>(
        '[role="tab"][aria-selected="true"]',
      );
      const panelId = selectedTab?.getAttribute("aria-controls");
      const panel = panelId ? tabs.ownerDocument.getElementById(panelId) : null;
      if (!panel || panel.hidden) return;

      const surface = tabs.querySelector<HTMLElement>(".dialog__surface");
      const body = tabs.querySelector<HTMLElement>(".dialog__body");
      if (!surface || !body) return;
      const from = pendingResize.current;
      pendingResize.current = null;
      animationRef.current?.cancel();
      animationRef.current = null;
      tabs.removeAttribute("data-resizing");
      tabs.removeAttribute("data-resizing-no-overflow");
      const style = getComputedStyle(surface);
      const to = Number.parseFloat(style.blockSize);
      if (preference.matches || Math.abs(from.blockSize - to) < 1) return;

      const duration = durationInMilliseconds(
        style,
        "--md-sys-motion-spring-default-spatial-duration",
      );
      const easing = style.getPropertyValue("--md-sys-motion-spring-default-spatial").trim();
      tabs.setAttribute("data-resizing", "");
      if (!from.overflowing && body.scrollHeight <= body.clientHeight) {
        tabs.setAttribute("data-resizing-no-overflow", "");
      }
      const animation = surface.animate(
        [{ blockSize: `${from.blockSize}px` }, { blockSize: `${to}px` }],
        {
          duration,
          easing,
        },
      );
      animationRef.current = animation;
      const finish = () => {
        if (animationRef.current !== animation) return;
        animationRef.current = null;
        tabs.removeAttribute("data-resizing");
        tabs.removeAttribute("data-resizing-no-overflow");
      };
      radEventListeners(animation, { finish, cancel: finish }, { once: true });
    };
    const observer = new MutationObserver(() => {
      if (!pendingResize.current || pendingFrame !== undefined) return;
      // Scoped view transitions finish updating layout after their callback returns.
      pendingFrame = requestAnimationFrame(resize);
    });
    observer.observe(tabs, { subtree: true, attributes: true, attributeFilter: ["hidden"] });
    const listeners = new AbortController();
    radEventListeners(window, { resize: cancelAnimation }, { signal: listeners.signal });
    radEventListeners(preference, { change: cancelAnimation }, { signal: listeners.signal });
    return () => {
      observer.disconnect();
      listeners.abort();
      cancelAnimation();
    };
  }, [open]);

  function prepareResize() {
    const surface = tabsRef.current?.querySelector<HTMLElement>(".dialog__surface");
    const body = tabsRef.current?.querySelector<HTMLElement>(".dialog__body");
    if (surface && body) {
      pendingResize.current = {
        blockSize: Number.parseFloat(getComputedStyle(surface).blockSize),
        overflowing:
          !tabsRef.current?.hasAttribute("data-resizing-no-overflow") &&
          body.scrollHeight > body.clientHeight,
      };
    }
  }

  return { tabsRef, prepareResize };
}

function PreferencesDialogContent({ open, onClose }: PreferencesDialogProps) {
  const { theme, setTheme } = useTheme();
  const { contrast, setContrast } = useContrast();
  const { density, setDensity } = useDensity();
  const { view, setView } = useView();
  const { tabsRef, prepareResize } = usePreferencesTabResize(open);

  return (
    <Dialog open={open} onClose={onClose}>
      {({ close }) => (
        <Tabs
          defaultValue="appearance"
          onValueChange={prepareResize}
          ref={tabsRef}
          {...preferencesBem({ element: "tabs" })}
        >
          <DialogContent
            title={copy.title}
            description={copy.description}
            headerContent={
              <TabList aria-label={copy.title}>
                <Tab value="appearance" icon={<MdSymbol>style</MdSymbol>}>
                  {copy.appearance}
                </Tab>
                <Tab value="seed" icon={<MdSymbol>palette</MdSymbol>}>
                  {copy.seedColor}
                </Tab>
                <Tab value="general" icon={<TuneSymbol />} data-icon-motion="tune">
                  {copy.general}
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
              <TabPanel value="appearance" tabIndex={-1}>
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
                    onChange={(next, origin) =>
                      void revealPaletteChange(origin, () => setContrast(next))
                    }
                  />
                  <ColorStyleSetting />
                </div>
              </TabPanel>
              <TabPanel value="seed" tabIndex={-1}>
                {open && <SeedColorEditor />}
              </TabPanel>
              <TabPanel value="general" tabIndex={-1}>
                <div {...preferencesBem({ element: "pickers" })}>
                  <PreferencePicker
                    label={copy.density.label}
                    options={densityOptions}
                    value={density}
                    onChange={setDensity}
                  />
                  <PreferencePicker
                    label={copy.view.label}
                    options={viewOptions}
                    value={view}
                    onChange={setView}
                  />
                  <SoundSetting />
                  <HapticsSetting />
                </div>
              </TabPanel>
            </TabPanels>
          </DialogContent>
        </Tabs>
      )}
    </Dialog>
  );
}

/** Rendered in the document body, so it keeps the user's palette inside a route's palette scope. */
export function PreferencesDialog({ open, onClose }: PreferencesDialogProps) {
  // The document is unavailable on the server, and pages rarely need the dialog, so mount it when
  // first opened. It then stays mounted to animate closing.
  const [mounted, setMounted] = useState(open);
  if (open && !mounted) setMounted(true);
  if (!mounted) return null;
  return createPortal(<PreferencesDialogContent open={open} onClose={onClose} />, document.body);
}
