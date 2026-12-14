import * as f from "@formisch/react";
import { useMutation } from "@tanstack/react-query";
import { useEffect, useId } from "react";
import * as v from "valibot";

import * as copy from "#/routes/_signed-in/manage/data/colours/-copy";
import {
  saveColour,
  saveColourSystem,
  type Colour,
  type ColourSystem,
} from "#/routes/_signed-in/manage/data/colours/-query";
import { Button } from "#/shared/components/buttons/button";
import { FabMenu, FabMenuItem } from "#/shared/components/buttons/fab-menu";
import { ColorField } from "#/shared/components/color-picker";
import { normalizeHex } from "#/shared/components/color-picker/hct";
import { Dialog, DialogContent } from "#/shared/components/dialog";
import { MenuItem } from "#/shared/components/menu";
import { MdSymbol } from "#/shared/components/symbol";
import { TextField } from "#/shared/components/text-field";
import { AutocompleteField } from "#/shared/components/text-field/autocomplete-field";
import { useAppDispatch, useAppSelector } from "#/shared/store/hooks";
import { modalClosed, modalOpened, selectModalProps } from "#/shared/store/ui";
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

export function CreateColourFab() {
  const dispatch = useAppDispatch();
  const createColour = () => dispatch(modalOpened("colour"));
  const createSystem = () => dispatch(modalOpened("colourSystem"));
  return (
    <FabMenu
      color="tertiary"
      size="medium"
      icon={<MdSymbol>add</MdSymbol>}
      aria-label={copy.createMenu}
      mobileMenu={
        <>
          <FabMenuItem icon={<MdSymbol>format_color_fill</MdSymbol>} onClick={createColour}>
            {copy.colour}
          </FabMenuItem>
          <FabMenuItem icon={<MdSymbol>palette</MdSymbol>} onClick={createSystem}>
            {copy.system}
          </FabMenuItem>
        </>
      }
      webMenu={
        <>
          <MenuItem icon={<MdSymbol>format_color_fill</MdSymbol>} onClick={createColour}>
            {copy.colour}
          </MenuItem>
          <MenuItem icon={<MdSymbol>palette</MdSymbol>} onClick={createSystem}>
            {copy.system}
          </MenuItem>
        </>
      }
    />
  );
}

interface ColourDialogsProps {
  supabase: AppSupabaseClient;
  systems: ReadonlyArray<ColourSystem>;
}

export function ColourDialogs({ supabase, systems }: ColourDialogsProps) {
  const dispatch = useAppDispatch();
  const colour = useAppSelector((state) => selectModalProps(state, "colour"));
  const system = useAppSelector((state) => selectModalProps(state, "colourSystem"));

  useEffect(
    () => () => {
      dispatch(modalClosed("colour"));
      dispatch(modalClosed("colourSystem"));
    },
    [dispatch],
  );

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
                  name={field.props.name}
                  ref={field.props.ref}
                  options={options}
                  value={field.input}
                  onValueChange={field.onChange}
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
                    onBlur={onBlur}
                    label={copy.hex}
                    supportingText={copy.hexHint}
                    disabled={mutation.isPending}
                    value={field.input}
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
