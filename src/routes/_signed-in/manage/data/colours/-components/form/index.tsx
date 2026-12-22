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
import { ColorField } from "#/shared/components/color-picker";
import { normalizeHex } from "#/shared/components/color-picker/hct";
import { Dialog, DialogContent } from "#/shared/components/dialog";
import { TextField } from "#/shared/components/text-field";
import { AutocompleteField } from "#/shared/components/text-field/autocomplete-field";
import { useAppDispatch, useAppSelector } from "#/shared/store/hooks";
import { modalClosed, selectModalProps } from "#/shared/store/ui";
import type { AppSupabaseClient } from "#types/supabase";

const systemSchema = v.object({
  name: v.pipe(v.string(), v.trim(), v.nonEmpty(copy.required)),
});

const colourSchema = v.object({
  system_name: v.pipe(v.string(), v.nonEmpty(copy.required)),
  code: v.pipe(v.string(), v.trim(), v.nonEmpty(copy.required)),
  hex: v.pipe(
    v.string(),
    v.trim(),
    v.regex(/^$|^#?(?:[\da-f]{3}|[\da-f]{6})$/i, copy.invalidHex),
    v.transform((value) => (value ? normalizeHex(value) : value)),
  ),
});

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
                  variant="filled"
                  label={copy.nameLabel}
                  required
                  disabled={form.isSubmitting}
                  value={field.input}
                  error={f.getDeepError(form, { path: ["name"] }) ?? undefined}
                />
              )}
            </f.Field>
          </f.Form>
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
    },
  });
  const mutation = useMutation({
    ...saveColour(supabase, original),
    onError: (error) => console.error("Could not save colour", error),
  });
  const options = systems.map((system) => ({ value: system.name, label: system.name }));
  const suggestHex = useHexSuggestion(form, systems);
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
          <f.Form
            id={id}
            className="data-management-form"
            of={form}
            onSubmit={({ hex, ...colour }) =>
              mutation.mutateAsync({ ...colour, hex: hex || null }).then(() => close())
            }
          >
            {/* Fields must remain enabled during validation so Formisch can focus errors. */}
            <f.Field of={form} path={["system_name"]}>
              {(field) => (
                <AutocompleteField
                  label={copy.system}
                  variant="filled"
                  ref={field.props.ref}
                  options={options}
                  value={field.input ?? ""}
                  onValueChange={(value) => {
                    field.onChange(value);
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
                  onBlur={() => {
                    field.props.onBlur();
                    void suggestHex.lookUp();
                  }}
                  variant="filled"
                  label={copy.code}
                  required
                  disabled={mutation.isPending}
                  value={field.input}
                  error={f.getDeepError(form, { path: ["code"] }) ?? undefined}
                />
              )}
            </f.Field>
            <f.Field of={form} path={["hex"]}>
              {(field) => {
                const { onBlur, onChange: _onChange, ...fieldProps } = field.props;
                return (
                  <ColorField
                    {...fieldProps}
                    variant="filled"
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
          </f.Form>
        </DialogContent>
      )}
    </Dialog>
  );
}

type ColourFormStore = f.FormStore<typeof colourSchema>;

/**
 * Fills the hex field from the stored lookup once a known system and a code
 * are entered. It replaces only an empty hex or one it filled itself, so a hex
 * the editor typed, or the colour already had, is kept.
 */
function useHexSuggestion(form: ColourFormStore, systems: ReadonlyArray<ColourSystem>) {
  const queryClient = useQueryClient();
  const filled = useRef<string | null>(null);
  const [suggestion, setSuggestion] = useState<{ hex: string; systemName: string } | null>(null);
  const [failed, setFailed] = useState(false);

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

  async function lookUp() {
    const colour = current();
    if (!colour.code || !systems.some((system) => system.name === colour.system_name)) return;
    if (!replaceable(colour.hex)) return;
    let hex: string | null;
    try {
      hex = await queryClient.query(lookUpColourHex(colour));
    } catch (error) {
      console.error("Could not look up a colour hex", error);
      setFailed(true);
      return;
    }
    setFailed(false);
    const latest = current();
    // Ignore a result for a system or code that has changed since, or a hex typed meanwhile.
    if (latest.system_name !== colour.system_name || latest.code !== colour.code) return;
    if (!replaceable(latest.hex)) return;
    filled.current = hex;
    setSuggestion(hex ? { hex, systemName: colour.system_name } : null);
    f.setInput(form, { path: ["hex"], input: hex ?? "" });
  }

  function hint(hex: string) {
    if (suggestion && hex === suggestion.hex) return copy.hexSuggestedHint(suggestion.systemName);
    if (failed && !hex) return copy.hexLookupError;
    return copy.hexHint;
  }

  return { lookUp, hint };
}
