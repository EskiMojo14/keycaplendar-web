import * as f from "@formisch/react";
import type { RefObject } from "react";
import * as v from "valibot";

import * as copy from "#/routes/_signed-in/manage/keysets/-components/form/copy";
import { supplementalImageSchema } from "#/routes/_signed-in/manage/keysets/-constants";
import type { keysetFormSchema } from "#/routes/_signed-in/manage/keysets/-constants";

import { ImageDialog } from "./dialog";
import { ImageList } from "./list";

type KeysetFormStore = f.FormStore<typeof keysetFormSchema>;

const path = ["supplemental_images"] as const;

interface SupplementalImagesProps {
  form: KeysetFormStore;
  addRef: RefObject<HTMLButtonElement | null>;
  tooLarge: boolean;
  onEdit: (index: number | "new") => void;
}

export function SupplementalImages({ form, addRef, tooLarge, onEdit }: SupplementalImagesProps) {
  const fieldArray = f.useFieldArray(form, { path });
  const values = f.useField(form, { path }).input ?? [];
  return (
    <ImageList
      label={copy.fields.supplementalImages}
      addLabel={copy.fields.addSupplementalImage}
      addRef={addRef}
      items={fieldArray.items.map((id, index) => {
        const image = values[index];
        if (image === undefined) throw new Error("Supplemental image is missing.");
        return {
          id,
          image,
          error: v.safeParse(supplementalImageSchema, image).issues?.[0].message,
        };
      })}
      disabled={form.isSubmitting}
      tooLarge={tooLarge}
      onEdit={onEdit}
      onMove={(from, to) => f.move(form, { path, from, to })}
      onRemove={(at) => f.remove(form, { path, at })}
    />
  );
}

interface SupplementalImageDialogProps {
  form: KeysetFormStore;
  index: number | "new";
  onClose: () => void;
}

export function SupplementalImageDialog({ form, index, onClose }: SupplementalImageDialogProps) {
  const images = f.getInput(form, { path }) ?? [];
  return (
    <ImageDialog
      title={index === "new" ? copy.fields.addSupplementalImage : copy.fields.editSupplementalImage}
      previewLabel={copy.supplementalImagePreview}
      kind="supplementalImage"
      schema={supplementalImageSchema}
      initialImage={index === "new" ? null : (images[index] ?? null)}
      onSave={(image) => {
        if (index === "new") f.insert(form, { path, initialInput: image });
        else f.setInput(form, { path: [...path, index], input: image });
      }}
      onClose={onClose}
    />
  );
}
