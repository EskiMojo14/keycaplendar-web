import * as f from "@formisch/react";
import { useState, type RefObject } from "react";
import * as v from "valibot";

import * as copy from "#/routes/_signed-in/manage/keysets/-components/form/copy";
import { salesImageFileSchema } from "#/routes/_signed-in/manage/keysets/-constants";
import type { keysetFormSchema } from "#/routes/_signed-in/manage/keysets/-constants";
import { Checkbox } from "#/shared/components/checkbox";

import { ImageDialog } from "./dialog";
import { ImageList } from "./list";

type KeysetFormStore = f.FormStore<typeof keysetFormSchema>;

const path = ["sales_images"] as const;

interface SalesImagesProps {
  form: KeysetFormStore;
  addRef: RefObject<HTMLButtonElement | null>;
  tooLarge: boolean;
  onEdit: (index: number | "new") => void;
}

export function SalesImages({ form, addRef, tooLarge, onEdit }: SalesImagesProps) {
  const fieldArray = f.useFieldArray(form, { path });
  const values = f.useField(form, { path }).input ?? [];
  return (
    <ImageList
      label={copy.fields.salesImages}
      addLabel={copy.fields.addSalesImage}
      addRef={addRef}
      items={fieldArray.items.map((id, index) => {
        const value = values[index];
        if (value?.image === undefined) throw new Error("Sales image is missing.");
        return {
          id,
          image: value.image,
          note: value.third_party ? copy.fields.thirdParty : undefined,
          error: v.safeParse(salesImageFileSchema, value.image).issues?.[0].message,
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

interface SalesImageDialogProps {
  form: KeysetFormStore;
  index: number | "new";
  onClose: () => void;
}

export function SalesImageDialog({ form, index, onClose }: SalesImageDialogProps) {
  const current = index === "new" ? undefined : f.getInput(form, { path })?.[index];
  const [thirdParty, setThirdParty] = useState(current?.third_party ?? false);
  return (
    <ImageDialog
      title={index === "new" ? copy.fields.addSalesImage : copy.fields.editSalesImage}
      previewLabel={copy.salesImagePreview}
      kind="salesGraph"
      schema={salesImageFileSchema}
      initialImage={current?.image ?? null}
      onSave={(image) => {
        const input = { id: current?.id, image, third_party: thirdParty };
        if (index === "new") f.insert(form, { path, initialInput: input });
        else f.setInput(form, { path: [...path, index], input });
      }}
      onClose={onClose}
    >
      <Checkbox
        checked={thirdParty}
        onChange={(event) => setThirdParty(event.currentTarget.checked)}
      >
        {copy.fields.thirdParty}
      </Checkbox>
    </ImageDialog>
  );
}
