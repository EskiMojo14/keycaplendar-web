import * as f from "@formisch/react";
import { useId, useRef, useState } from "react";
import * as v from "valibot";

import { supplementalImageSchema } from "#/routes/_signed-in/manage/keysets/-constants";
import type { keysetFormSchema } from "#/routes/_signed-in/manage/keysets/-constants";
import { Button } from "#/shared/components/buttons/button";
import { IconButton } from "#/shared/components/buttons/icon-button";
import { Dialog, DialogContent } from "#/shared/components/dialog";
import { FileOrUrlInput } from "#/shared/components/file-or-url-input";
import type { FileOrUrlValue } from "#/shared/components/file-or-url-input";
import { DraggableList } from "#/shared/components/list/draggable";
import { MdSymbol } from "#/shared/components/symbol";

import * as copy from "./copy";
import { ImagePreview } from "./image-preview";

type KeysetFormStore = f.FormStore<typeof keysetFormSchema>;

function imageName(value: string | File) {
  if (typeof value !== "string") return value.name;
  if (!URL.canParse(value)) return value;
  const url = new URL(value);
  return url.pathname.split("/").filter(Boolean).at(-1) ?? url.hostname;
}

interface SupplementalImagesProps {
  form: KeysetFormStore;
  onEdit: (index: number | "new") => void;
}

export function SupplementalImages({ form, onEdit }: SupplementalImagesProps) {
  const addRef = useRef<HTMLButtonElement>(null);
  const fieldArray = f.useFieldArray(form, { path: ["supplemental_images"] });
  const values = f.getInput(form, { path: ["supplemental_images"] }) ?? [];
  const items = fieldArray.items.map((id, index) => {
    const value = values[index];
    if (value === undefined) throw new Error("Supplemental image is missing.");
    return { id, value, name: imageName(value) };
  });
  return (
    <section
      className="keyset-form__section keyset-form__supplemental-images"
      aria-label={copy.fields.supplementalImages}
    >
      <h2 className="keyset-form__section-label">{copy.fields.supplementalImages}</h2>
      {items.length > 0 && (
        <DraggableList
          label={copy.fields.supplementalImages}
          items={items}
          getKey={(item) => item.id}
          getText={(item) => item.name}
          disabled={form.isSubmitting}
          onMove={(from, to) => f.move(form, { path: ["supplemental_images"], from, to })}
        >
          {(item, index) => (
            <>
              <div className="keyset-form__supplemental-thumbnail">
                <ImagePreview value={item.value} label="" />
              </div>
              <span className="keyset-form__supplemental-name">{item.name}</span>
              <IconButton
                color="standard"
                tooltip={copy.fields.editNamedSupplementalImage(item.name)}
                disabled={form.isSubmitting}
                icon={<MdSymbol>edit</MdSymbol>}
                onClick={() => onEdit(index)}
              />
              <IconButton
                color="standard"
                tooltip={copy.fields.deleteSupplementalImage(item.name)}
                disabled={form.isSubmitting}
                icon={<MdSymbol>delete</MdSymbol>}
                onClick={() => {
                  f.remove(form, { path: ["supplemental_images"], at: index });
                  queueMicrotask(() => addRef.current?.focus());
                }}
              />
            </>
          )}
        </DraggableList>
      )}
      <Button
        ref={addRef}
        color="text"
        icon={<MdSymbol>add</MdSymbol>}
        disabled={form.isSubmitting}
        onClick={() => onEdit("new")}
      >
        {copy.fields.addSupplementalImage}
      </Button>
    </section>
  );
}

interface SupplementalImageDialogProps {
  form: KeysetFormStore;
  index: number | "new";
  onClose: () => void;
}

export function SupplementalImageDialog({ form, index, onClose }: SupplementalImageDialogProps) {
  const formId = useId();
  const images = f.getInput(form, { path: ["supplemental_images"] }) ?? [];
  const [value, setValue] = useState<FileOrUrlValue>(
    index === "new" ? null : (images[index] ?? null),
  );
  const [position, setPosition] = useState(index === "new" ? images.length : index);
  const [error, setError] = useState<string>();

  return (
    <Dialog open variant="standard" closedby="closerequest" onClose={onClose}>
      {({ close, requestClose }) => (
        <DialogContent
          title={
            index === "new" ? copy.fields.addSupplementalImage : copy.fields.editSupplementalImage
          }
          actions={
            <>
              <Button color="text" onClick={() => requestClose()}>
                {copy.fields.cancel}
              </Button>
              <Button type="submit" form={formId}>
                {copy.fields.saveImage}
              </Button>
            </>
          }
        >
          <form
            id={formId}
            noValidate
            onSubmit={(event) => {
              event.preventDefault();
              const result = v.safeParse(supplementalImageSchema, value);
              if (!result.success) {
                setError(result.issues[0].message);
                return;
              }
              if (index === "new") {
                f.insert(form, { path: ["supplemental_images"], initialInput: result.output });
              } else {
                f.setInput(form, { path: ["supplemental_images", index], input: result.output });
                if (position !== index)
                  f.move(form, { path: ["supplemental_images"], from: index, to: position });
              }
              close();
            }}
          >
            <FileOrUrlInput
              label={copy.fields.supplementalImage}
              accept="image/*"
              required
              value={value}
              onValueChange={(next) => {
                setValue(next);
                setError(undefined);
              }}
              error={error}
            >
              <ImagePreview value={value} label={copy.supplementalImagePreview} />
            </FileOrUrlInput>
            {index !== "new" && images.length > 1 && (
              <label className="keyset-form__supplemental-position">
                {copy.fields.imagePosition}
                <select
                  value={position}
                  onChange={(event) => setPosition(Number(event.target.value))}
                >
                  {images.map((_, option) => (
                    <option key={option} value={option}>
                      {option + 1}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </form>
        </DialogContent>
      )}
    </Dialog>
  );
}
