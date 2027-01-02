import { useId, useState, type ReactNode } from "react";
import * as v from "valibot";

import * as copy from "#/routes/_signed-in/manage/keysets/-components/form/copy";
import type { supplementalImageSchema } from "#/routes/_signed-in/manage/keysets/-constants";
import {
  exceedsUploadLimit,
  formatMegabytes,
  imageUploadLimits,
  type UploadedImageKind,
} from "#/routes/_signed-in/manage/keysets/-image-limits";
import { Button } from "#/shared/components/buttons/button";
import { Dialog, DialogContent } from "#/shared/components/dialog";
import { FieldRequirements } from "#/shared/components/field-requirements";
import { FileOrUrlInput } from "#/shared/components/file-or-url-input";
import type { FileOrUrlValue } from "#/shared/components/file-or-url-input";

import { ImagePreview } from "./preview";

interface ImageDialogProps {
  title: string;
  previewLabel: string;
  kind: UploadedImageKind;
  schema: typeof supplementalImageSchema;
  initialImage: FileOrUrlValue;
  /** Fields for the image's other settings. */
  children?: ReactNode;
  onSave: (image: string | File) => void;
  onClose: () => void;
}

/** Adds or edits one image of a list, leaving the form as it was until it is saved. */
export function ImageDialog({
  title,
  previewLabel,
  kind,
  schema,
  initialImage,
  children,
  onSave,
  onClose,
}: ImageDialogProps) {
  const formId = useId();
  const [value, setValue] = useState(initialImage);
  const [error, setError] = useState<string>();

  return (
    <Dialog open closedby="closerequest" onClose={onClose}>
      {({ close, requestClose }) => (
        <DialogContent
          title={title}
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
          <FieldRequirements marking="optional">
            <form
              className="keyset-form__image-dialog"
              id={formId}
              noValidate
              onSubmit={(event) => {
                event.preventDefault();
                const result = v.safeParse(schema, value);
                if (!result.success) {
                  setError(result.issues[0].message);
                  return;
                }
                onSave(result.output);
                close();
              }}
            >
              <FileOrUrlInput
                variant="outlined"
                label={copy.fields.image}
                accept="image/*"
                required
                value={value}
                onValueChange={(next) => {
                  setValue(next);
                  setError(undefined);
                }}
                error={
                  exceedsUploadLimit(value, kind)
                    ? copy.imageTooLarge(formatMegabytes(imageUploadLimits[kind]))
                    : error
                }
              >
                <ImagePreview value={value} label={previewLabel} />
              </FileOrUrlInput>
              {children}
            </form>
          </FieldRequirements>
        </DialogContent>
      )}
    </Dialog>
  );
}
