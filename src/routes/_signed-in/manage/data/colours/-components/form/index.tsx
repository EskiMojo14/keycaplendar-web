import * as f from "@formisch/react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useId, useRef, useState } from "react";
import * as v from "valibot";

import * as copy from "#/routes/_signed-in/manage/data/colours/-copy";
import { lookUpColourHex } from "#/routes/_signed-in/manage/data/colours/-hex-lookup";
import {
  saveColour,
  saveColourSystem,
  type Colour,
  type ColourSystem,
} from "#/routes/_signed-in/manage/data/colours/-query";
import { Button } from "#/shared/components/buttons/button";
import { Checkbox } from "#/shared/components/checkbox";
import { ColorField } from "#/shared/components/color-picker";
import { normalizeHex } from "#/shared/components/color-picker/hct";
import { Dialog, DialogContent } from "#/shared/components/dialog";
import { FieldRequirements } from "#/shared/components/field-requirements";
import { TextField } from "#/shared/components/text-field";
import { AutocompleteField } from "#/shared/components/text-field/autocomplete-field";
import { colourCodeExample, normalizeColourCode } from "#/shared/lib/colour-codes";
import { useAppDispatch, useAppSelector } from "#/shared/store/hooks";
import { modalClosed, selectModalProps } from "#/shared/store/ui";
import type { AppSupabaseClient } from "#types/supabase";

const systemSchema = v.object({
  name: v.pipe(v.string(), v.trim(), v.nonEmpty(copy.required)),
});

const colourFields = v.object({
  system_name: v.pipe(v.string(), v.nonEmpty(copy.required)),
  code: v.pipe(v.string(), v.trim(), v.nonEmpty(copy.required)),
  hex: v.pipe(
    v.string(),
    v.trim(),
    v.regex(/^$|^#?(?:[\da-f]{3}|[\da-f]{6})$/i, copy.invalidHex),
    v.transform((value) => (value ? normalizeHex(value) : value)),
  ),
  allow_copy: v.boolean(),
});

// Codes are saved in their system's standard form, so `100c` and `100 C` are one colour.
const colourSchema = v.pipe(
  colourFields,
  v.forward(
    v.partialCheck(
      [["system_name"], ["code"]],
      (colour) => normalizeColourCode(colour).success,
      (issue) => {
        const { system_name } = issue.input;
        return copy.invalidCode(system_name, colourCodeExample(system_name) ?? "");
      },
    ),
    ["code"],
  ),
  v.transform((colour) => {
    const normalized = normalizeColourCode(colour);
    return normalized.success ? { ...colour, code: normalized.code } : colour;
  }),
);

interface ColourDialogsProps {
  supabase: AppSupabaseClient;
  systems: ReadonlyArray<ColourSystem>;
}

export function ColourDialogs({ supabase, systems }: ColourDialogsProps) {
  const dispatch = useAppDispatch();
  const colour = useAppSelector((state) => selectModalProps(state, "colour"));
  const system = useAppSelector((state) => selectModalProps(state, "colourSystem"));

  return (
    <>
      {colour && (
        <ColourForm
          supabase={supabase}
          systems={systems}
          original={colour.original}
          onClose={() => dispatch(modalClosed("colour"))}
        />
      )}
      {system && (
        <SystemForm
          supabase={supabase}
          original={system.original}
          onClose={() => dispatch(modalClosed("colourSystem"))}
        />
      )}
    </>
  );
}

interface SystemFormProps {
  supabase: AppSupabaseClient;
  original?: ColourSystem;
  onClose: () => void;
}

export function SystemForm({ supabase, original, onClose }: SystemFormProps) {
  const id = useId();
  const form = f.useForm({
    schema: systemSchema,
    initialInput: { name: original?.name ?? "" },
  });
  const mutation = useMutation({
    ...saveColourSystem(supabase, original?.name),
    onError: (error) => console.error("Could not save colour system", error),
  });
  return (
    <Dialog
      open
      closedby="closerequest"
      onClose={onClose}
      onCancel={(event) => {
        if (form.isSubmitting) event.preventDefault();
      }}
    >
      {({ close, requestClose }) => (
        <DialogContent
          title={original ? copy.editSystem : copy.createSystem}
          error={mutation.isError ? copy.saveError : undefined}
          actions={
            <>
              <Button color="text" disabled={form.isSubmitting} onClick={() => requestClose()}>
                {copy.cancel}
              </Button>
              <Button type="submit" form={id} loading={form.isSubmitting}>
                {original ? copy.save : copy.create}
              </Button>
            </>
          }
        >
          <FieldRequirements marking="optional">
            <f.Form
              id={id}
              className="data-management-form"
              of={form}
              onSubmit={({ name }) => mutation.mutateAsync(name).then(() => close())}
            >
              <f.Field of={form} path={["name"]}>
                {(field) => (
                  <TextField
                    {...field.props}
                    variant="outlined"
                    label={copy.nameLabel}
                    required
                    disabled={form.isSubmitting}
                    value={field.input}
                    error={f.getDeepError(form, { path: ["name"] }) ?? undefined}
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

interface ColourFormProps {
  supabase: AppSupabaseClient;
  systems: ReadonlyArray<ColourSystem>;
  original?: Colour;
  onClose: () => void;
}

export function ColourForm({ supabase, systems, original, onClose }: ColourFormProps) {
  const id = useId();
  const form = f.useForm({
    schema: colourSchema,
    initialInput: {
      system_name: original?.system_name ?? "",
      code: original?.code ?? "",
      hex: original?.hex ?? "",
      allow_copy: original?.allow_copy ?? false,
    },
  });
  const mutation = useMutation({
    ...saveColour(supabase, original),
    onError: (error) => console.error("Could not save colour", error),
  });
  const options = systems.map((system) => ({ value: system.name, label: system.name }));
  const suggestHex = useHexSuggestion(form, systems);

  /**
   * The code as the editor last typed it, so choosing another system
   * standardises that rather than another system's form of it.
   */
  const typedCode = useRef(original?.code ?? "");

  /**
   * Shows the typed code in its system's standard form, such as `100c` as
   * `100 C`, or as typed when it does not fit the system.
   */
  function standardiseCode() {
    const normalized = normalizeColourCode({
      system_name: f.getInput(form, { path: ["system_name"] }) ?? "",
      code: typedCode.current,
    });
    const code = normalized.success && normalized.code ? normalized.code : typedCode.current;
    if (code !== f.getInput(form, { path: ["code"] })) {
      f.setInput(form, { path: ["code"], input: code });
    }
  }

  return (
    <Dialog
      open
      closedby="closerequest"
      onClose={onClose}
      onCancel={(event) => {
        if (form.isSubmitting) event.preventDefault();
      }}
    >
      {({ close, requestClose }) => (
        <DialogContent
          title={original ? copy.editColour : copy.createColour}
          error={mutation.isError ? copy.saveError : undefined}
          actions={
            <>
              <Button color="text" disabled={form.isSubmitting} onClick={() => requestClose()}>
                {copy.cancel}
              </Button>
              <Button type="submit" form={id} loading={form.isSubmitting}>
                {original ? copy.save : copy.create}
              </Button>
            </>
          }
        >
          <FieldRequirements marking="optional">
            <f.Form
              id={id}
              className="data-management-form"
              of={form}
              onSubmit={async ({ hex, ...colour }) => {
                // Enter or a click on Create can submit before a lookup has started or finished.
                const settled = await suggestHex.settledHex(hex);
                await mutation.mutateAsync({ ...colour, hex: settled || null });
                close();
              }}
            >
              {/* Fields must remain enabled during validation so Formisch can focus errors. */}
              {/* The system and code together identify the colour. */}
              <div className="data-management-form__connected">
                <f.Field of={form} path={["system_name"]}>
                  {(field) => (
                    <AutocompleteField
                      label={copy.system}
                      connectedEdges={["block-end"]}
                      variant="outlined"
                      ref={field.props.ref}
                      options={options}
                      value={field.input ?? ""}
                      onValueChange={(value) => {
                        field.onChange(value);
                        standardiseCode();
                        void suggestHex.lookUp();
                      }}
                      required
                      disabled={mutation.isPending}
                      error={f.getDeepError(form, { path: ["system_name"] }) ?? undefined}
                    />
                  )}
                </f.Field>
                <f.Field of={form} path={["code"]}>
                  {(field) => (
                    <TextField
                      {...field.props}
                      onChange={(event) => {
                        typedCode.current = event.currentTarget.value;
                        field.props.onChange(event);
                      }}
                      onBlur={() => {
                        field.props.onBlur();
                        standardiseCode();
                        void suggestHex.lookUp();
                      }}
                      variant="outlined"
                      label={copy.code}
                      supportingText={codeHint(f.getInput(form, { path: ["system_name"] }) ?? "")}
                      connectedEdges={["block-start"]}
                      required
                      disabled={mutation.isPending}
                      value={field.input}
                      error={f.getDeepError(form, { path: ["code"] }) ?? undefined}
                    />
                  )}
                </f.Field>
              </div>
              <f.Field of={form} path={["hex"]}>
                {(field) => {
                  const { onBlur, onChange: _onChange, ...fieldProps } = field.props;
                  return (
                    <ColorField
                      {...fieldProps}
                      variant="outlined"
                      onBlur={onBlur}
                      label={copy.hex}
                      supportingText={suggestHex.hint(field.input ?? "")}
                      disabled={mutation.isPending}
                      value={field.input ?? ""}
                      onValueChange={field.onChange}
                      error={f.getDeepError(form, { path: ["hex"] }) ?? undefined}
                    />
                  );
                }}
              </f.Field>
              <f.Field of={form} path={["allow_copy"]}>
                {(field) => (
                  <Checkbox
                    name="allow_copy"
                    checked={field.input}
                    disabled={mutation.isPending}
                    onChange={field.props.onChange}
                  >
                    {copy.allowCopy}
                  </Checkbox>
                )}
              </f.Field>
            </f.Form>
          </FieldRequirements>
        </DialogContent>
      )}
    </Dialog>
  );
}

type ColourFormStore = f.FormStore<typeof colourSchema>;

function codeHint(systemName: string) {
  const example = colourCodeExample(systemName);
  return example === undefined ? undefined : copy.codeHint(example);
}

function keyOf(colour: { system_name: string; code: string }) {
  return JSON.stringify([colour.system_name, colour.code]);
}

/**
 * Fills the hex field from the stored lookup once a known system and a code
 * are entered. It replaces only an empty hex or one it filled itself, so a hex
 * the editor typed, or the colour already had, is kept. A hex it filled for
 * another system or code is cleared as soon as either changes.
 */
function useHexSuggestion(form: ColourFormStore, systems: ReadonlyArray<ColourSystem>) {
  const queryClient = useQueryClient();
  const filled = useRef<string | null>(null);
  /**
   * The latest lookup, keyed by its system and code, so a repeat reuses it.
   * It starts as the colour's own, so a saved colour is looked up only once
   * its system or code changes.
   */
  const latest = useRef<{ key: string; promise: Promise<void> } | null>({
    key: keyOf(current()),
    promise: Promise.resolve(),
  });
  const [suggestion, setSuggestion] = useState<{ hex: string; systemName: string } | null>(null);

  function current() {
    return {
      system_name: f.getInput(form, { path: ["system_name"] }) ?? "",
      code: (f.getInput(form, { path: ["code"] }) ?? "").trim(),
      hex: f.getInput(form, { path: ["hex"] }) ?? "",
    };
  }

  function replaceable(hex: string) {
    return !hex || hex === filled.current;
  }

  function fill(hex: string | null, systemName: string) {
    filled.current = hex;
    setSuggestion(hex ? { hex, systemName } : null);
    f.setInput(form, { path: ["hex"], input: hex ?? "" });
  }

  function lookUp(): Promise<void> {
    const colour = current();
    const key = keyOf(colour);
    if (latest.current?.key === key) return latest.current.promise;
    latest.current = null;
    if (!replaceable(colour.hex)) return Promise.resolve();
    if (colour.hex) fill(null, colour.system_name);
    if (!colour.code || !systems.some((system) => system.name === colour.system_name)) {
      return Promise.resolve();
    }
    const promise = request(colour, key);
    latest.current = { key, promise };
    return promise;
  }

  async function request(colour: { system_name: string; code: string }, key: string) {
    let hex: string | null;
    try {
      hex = await queryClient.query(lookUpColourHex(colour));
    } catch (error) {
      if (latest.current?.key !== key) return;
      // The lookup is only a convenience, so the editor can still enter the hex themselves.
      console.error("Could not look up a colour hex", error);
      // Let the next blur or submission try again.
      latest.current = null;
      return;
    }
    // Ignore a result for a system or code that has changed since, or a hex typed meanwhile.
    if (latest.current?.key !== key) return;
    const now = current();
    if (keyOf(now) !== key) {
      latest.current = null;
      return;
    }
    if (replaceable(now.hex)) fill(hex, colour.system_name);
  }

  /**
   * The hex to save once any lookup for the current system and code has
   * finished: the lookup's, if it filled the field, or else `validated`.
   */
  async function settledHex(validated: string) {
    await lookUp();
    const result = v.safeParse(colourFields.entries.hex, current().hex);
    return result.success ? result.output : validated;
  }

  function hint(hex: string) {
    if (suggestion && hex === suggestion.hex) return copy.hexSuggestedHint(suggestion.systemName);
    return copy.hexHint;
  }

  return { lookUp, settledHex, hint };
}
