import * as f from "@formisch/react";
import { expect, fn, waitFor } from "storybook/test";
import * as v from "valibot";

import { TextField } from "#/shared/components/text-field";
import preview from "#storybook/preview";

import { DataFormDialog } from ".";

import "#/routes/_signed-in/manage/data/-styles.css";

const schema = v.object({ name: v.string() });
const save = fn<() => Promise<void>>();
const onClose = fn();

interface FormDialogStoryProps {
  editing: boolean;
  failed: boolean;
}

function FormDialogStory({ editing, failed }: FormDialogStoryProps) {
  const form = f.useForm({ schema, initialInput: { name: editing ? "Europe" : "Asia" } });
  return (
    <DataFormDialog
      form={form}
      submitting={form.isSubmitting}
      editing={editing}
      failed={failed}
      copy={{
        create: "Create region",
        edit: "Edit region",
        createError: "Failed to create region",
        updateError: "Failed to update region",
      }}
      onSubmit={save}
      onClose={onClose}
    >
      <f.Field of={form} path={["name"]}>
        {(field) => (
          <TextField
            {...field.props}
            variant="outlined"
            label="Name"
            required
            disabled={form.isSubmitting}
            value={field.input}
          />
        )}
      </f.Field>
    </DataFormDialog>
  );
}

const meta = preview.meta({
  title: "Features/Manage/Data/Form dialog",
  component: FormDialogStory,
  args: { editing: false, failed: false },
  beforeEach() {
    save.mockReset().mockResolvedValue(undefined);
    onClose.mockReset();
  },
});

export const Create = meta.story({
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Create" }));
    await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
  },
});

export const Edit = meta.story({ args: { editing: true } });

export const SaveError = meta.story({ args: { editing: true, failed: true } });

export const Saving = meta.story({
  beforeEach() {
    save.mockReturnValue(Promise.withResolvers<void>().promise);
  },
  play: async ({ canvas, userEvent }) => {
    const dialog = canvas.getByRole("dialog", { name: "Create region" });
    await waitFor(() => expect(dialog).toBeVisible());
    await userEvent.click(canvas.getByRole("button", { name: "Create" }));
    await waitFor(() => expect(canvas.getByRole("button", { name: "Cancel" })).toBeDisabled());
    await userEvent.keyboard("{Escape}");
    await expect(dialog).toBeVisible();
  },
});
