import { QueryClientProvider } from "@tanstack/react-query";
import { expect, fn, mocked, waitFor } from "storybook/test";

import { updateProfileFn } from "#/shared/lib/auth/profile";
import { makeQueryClient } from "#/shared/lib/query";
import preview from "#storybook/preview";
import { testAccount } from "#test/common/fixtures/account";

import { ProfileDialog } from ".";

const githubAccount = testAccount({
  name: "Alex Morgan",
  email: "alex@example.com",
  avatarUrl: "/eskimojo.jpeg",
  provider: { name: "Alex Morgan", avatarUrl: "/eskimojo.jpeg" },
  metadata: { avatar_color: "teal" },
});

const emailAccount = testAccount({
  name: "alex@example.com",
  metadata: { avatar_color: "deep-purple" },
});

function lastSubmission() {
  const request = mocked(updateProfileFn).mock.lastCall?.[0];
  if (!request) throw new Error("The profile was not saved.");
  return request.data;
}

/**
 * Selects files the way a picker does. `userEvent.upload` only overrides `input.files`, which
 * native form submission does not read.
 */
function chooseFiles(input: HTMLElement, ...files: Array<File>) {
  if (!(input instanceof HTMLInputElement)) throw new Error("Expected a file input.");
  const transfer = new DataTransfer();
  for (const file of files) transfer.items.add(file);
  input.files = transfer.files;
  input.dispatchEvent(new Event("change", { bubbles: true }));
}

async function portrait() {
  const response = await fetch("/eskimojo.jpeg");
  return new File([await response.blob()], "portrait.jpeg", { type: "image/jpeg" });
}

const meta = preview.meta({
  title: "Features/Account/Profile dialog",
  component: ProfileDialog,
  args: { account: githubAccount, open: true, onClose: fn(), onSaved: fn() },
  parameters: { controls: { disable: true } },
  decorators: [
    (Story) => (
      <QueryClientProvider client={makeQueryClient()}>
        <Story />
      </QueryClientProvider>
    ),
  ],
  beforeEach() {
    mocked(updateProfileFn).mockResolvedValue({ status: "saved" });
  },
});

export const ProviderProfile = meta.story({
  play: async ({ args, canvas, userEvent }) => {
    const name = canvas.getByRole("textbox", { name: "Display name" });
    await expect(name).toHaveValue("");
    await expect(canvas.getByText("Leave blank to use Alex Morgan.")).toBeInTheDocument();
    await userEvent.type(name, "  Alex  ");
    await expect(canvas.getByRole("img", { name: "Alex" })).toBeInTheDocument();
    await userEvent.click(canvas.getByRole("button", { name: "Save" }));

    await waitFor(() => expect(args.onClose).toHaveBeenCalled());
    await expect(args.onSaved).toHaveBeenCalled();
    const data = lastSubmission();
    await expect(data.get("display_name")).toBe("  Alex  ");
    await expect(data.get("avatar_source")).toBe("provider");
  },
});

export const EmailOnly = meta.story({
  args: { account: emailAccount },
  play: async ({ canvas }) => {
    await expect(canvas.getByText("Leave blank to use alex@example.com.")).toBeInTheDocument();
    await expect(canvas.queryByRole("button", { name: "Remove" })).not.toBeInTheDocument();
    await expect(canvas.queryByRole("button", { name: "Use original" })).not.toBeInTheDocument();
  },
});

export const RemovedPicture = meta.story({
  args: {
    account: testAccount({
      ...githubAccount,
      avatarUrl: undefined,
      metadata: { avatar_color: "teal", display_name: "Alex", avatar_source: "none" },
    }),
  },
  play: async ({ args, canvas, userEvent }) => {
    await expect(canvas.getByRole("textbox", { name: "Display name" })).toHaveValue("Alex");
    await expect(canvas.queryByRole("button", { name: "Remove" })).not.toBeInTheDocument();
    await userEvent.click(canvas.getByRole("button", { name: "Use original" }));
    await expect(canvas.getByRole("button", { name: "Remove" })).toBeInTheDocument();
    await userEvent.click(canvas.getByRole("button", { name: "Save" }));

    await waitFor(() => expect(args.onClose).toHaveBeenCalled());
    await expect(lastSubmission().get("avatar_source")).toBe("provider");
  },
});

export const UploadPicture = meta.story({
  play: async ({ args, canvas, userEvent }) => {
    const input = canvas.getByLabelText("Upload");
    const file = await portrait();
    chooseFiles(input, file);
    await expect(canvas.getByRole("button", { name: "Use original" })).toBeInTheDocument();
    await userEvent.click(canvas.getByRole("button", { name: "Save" }));

    await waitFor(() => expect(args.onClose).toHaveBeenCalled());
    const data = lastSubmission();
    await expect(data.get("avatar_source")).toBe("custom");
    const avatar = data.get("avatar");
    await expect(avatar instanceof File && avatar.name).toBe(file.name);
  },
});

export const PictureTooLarge = meta.story({
  play: async ({ canvas }) => {
    const input = canvas.getByLabelText("Upload");
    chooseFiles(
      input,
      new File([new Uint8Array(5 * 1024 * 1024 + 1)], "huge.png", { type: "image/png" }),
    );
    await expect(canvas.getByText("Choose a picture smaller than 5 MB.")).toBeInTheDocument();
    await expect(canvas.queryByRole("button", { name: "Use original" })).not.toBeInTheDocument();
  },
});

export const RejectedReplacement = meta.story({
  play: async ({ args, canvas, userEvent }) => {
    const input = canvas.getByLabelText("Upload");
    chooseFiles(input, await portrait());
    await expect(canvas.getByRole("button", { name: "Use original" })).toBeInTheDocument();
    chooseFiles(input, new File(["notes"], "notes.txt", { type: "text/plain" }));
    await expect(canvas.getByText("Choose an image file.")).toBeInTheDocument();
    await expect(canvas.queryByRole("button", { name: "Use original" })).not.toBeInTheDocument();
    await userEvent.click(canvas.getByRole("button", { name: "Save" }));

    await waitFor(() => expect(args.onClose).toHaveBeenCalled());
    await expect(lastSubmission().get("avatar_source")).toBe("provider");
  },
});

export const CancelledReplacement = meta.story({
  play: async ({ args, canvas, userEvent }) => {
    const input = canvas.getByLabelText("Upload");
    chooseFiles(input, await portrait());
    chooseFiles(input);
    await userEvent.click(canvas.getByRole("button", { name: "Save" }));

    await waitFor(() => expect(args.onClose).toHaveBeenCalled());
    await expect(lastSubmission().get("avatar_source")).toBe("provider");
  },
});

export const MissingPicture = meta.story({
  args: {
    account: testAccount({
      name: "Alex",
      provider: { name: "Alex Morgan", avatarUrl: "/eskimojo.jpeg" },
      metadata: {
        avatar_color: "teal",
        avatar_source: "custom",
        avatar_path: "00000000-0000-0000-0000-000000000000/removed.webp",
      },
    }),
  },
  beforeEach() {
    mocked(updateProfileFn).mockResolvedValue({ status: "missing-image" });
  },
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Save" }));

    await expect(
      await canvas.findByText(
        "Your uploaded picture has been removed. Upload a new one or choose another option.",
      ),
    ).toBeInTheDocument();
    await expect(args.onClose).not.toHaveBeenCalled();
  },
});

export const UnreadablePicture = meta.story({
  beforeEach() {
    mocked(updateProfileFn).mockResolvedValue({ status: "invalid-image" });
  },
  play: async ({ args, canvas, userEvent }) => {
    const input = canvas.getByLabelText("Upload");
    chooseFiles(input, await portrait());
    await userEvent.click(canvas.getByRole("button", { name: "Save" }));

    await expect(
      await canvas.findByText("We couldn't read that picture. Try a different image."),
    ).toBeInTheDocument();
    await expect(args.onClose).not.toHaveBeenCalled();
    await expect(args.onSaved).not.toHaveBeenCalled();
  },
});

export const SaveError = meta.story({
  beforeEach() {
    mocked(updateProfileFn).mockRejectedValue(new Error("Network error"));
  },
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Save" }));
    await expect(
      await canvas.findByText("Could not save your profile. Please try again."),
    ).toBeInTheDocument();
    await expect(args.onClose).not.toHaveBeenCalled();
  },
});

export const Saving = meta.story({
  beforeEach() {
    mocked(updateProfileFn).mockReturnValue(Promise.withResolvers<never>().promise);
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Save" }));
    await expect(canvas.getByRole("textbox", { name: "Display name" })).toBeDisabled();
    await expect(canvas.getByRole("button", { name: "Cancel" })).toBeDisabled();
  },
});
