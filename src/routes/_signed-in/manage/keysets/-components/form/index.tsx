import * as f from "@formisch/react";
import { materialShape } from "@kyralabs/m3e-shapes";
import { useHotkeys } from "@tanstack/react-hotkeys";
import { useDebouncedValue } from "@tanstack/react-pacer";
import {
  QueryErrorResetBoundary,
  useQueryClient,
  useQueryErrorResetBoundary,
  useSuspenseQueries,
  useSuspenseQuery,
} from "@tanstack/react-query";
import {
  CatchBoundary,
  ClientOnly,
  getRouteApi,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { Suspense, useRef, useState } from "react";
import BEMHelper from "react-bem-helper";
import type * as v from "valibot";

import { useFetchErrorSnackbar } from "#/routes/(keysets)/-components/use-fetch-error-snackbar";
import { ColourForm, SystemForm } from "#/routes/_signed-in/manage/data/colours/-components/form";
import { DesignerDialogs } from "#/routes/_signed-in/manage/data/designers/-components/form";
import { ManufacturerDialogs } from "#/routes/_signed-in/manage/data/manufacturers/-components/form";
import { MaterialDialogs } from "#/routes/_signed-in/manage/data/materials/-components/form";
import { ProfileDialogs } from "#/routes/_signed-in/manage/data/profiles/-components/form";
import { RegionDialogs } from "#/routes/_signed-in/manage/data/regions/-components/form";
import { VendorDialogs } from "#/routes/_signed-in/manage/data/vendors/-components/form";
import { keysetFormId, keysetFormSchema } from "#/routes/_signed-in/manage/keysets/-constants";
import {
  createRetryConflict,
  missingSaveError,
  staleSaveError,
} from "#/routes/_signed-in/manage/keysets/-copy";
import {
  exceedsTotalUploadLimit,
  exceedsUploadLimit,
  formatMegabytes,
  imageUploadLimits,
} from "#/routes/_signed-in/manage/keysets/-image-limits";
import {
  ThumbnailCandidateImageError,
  ThumbnailCandidateSizeError,
  thumbnailCandidatesOptions,
} from "#/routes/_signed-in/manage/keysets/-query";
import { Button } from "#/shared/components/buttons/button";
import { IconButton } from "#/shared/components/buttons/icon-button";
import { Checkbox } from "#/shared/components/checkbox";
import { ResponsiveDatePicker } from "#/shared/components/date-time-pickers/date-picker";
import { PrecisionDatePicker } from "#/shared/components/date-time-pickers/precision-date-picker";
import { FieldRequirements, RequiredFieldsKey } from "#/shared/components/field-requirements";
import { FileOrUrlInput } from "#/shared/components/file-or-url-input";
import { MarkdownEditor } from "#/shared/components/markdown/editor";
import { CircularProgress } from "#/shared/components/progress";
import { RadioButton } from "#/shared/components/radio-button";
import { MdSymbol } from "#/shared/components/symbol";
import { AutocompleteField, TextField } from "#/shared/components/text-field";
import { Toolbar } from "#/shared/components/toolbar";
import { useKeyboardInset } from "#/shared/hooks/use-keyboard-inset";
import { mergeRefs } from "#/shared/lib/merge-refs";
import { useAppDispatch } from "#/shared/store/hooks";
import { modalOpened } from "#/shared/store/ui";
import { Constants } from "#types/supabase";

import { Colours, ColourDialog } from "./colours";
import * as copy from "./copy";
import { dateDraftClass, reportInvalidDateDraft } from "./date-validation";
import { useKeysetHistory } from "./history";
import { ImagePreview } from "./image-preview";
import { KitPrices, KitPriceDialog } from "./kit-prices";
import { Listings, ListingDialog } from "./listings";
import { keysetFormQueries } from "./queries";
import { KeysetSaveFab } from "./save-fab";
import { SupplementalImages, SupplementalImageDialog } from "./supplemental-images";

const routeApi = getRouteApi("/_signed-in/manage/keysets");
const bem = BEMHelper("keyset-form");
const seedShape = materialShape("SoftBurst");
const selectedSeedShape = materialShape("Clover4Leaf");
const imageUrlPattern = /^https?:\/\//i;
const statusOptions = [
  { value: "automatic", label: copy.fields.automaticStatus },
  ...Constants.public.Enums.keyset_status.map((value) => ({
    value,
    label: copy.statusLabels[value],
  })),
] as const;

export interface Props {
  keysetId?: string;
  isStale?: boolean;
  createConflict?: boolean;
  thumbnailError?: string;
  missingConflict?: boolean;
  onThumbnailChange?: () => void;
  initialInput?: Omit<v.InferInput<typeof keysetFormSchema>, "sculpt"> & {
    sculpt?: string | null;
  };
  onSubmit: (output: v.InferOutput<typeof keysetFormSchema>) => void | Promise<void>;
}

interface SeedCandidatesProps {
  image: File | string;
  keysetId?: string;
  value: string | null;
  savedColour: string | null;
  disabled: boolean;
  onChange: (value: string) => void;
}

function SeedCandidates({
  image,
  keysetId,
  value,
  savedColour,
  disabled,
  onChange,
}: SeedCandidatesProps) {
  const { data: candidates } = useSuspenseQuery(thumbnailCandidatesOptions(image, keysetId));
  const selected = value ?? candidates[0] ?? null;
  const colours = [...candidates];
  if (value && !colours.includes(value)) colours.unshift(value);
  if (savedColour && !colours.includes(savedColour)) colours.unshift(savedColour);
  if (!colours.length)
    return <p {...bem({ element: "seed-message" })}>{copy.fields.seedColourNone}</p>;
  return (
    <div {...bem({ element: "seed-options" })}>
      {colours.map((colour) => (
        <span key={colour}>
          <link rel="stylesheet" href={`/extended-colors/v1/${colour.slice(1)}.css`} />
          <IconButton
            {...bem({ element: "seed-swatch" })}
            data-extended-color={colour.slice(1)}
            tooltip={
              savedColour === colour && !candidates.includes(colour)
                ? copy.fields.seedColourSaved(colour)
                : colour
            }
            selected={selected === colour}
            disabled={disabled}
            shape={seedShape}
            selectedShape={selectedSeedShape}
            size="small"
            color="outlined"
            icon={<MdSymbol>colorize</MdSymbol>}
            onClick={() => onChange(colour)}
          />
        </span>
      ))}
    </div>
  );
}

function SeedCandidatesError({ error, reset }: ErrorComponentProps) {
  const queryReset = useQueryErrorResetBoundary();
  if (
    error instanceof ThumbnailCandidateSizeError ||
    error instanceof ThumbnailCandidateImageError
  ) {
    return (
      <p {...bem({ element: "seed-message" })} role="alert">
        {error.message}
      </p>
    );
  }
  return (
    <div {...bem({ element: "seed-error" })}>
      <p role="alert">{copy.fields.seedColourError}</p>
      <Button
        type="button"
        color="text"
        onClick={() => {
          queryReset.reset();
          reset();
        }}
      >
        {copy.retry}
      </Button>
    </div>
  );
}

function SeedCandidatesLoading() {
  return (
    <div {...bem({ element: "seed-loading" })}>
      <CircularProgress label={copy.fields.seedColourLoading} shape="wavy" />
      <span aria-hidden="true">{copy.fields.seedColourLoading}</span>
    </div>
  );
}

interface HistoryButtonsProps {
  history: ReturnType<typeof useKeysetHistory>;
  disabled: boolean;
  vertical?: boolean;
}

function HistoryButtons({ history, disabled, vertical = false }: HistoryButtonsProps) {
  return (
    <>
      <IconButton
        color="standard"
        tooltip={copy.undo}
        aria-keyshortcuts="Control+Z Meta+Z"
        tooltipOpts={vertical ? { placement: "start" } : undefined}
        icon={<MdSymbol>undo</MdSymbol>}
        aria-disabled={!history.canUndo || disabled}
        onClick={history.undo}
      />
      <IconButton
        color="standard"
        tooltip={copy.redo}
        aria-keyshortcuts="Control+Shift+Z Meta+Shift+Z"
        tooltipOpts={vertical ? { placement: "start" } : undefined}
        icon={<MdSymbol>redo</MdSymbol>}
        aria-disabled={!history.canRedo || disabled}
        onClick={history.redo}
      />
    </>
  );
}

export function KeysetForm({
  initialInput,
  keysetId,
  onSubmit,
  isStale = false,
  createConflict = false,
  thumbnailError,
  missingConflict = false,
  onThumbnailChange,
}: Props) {
  const { supabase } = routeApi.useRouteContext();
  const dispatch = useAppDispatch();
  const queryClient = useQueryClient();
  const [seedError, setSeedError] = useState(false);
  const [thumbnailValidationError, setThumbnailValidationError] = useState<string>();
  const createAttempts = useRef<
    Array<{
      thumbnail: File | string;
      selectedSeed: string | null;
      resolvedSeed: string | null;
    }>
  >([]);
  const addProfileRef = useRef<HTMLButtonElement>(null);
  const addDesignerRef = useRef<HTMLButtonElement>(null);
  const addManufacturerRef = useRef<HTMLButtonElement>(null);
  const addMaterialRef = useRef<HTMLButtonElement>(null);
  const addVendorRef = useRef<HTMLButtonElement>(null);
  const addRegionRef = useRef<HTMLButtonElement>(null);
  const createColourRef = useRef<HTMLButtonElement>(null);
  const addColourSystemRef = useRef<HTMLButtonElement>(null);
  const addImageRef = useRef<HTMLButtonElement>(null);
  const salesThirdPartyRef = useRef<HTMLInputElement>(null);
  const [imageDialog, setImageDialog] = useState<"new" | number | null>(null);
  const [listingDialog, setListingDialog] = useState<"new" | number | null>(null);
  const [kitPriceDialog, setKitPriceDialog] = useState<"new" | number | null>(null);
  const [colourDialog, setColourDialog] = useState(false);
  const [createColourDialog, setCreateColourDialog] = useState(false);
  const [colourSystemDialog, setColourSystemDialog] = useState(false);
  const [profiles, manufacturers, materials, designers, vendors, colours, colourSystems, regions] =
    useSuspenseQueries({
      queries: keysetFormQueries(supabase),
    });
  useFetchErrorSnackbar({
    failed: colourSystems.isRefetchError,
    errorUpdatedAt: colourSystems.errorUpdatedAt,
    message: copy.colourSystemsRefreshError,
    retryLabel: copy.retry,
    retry: () => colourSystems.refetch(),
  });
  useFetchErrorSnackbar({
    failed: colours.isRefetchError,
    errorUpdatedAt: colours.errorUpdatedAt,
    message: copy.coloursRefreshError,
    retryLabel: copy.retry,
    retry: () => colours.refetch(),
  });
  useFetchErrorSnackbar({
    failed: profiles.isRefetchError,
    errorUpdatedAt: profiles.errorUpdatedAt,
    message: copy.profilesRefreshError,
    retryLabel: copy.retry,
    retry: () => profiles.refetch(),
  });
  useFetchErrorSnackbar({
    failed: manufacturers.isRefetchError,
    errorUpdatedAt: manufacturers.errorUpdatedAt,
    message: copy.manufacturersRefreshError,
    retryLabel: copy.retry,
    retry: () => manufacturers.refetch(),
  });
  useFetchErrorSnackbar({
    failed: materials.isRefetchError,
    errorUpdatedAt: materials.errorUpdatedAt,
    message: copy.materialsRefreshError,
    retryLabel: copy.retry,
    retry: () => materials.refetch(),
  });
  useFetchErrorSnackbar({
    failed: designers.isRefetchError,
    errorUpdatedAt: designers.errorUpdatedAt,
    message: copy.designersRefreshError,
    retryLabel: copy.retry,
    retry: () => designers.refetch(),
  });
  useFetchErrorSnackbar({
    failed: vendors.isRefetchError,
    errorUpdatedAt: vendors.errorUpdatedAt,
    message: copy.vendorsRefreshError,
    retryLabel: copy.retry,
    retry: () => vendors.refetch(),
  });
  useFetchErrorSnackbar({
    failed: regions.isRefetchError,
    errorUpdatedAt: regions.errorUpdatedAt,
    message: copy.regionsRefreshError,
    retryLabel: copy.retry,
    retry: () => regions.refetch(),
  });

  const form = f.useForm({
    schema: keysetFormSchema,
    initialInput: {
      profile: initialInput?.profile ?? "",
      colorway: initialInput?.colorway ?? "",
      revision: initialInput?.revision ?? "",
      manufacturer: initialInput?.manufacturer ?? null,
      material: initialInput?.material ?? null,
      sculpt: initialInput?.sculpt ?? "",
      designers: initialInput?.designers ?? [],
      ic_date: initialInput?.ic_date ?? "",
      details: initialInput?.details ?? "",
      thumbnail: initialInput?.thumbnail,
      seed_color: initialInput?.seed_color ?? null,
      supplemental_images: initialInput?.supplemental_images ?? [],
      keyset_colors: initialInput?.keyset_colors ?? [],
      listings: initialInput?.listings ?? [],
      kit_prices: initialInput?.kit_prices ?? [],
      sales_graph: initialInput?.sales_graph ?? null,
      sales_graph_third_party: initialInput?.sales_graph_third_party ?? null,
      status_override: initialInput?.status_override ?? null,
      gb_launch: initialInput?.gb_launch ?? null,
      gb_launch_precision: initialInput?.gb_launch_precision ?? "day",
      gb_end: initialInput?.gb_end ?? null,
      eta: initialInput?.eta ?? null,
      eta_precision: initialInput?.eta_precision ?? "day",
      original_eta: initialInput?.original_eta ?? null,
      original_eta_precision: initialInput?.original_eta_precision ?? "day",
      shipped: initialInput?.shipped ?? null,
      ship_date: initialInput?.ship_date ?? null,
      ship_date_precision: initialInput?.ship_date_precision ?? "day",
      notes: initialInput?.notes ?? "",
    },
  });
  const thumbnail = f.useField(form, { path: ["thumbnail"] });
  const salesGraph = f.useField(form, { path: ["sales_graph"] });
  const supplementalImages = f.useField(form, { path: ["supplemental_images"] });
  const thumbnailTooLarge = exceedsUploadLimit(thumbnail.input, "thumbnail");
  const imagesTooLarge = exceedsTotalUploadLimit({
    thumbnail: thumbnail.input,
    salesGraph: salesGraph.input,
    supplementalImages: supplementalImages.input ?? [],
  });
  const seed = f.useField(form, { path: ["seed_color"] });
  const seedValue = seed.input ?? null;
  const [debouncedThumbnail] = useDebouncedValue(thumbnail.input, { wait: 600 });
  const candidateImage = thumbnail.input === debouncedThumbnail ? thumbnail.input : undefined;
  const candidateOptions =
    candidateImage &&
    !thumbnailTooLarge &&
    (typeof candidateImage !== "string" ||
      (URL.canParse(candidateImage) && imageUrlPattern.test(candidateImage)))
      ? thumbnailCandidatesOptions(candidateImage, keysetId)
      : undefined;
  const history = useKeysetHistory(form);
  useKeyboardInset();
  const canUseHistory = () => !form.isSubmitting && !document.querySelector("dialog:modal");
  useHotkeys(
    [
      {
        hotkey: "Control+Z",
        callback: history.undo,
        options: { enabled: () => canUseHistory() && history.canUndo },
      },
      {
        hotkey: "Control+Shift+Z",
        callback: history.redo,
        options: { enabled: () => canUseHistory() && history.canRedo },
      },
      {
        hotkey: "Meta+Z",
        callback: history.undo,
        options: { enabled: () => canUseHistory() && history.canUndo },
      },
      {
        hotkey: "Shift+Meta+Z",
        callback: history.redo,
        options: { enabled: () => canUseHistory() && history.canRedo },
      },
    ],
    { ignoreInputs: true },
  );
  const profileOptions = profiles.data.map(({ name }) => ({ value: name, label: name }));
  const manufacturerOptions = manufacturers.data.map(({ name }) => ({ value: name, label: name }));
  const materialOptions = materials.data.map(({ name }) => ({ value: name, label: name }));
  const designerOptions = designers.data.map(({ username }) => ({
    value: username,
    label: username,
  }));

  return (
    <>
      <FieldRequirements marking="asterisk">
        <f.Form
          {...bem()}
          id={keysetFormId}
          of={form}
          onSubmitCapture={(event) => {
            if (form.isSubmitting || reportInvalidDateDraft(event.currentTarget)) {
              event.preventDefault();
              event.stopPropagation();
            } else if (imagesTooLarge) {
              event.preventDefault();
              event.stopPropagation();
              addImageRef.current?.focus();
            }
          }}
          onSubmit={async (output) => {
            setThumbnailValidationError(undefined);
            let resolvedSeed = output.seed_color;
            const previous = createAttempts.current.find(
              (attempt) =>
                attempt.thumbnail === output.thumbnail &&
                attempt.selectedSeed === output.seed_color,
            );
            if (keysetId === undefined && previous) {
              resolvedSeed = previous.resolvedSeed;
            } else if (resolvedSeed === null) {
              try {
                const options = thumbnailCandidatesOptions(output.thumbnail, keysetId);
                const candidates = await queryClient.query({ ...options, staleTime: "static" });
                resolvedSeed = candidates[0] ?? null;
              } catch (error) {
                console.error("Could not find thumbnail colours.", error);
                if (
                  error instanceof ThumbnailCandidateSizeError ||
                  error instanceof ThumbnailCandidateImageError
                ) {
                  setThumbnailValidationError(error.message);
                } else {
                  setSeedError(true);
                }
                return;
              }
            }
            setSeedError(false);
            if (keysetId === undefined && !previous) {
              createAttempts.current.push({
                thumbnail: output.thumbnail,
                selectedSeed: output.seed_color,
                resolvedSeed,
              });
            }
            await onSubmit({ ...output, seed_color: resolvedSeed });
          }}
        >
          <RequiredFieldsKey />
          {missingConflict && (
            <p {...bem({ element: "conflict" })} role="alert">
              {missingSaveError}
            </p>
          )}
          {isStale && (
            <p {...bem({ element: "conflict" })} role="alert">
              {staleSaveError}
            </p>
          )}
          {createConflict && (
            <p {...bem({ element: "conflict" })} role="alert">
              {createRetryConflict}
            </p>
          )}
          <Toolbar
            {...bem({ element: "mobile-toolbar" })}
            aria-label={copy.historyToolbar}
            aria-controls={keysetFormId}
            color="vibrant"
            fab={<KeysetSaveFab loading={form.isSubmitting} />}
          >
            <HistoryButtons history={history} disabled={form.isSubmitting} />
          </Toolbar>
          <Toolbar
            {...bem({ element: "toolbar" })}
            aria-label={copy.historyToolbar}
            aria-controls={keysetFormId}
            color="vibrant"
            orientation="vertical"
            fab={<KeysetSaveFab loading={form.isSubmitting} />}
          >
            <HistoryButtons history={history} disabled={form.isSubmitting} vertical />
          </Toolbar>
          <div {...bem({ element: "name-fields" })}>
            <div {...bem({ element: "profile-group" })}>
              <f.Field of={form} path={["profile"]}>
                {(field) => (
                  <AutocompleteField
                    {...bem({ element: "profile" })}
                    label={copy.fields.profile}
                    leadingIcon={<MdSymbol>keyboard_keys</MdSymbol>}
                    ref={field.props.ref}
                    options={
                      field.input && !profileOptions.some((option) => option.value === field.input)
                        ? [...profileOptions, { value: field.input, label: field.input }]
                        : profileOptions
                    }
                    value={field.input ?? ""}
                    onValueChange={field.onChange}
                    placeholder={copy.fields.profilePlaceholder}
                    required
                    disabled={form.isSubmitting && !form.isValidating}
                    error={f.getDeepError(form, { path: ["profile"] }) ?? undefined}
                  />
                )}
              </f.Field>
              <Button
                ref={addProfileRef}
                type="button"
                color="text"
                size="extra-small"
                icon={<MdSymbol>add</MdSymbol>}
                disabled={form.isSubmitting}
                onClick={() => dispatch(modalOpened("profile"))}
              >
                {copy.fields.addProfile}
              </Button>
            </div>
            <f.Field of={form} path={["colorway"]}>
              {(field) => (
                <TextField
                  {...field.props}
                  {...bem({ element: "colorway" })}
                  label={copy.fields.colorway}
                  leadingIcon={<MdSymbol>palette</MdSymbol>}
                  value={field.input}
                  required
                  disabled={form.isSubmitting && !form.isValidating}
                  error={f.getDeepError(form, { path: ["colorway"] }) ?? undefined}
                />
              )}
            </f.Field>
            <f.Field of={form} path={["revision"]}>
              {(field) => (
                <TextField
                  {...field.props}
                  {...bem({ element: "revision" })}
                  label={copy.fields.revision}
                  leadingIcon={<MdSymbol>change_history</MdSymbol>}
                  supportingText={copy.fields.revisionExample}
                  value={field.input ?? ""}
                  disabled={form.isSubmitting}
                  error={f.getDeepError(form, { path: ["revision"] }) ?? undefined}
                />
              )}
            </f.Field>
          </div>
          <div {...bem({ element: "designer-status-fields" })}>
            <div {...bem({ element: "designers-group" })}>
              <f.Field of={form} path={["designers"]}>
                {(field) => {
                  const selected = field.input ?? [];
                  const missingOptions = selected
                    .filter((name) => !designerOptions.some((option) => option.value === name))
                    .map((name) => ({ value: name, label: name }));
                  return (
                    <AutocompleteField
                      label={copy.fields.designers}
                      leadingIcon={<MdSymbol>person</MdSymbol>}
                      ref={field.props.ref}
                      options={[...designerOptions, ...missingOptions]}
                      multiple
                      value={selected}
                      onValueChange={(values) => field.onChange([...values])}
                      required
                      disabled={form.isSubmitting && !form.isValidating}
                      error={f.getDeepError(form, { path: ["designers"] }) ?? undefined}
                    />
                  );
                }}
              </f.Field>
              <Button
                ref={addDesignerRef}
                type="button"
                color="text"
                size="extra-small"
                icon={<MdSymbol>add</MdSymbol>}
                disabled={form.isSubmitting}
                onClick={() => dispatch(modalOpened("designer"))}
              >
                {copy.fields.addDesigner}
              </Button>
            </div>
            <f.Field of={form} path={["status_override"]}>
              {(field) => (
                <AutocompleteField
                  label={copy.fields.statusOverride}
                  supportingText={copy.fields.statusOverrideHelp}
                  ref={field.props.ref}
                  options={statusOptions}
                  value={field.input ?? "automatic"}
                  onValueChange={(value) =>
                    field.onChange(value === "automatic" || !value ? null : value)
                  }
                  disabled={form.isSubmitting}
                  error={f.getDeepError(form, { path: ["status_override"] }) ?? undefined}
                />
              )}
            </f.Field>
          </div>
          <div {...bem({ element: "date-link-fields" })}>
            <f.Field of={form} path={["ic_date"]}>
              {(field) => (
                <ResponsiveDatePicker
                  {...bem({ element: "ic-date", extra: dateDraftClass })}
                  leadingIcon={<MdSymbol>forum</MdSymbol>}
                  label={copy.fields.icDate}
                  ref={field.props.ref}
                  value={field.input || null}
                  onValueChange={(value) => field.onChange(value ?? "")}
                  required
                  disabled={form.isSubmitting}
                  error={f.getDeepError(form, { path: ["ic_date"] }) ?? undefined}
                />
              )}
            </f.Field>
            <f.Field of={form} path={["details"]}>
              {(field) => (
                <TextField
                  {...field.props}
                  type="url"
                  label={copy.fields.details}
                  leadingIcon={<MdSymbol>link</MdSymbol>}
                  value={field.input}
                  required
                  disabled={form.isSubmitting && !form.isValidating}
                  error={f.getDeepError(form, { path: ["details"] }) ?? undefined}
                />
              )}
            </f.Field>
          </div>
          <f.Field of={form} path={["profile"]}>
            {(profileField) => {
              const selectedProfile = profiles.data.find(({ name }) => name === profileField.input);
              return (
                <div {...bem({ element: "specification-fields" })}>
                  <div {...bem({ element: "specification-group" })}>
                    <f.Field of={form} path={["manufacturer"]}>
                      {(field) => (
                        <AutocompleteField
                          label={copy.fields.manufacturer}
                          supportingText={copy.fields.profileDefaultHelp(
                            selectedProfile?.default_manufacturer,
                          )}
                          ref={field.props.ref}
                          options={
                            field.input &&
                            !manufacturerOptions.some((option) => option.value === field.input)
                              ? [...manufacturerOptions, { value: field.input, label: field.input }]
                              : manufacturerOptions
                          }
                          value={field.input ?? ""}
                          onValueChange={(value) => field.onChange(value || null)}
                          disabled={form.isSubmitting}
                        />
                      )}
                    </f.Field>
                    <Button
                      ref={addManufacturerRef}
                      type="button"
                      color="text"
                      size="extra-small"
                      icon={<MdSymbol>add</MdSymbol>}
                      disabled={form.isSubmitting}
                      onClick={() => dispatch(modalOpened("manufacturer"))}
                    >
                      {copy.fields.addManufacturer}
                    </Button>
                  </div>
                  <div {...bem({ element: "specification-group" })}>
                    <f.Field of={form} path={["material"]}>
                      {(field) => (
                        <AutocompleteField
                          label={copy.fields.material}
                          supportingText={copy.fields.profileDefaultHelp(
                            selectedProfile?.default_material,
                          )}
                          ref={field.props.ref}
                          options={
                            field.input &&
                            !materialOptions.some((option) => option.value === field.input)
                              ? [...materialOptions, { value: field.input, label: field.input }]
                              : materialOptions
                          }
                          value={field.input ?? ""}
                          onValueChange={(value) => field.onChange(value || null)}
                          disabled={form.isSubmitting}
                        />
                      )}
                    </f.Field>
                    <Button
                      ref={addMaterialRef}
                      type="button"
                      color="text"
                      size="extra-small"
                      icon={<MdSymbol>add</MdSymbol>}
                      disabled={form.isSubmitting}
                      onClick={() => dispatch(modalOpened("material"))}
                    >
                      {copy.fields.addMaterial}
                    </Button>
                  </div>
                  <f.Field of={form} path={["sculpt"]}>
                    {(field) => (
                      <TextField
                        {...field.props}
                        label={copy.fields.sculpt}
                        supportingText={copy.fields.sculptHelp(selectedProfile?.default_sculpt)}
                        value={field.input ?? ""}
                        disabled={form.isSubmitting}
                        error={f.getDeepError(form, { path: ["sculpt"] }) ?? undefined}
                      />
                    )}
                  </f.Field>
                </div>
              );
            }}
          </f.Field>
          <f.Field of={form} path={["thumbnail"]}>
            {(field) => (
              <FileOrUrlInput
                ref={field.props.ref}
                label={copy.fields.thumbnail}
                accept="image/*"
                value={field.input ?? null}
                onValueChange={(value) => {
                  onThumbnailChange?.();
                  field.onChange(value ?? undefined);
                  seed.onChange(null);
                  setSeedError(false);
                  setThumbnailValidationError(undefined);
                }}
                required
                disabled={form.isSubmitting && !form.isValidating}
                error={
                  (thumbnailTooLarge
                    ? copy.imageTooLarge(formatMegabytes(imageUploadLimits.thumbnail))
                    : undefined) ??
                  f.getDeepError(form, { path: ["thumbnail"] }) ??
                  thumbnailValidationError ??
                  thumbnailError
                }
              >
                <ImagePreview value={field.input ?? null} label={copy.imagePreview} crop />
                {!thumbnailValidationError && (candidateOptions || seedError) && (
                  <fieldset {...bem({ element: "seed-colours" })} disabled={form.isSubmitting}>
                    <legend>{copy.fields.seedColour}</legend>
                    <p {...bem({ element: "seed-help" })}>{copy.fields.seedColourHelp}</p>
                    {candidateOptions && candidateImage ? (
                      <ClientOnly fallback={<SeedCandidatesLoading />}>
                        <QueryErrorResetBoundary>
                          {() => (
                            <CatchBoundary
                              getResetKey={() => JSON.stringify(candidateOptions.queryKey)}
                              onCatch={(error) =>
                                console.error("Could not find thumbnail colours.", error)
                              }
                              errorComponent={SeedCandidatesError}
                            >
                              <Suspense fallback={<SeedCandidatesLoading />}>
                                <SeedCandidates
                                  image={candidateImage}
                                  keysetId={keysetId}
                                  value={seedValue}
                                  savedColour={
                                    candidateImage === initialInput?.thumbnail
                                      ? (initialInput.seed_color ?? null)
                                      : null
                                  }
                                  disabled={form.isSubmitting}
                                  onChange={seed.onChange}
                                />
                              </Suspense>
                            </CatchBoundary>
                          )}
                        </QueryErrorResetBoundary>
                      </ClientOnly>
                    ) : (
                      <p {...bem({ element: "seed-message" })} role="alert">
                        {copy.fields.seedColourError}
                      </p>
                    )}
                  </fieldset>
                )}
              </FileOrUrlInput>
            )}
          </f.Field>
          <div {...bem({ element: "section" })}>
            <fieldset {...bem({ element: "section-group" })}>
              <legend {...bem({ element: "section-label" })}>{copy.fields.groupBuy}</legend>
              <div {...bem({ element: "section-content" })}>
                <div {...bem({ element: "gb-fields" })}>
                  <f.Field of={form} path={["gb_launch"]}>
                    {(dateField) => (
                      <f.Field of={form} path={["gb_launch_precision"]}>
                        {(precisionField) => (
                          <PrecisionDatePicker
                            className={dateDraftClass}
                            leadingIcon={<MdSymbol>start</MdSymbol>}
                            label={copy.fields.gbStart}
                            ref={dateField.props.ref}
                            value={dateField.input ?? null}
                            onValueChange={dateField.onChange}
                            precision={precisionField.input ?? "day"}
                            onPrecisionChange={precisionField.onChange}
                            disabled={form.isSubmitting}
                            error={f.getDeepError(form, { path: ["gb_launch"] }) ?? undefined}
                          />
                        )}
                      </f.Field>
                    )}
                  </f.Field>
                  <f.Field of={form} path={["gb_end"]}>
                    {(field) => (
                      <ResponsiveDatePicker
                        {...bem({ element: "gb-end", extra: dateDraftClass })}
                        leadingIcon={<MdSymbol>horizontal_align_right</MdSymbol>}
                        label={copy.fields.gbEnd}
                        ref={field.props.ref}
                        value={field.input ?? null}
                        onValueChange={field.onChange}
                        disabled={form.isSubmitting && !form.isValidating}
                        error={f.getDeepError(form, { path: ["gb_end"] }) ?? undefined}
                      />
                    )}
                  </f.Field>
                </div>
              </div>
            </fieldset>
          </div>
          <div {...bem({ element: "section" })}>
            <fieldset {...bem({ element: "section-group" })}>
              <legend {...bem({ element: "section-label" })}>{copy.fields.shipping}</legend>
              <div {...bem({ element: "section-content" })}>
                <div {...bem({ element: "eta-fields" })}>
                  <f.Field of={form} path={["eta"]}>
                    {(dateField) => (
                      <f.Field of={form} path={["eta_precision"]}>
                        {(precisionField) => (
                          <PrecisionDatePicker
                            className={dateDraftClass}
                            leadingIcon={<MdSymbol>share_eta</MdSymbol>}
                            label={copy.fields.eta}
                            ref={dateField.props.ref}
                            value={dateField.input ?? null}
                            onValueChange={dateField.onChange}
                            precision={precisionField.input ?? "day"}
                            onPrecisionChange={precisionField.onChange}
                            disabled={form.isSubmitting}
                            error={f.getDeepError(form, { path: ["eta"] }) ?? undefined}
                          />
                        )}
                      </f.Field>
                    )}
                  </f.Field>
                  <f.Field of={form} path={["original_eta"]}>
                    {(dateField) => (
                      <f.Field of={form} path={["original_eta_precision"]}>
                        {(precisionField) => (
                          <PrecisionDatePicker
                            className={dateDraftClass}
                            leadingIcon={<MdSymbol>history</MdSymbol>}
                            label={copy.fields.originalEta}
                            ref={dateField.props.ref}
                            value={dateField.input ?? null}
                            onValueChange={dateField.onChange}
                            precision={precisionField.input ?? "day"}
                            onPrecisionChange={precisionField.onChange}
                            disabled={form.isSubmitting}
                            error={f.getDeepError(form, { path: ["original_eta"] }) ?? undefined}
                          />
                        )}
                      </f.Field>
                    )}
                  </f.Field>
                </div>
                <div {...bem({ element: "shipping-fields" })}>
                  <f.Field of={form} path={["shipped"]}>
                    {(field) => (
                      <fieldset {...bem({ element: "shipped" })} disabled={form.isSubmitting}>
                        <legend>{copy.fields.shippingStatus}</legend>
                        <RadioButton
                          name={field.props.name}
                          value="unknown"
                          checked={field.input === null}
                          onChange={() => field.onChange(null)}
                        >
                          {copy.fields.unknownShipping}
                        </RadioButton>
                        <RadioButton
                          name={field.props.name}
                          value="not-shipped"
                          checked={field.input === false}
                          onChange={() => field.onChange(false)}
                        >
                          {copy.fields.notShipped}
                        </RadioButton>
                        <RadioButton
                          name={field.props.name}
                          value="shipped"
                          checked={field.input === true}
                          onChange={() => field.onChange(true)}
                        >
                          {copy.fields.shipped}
                        </RadioButton>
                      </fieldset>
                    )}
                  </f.Field>
                  <f.Field of={form} path={["shipped"]}>
                    {(shippedField) => (
                      <f.Field of={form} path={["ship_date"]}>
                        {(dateField) => (
                          <f.Field of={form} path={["ship_date_precision"]}>
                            {(precisionField) => (
                              <PrecisionDatePicker
                                className={dateDraftClass}
                                leadingIcon={<MdSymbol>local_shipping</MdSymbol>}
                                label={copy.fields.shipDate}
                                ref={dateField.props.ref}
                                value={dateField.input ?? null}
                                onValueChange={dateField.onChange}
                                precision={precisionField.input ?? "day"}
                                onPrecisionChange={precisionField.onChange}
                                disabled={form.isSubmitting || shippedField.input !== true}
                                error={f.getDeepError(form, { path: ["ship_date"] }) ?? undefined}
                              />
                            )}
                          </f.Field>
                        )}
                      </f.Field>
                    )}
                  </f.Field>
                </div>
              </div>
            </fieldset>
          </div>
          <Listings
            form={form}
            onEdit={setListingDialog}
            onAddVendor={() => dispatch(modalOpened("vendor"))}
            addVendorRef={addVendorRef}
            onAddRegion={() => dispatch(modalOpened("region"))}
            addRegionRef={addRegionRef}
          />
          <KitPrices form={form} onEdit={setKitPriceDialog} />
          <Colours
            form={form}
            catalogue={colours.data}
            onAddColour={() => setColourDialog(true)}
            onCreateColour={() => setCreateColourDialog(true)}
            onAddSystem={() => setColourSystemDialog(true)}
            createColourRef={createColourRef}
            addSystemRef={addColourSystemRef}
          />
          <f.Field of={form} path={["notes"]}>
            {(field) => (
              <MarkdownEditor
                leadingIcon={<MdSymbol>notes</MdSymbol>}
                label={copy.fields.notes}
                ref={field.props.ref}
                value={field.input ?? ""}
                onValueChange={field.onChange}
                disabled={form.isSubmitting}
                error={f.getDeepError(form, { path: ["notes"] }) ?? undefined}
              />
            )}
          </f.Field>
          <SupplementalImages
            form={form}
            addRef={addImageRef}
            tooLarge={imagesTooLarge}
            onEdit={setImageDialog}
          />
          <f.Field of={form} path={["sales_graph"]}>
            {(field) => (
              <FileOrUrlInput
                ref={field.props.ref}
                label={copy.fields.salesImage}
                accept="image/*"
                value={field.input ?? null}
                onValueChange={(value) => field.onChange(value)}
                disabled={form.isSubmitting && !form.isValidating}
                error={
                  exceedsUploadLimit(field.input, "salesGraph")
                    ? copy.imageTooLarge(formatMegabytes(imageUploadLimits.salesGraph))
                    : (f.getDeepError(form, { path: ["sales_graph"] }) ?? undefined)
                }
              >
                <div {...bem({ element: "sales-image-content" })}>
                  <ImagePreview value={field.input ?? null} label={copy.salesImagePreview} />
                  {field.input && (
                    <Button
                      color="text"
                      size="extra-small"
                      disabled={form.isSubmitting}
                      onClick={() => {
                        field.onChange(null);
                        salesThirdPartyRef.current?.focus();
                      }}
                    >
                      {copy.fields.removeSalesImage}
                    </Button>
                  )}
                  <f.Field of={form} path={["sales_graph_third_party"]}>
                    {(thirdParty) => (
                      <Checkbox
                        {...thirdParty.props}
                        ref={mergeRefs(thirdParty.props.ref, salesThirdPartyRef)}
                        checked={thirdParty.input === true}
                        disabled={form.isSubmitting}
                      >
                        {copy.fields.salesImageThirdParty}
                      </Checkbox>
                    )}
                  </f.Field>
                </div>
              </FileOrUrlInput>
            )}
          </f.Field>
        </f.Form>
      </FieldRequirements>
      {imageDialog !== null && (
        <SupplementalImageDialog
          form={form}
          index={imageDialog}
          onClose={() => setImageDialog(null)}
        />
      )}
      {listingDialog !== null && (
        <ListingDialog
          form={form}
          index={listingDialog}
          vendors={vendors.data.map(({ name }) => ({ value: name, label: name }))}
          regions={regions.data.map(({ name }) => ({ value: name, label: name }))}
          onClose={() => setListingDialog(null)}
        />
      )}
      {kitPriceDialog !== null && (
        <KitPriceDialog
          form={form}
          index={kitPriceDialog}
          onClose={() => setKitPriceDialog(null)}
        />
      )}
      {colourDialog && (
        <ColourDialog form={form} colours={colours.data} onClose={() => setColourDialog(false)} />
      )}
      {createColourDialog && (
        <ColourForm
          supabase={supabase}
          systems={colourSystems.data}
          onClose={() => {
            setCreateColourDialog(false);
            queueMicrotask(() => createColourRef.current?.focus());
          }}
        />
      )}
      {colourSystemDialog && (
        <SystemForm
          supabase={supabase}
          onClose={() => {
            setColourSystemDialog(false);
            queueMicrotask(() => addColourSystemRef.current?.focus());
          }}
        />
      )}
      <ProfileDialogs onClose={() => queueMicrotask(() => addProfileRef.current?.focus())} />
      <DesignerDialogs onClose={() => queueMicrotask(() => addDesignerRef.current?.focus())} />
      <ManufacturerDialogs
        onClose={() => queueMicrotask(() => addManufacturerRef.current?.focus())}
      />
      <MaterialDialogs onClose={() => queueMicrotask(() => addMaterialRef.current?.focus())} />
      <VendorDialogs onClose={() => queueMicrotask(() => addVendorRef.current?.focus())} />
      <RegionDialogs onClose={() => queueMicrotask(() => addRegionRef.current?.focus())} />
    </>
  );
}
