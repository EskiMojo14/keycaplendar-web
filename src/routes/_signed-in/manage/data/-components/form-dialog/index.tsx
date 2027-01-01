import * as f from "@formisch/react";
import { useId, type ReactNode } from "react";
import type * as v from "valibot";

import * as dataCopy from "#/routes/_signed-in/manage/data/-copy";
import { Button } from "#/shared/components/buttons/button";
import { Dialog, DialogContent } from "#/shared/components/dialog";
import { FieldRequirements, type RequirementMarking } from "#/shared/components/field-requirements";

interface DataFormDialogProps<TSchema extends f.FormSchema> {
  form: f.FormStore<TSchema>;
  /**
   * The form's `isSubmitting`. Only the component that calls `useForm` re-renders when it
   * changes, so reading it from `form` here would miss updates.
   */
  submitting: boolean;
  /** Whether the form changes an existing item, rather than creating one. */
  editing: boolean;
  copy: { create: string; edit: string; createError: string; updateError: string };
  /** Whether the last save failed. */
  failed: boolean;
  marking?: RequirementMarking;
  /** Saves the item. The dialog closes once it resolves. */
  onSubmit: (output: v.InferOutput<TSchema>) => Promise<unknown>;
  onClose: () => void;
  children: ReactNode;
}

/** The dialog around a form that creates or edits a data item. It can't be dismissed while saving. */
export function DataFormDialog<TSchema extends f.FormSchema>({
  form,
  submitting,
  editing,
  copy,
  failed,
  marking = "optional",
  onSubmit,
  onClose,
  children,
}: DataFormDialogProps<TSchema>) {
  const id = useId();
  const error = editing ? copy.updateError : copy.createError;
  return (
    <Dialog
      open
      closedby="closerequest"
      onCancel={(event) => {
        if (submitting) event.preventDefault();
      }}
      onClose={onClose}
    >
      {({ close, requestClose }) => (
        <DialogContent
          title={editing ? copy.edit : copy.create}
          error={failed ? error : undefined}
          actions={
            <>
              <Button color="text" disabled={submitting} onClick={() => requestClose()}>
                {dataCopy.cancel}
              </Button>
              <Button type="submit" form={id} loading={submitting}>
                {editing ? dataCopy.save : dataCopy.create}
              </Button>
            </>
          }
        >
          <FieldRequirements marking={marking}>
            <f.Form
              id={id}
              className="data-management-form"
              of={form}
              onSubmit={(output) => onSubmit(output).then(() => close())}
            >
              {children}
            </f.Form>
          </FieldRequirements>
        </DialogContent>
      )}
    </Dialog>
  );
}
