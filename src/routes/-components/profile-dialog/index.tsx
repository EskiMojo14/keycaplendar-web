import { useMutation } from "@tanstack/react-query";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import BEMHelper from "react-bem-helper";

import { Avatar } from "#/shared/components/avatar";
import { Button } from "#/shared/components/buttons/button";
import { Dialog, DialogContent } from "#/shared/components/dialog";
import { MdSymbol } from "#/shared/components/symbol";
import { TextField } from "#/shared/components/text-field";
import {
  avatarStorageUrl,
  avatarUploadLimit,
  displayNameMaxLength,
} from "#/shared/lib/auth/account";
import type { Account, AvatarSource } from "#/shared/lib/auth/account";
import { updateProfile } from "#/shared/lib/auth/profile";

import * as copy from "./copy";

const profileBem = BEMHelper("profile-dialog");

const acceptedImages = "image/png,image/jpeg,image/webp,image/gif,image/avif";

interface ProfileDialogProps {
  account: Account;
  open: boolean;
  onClose: () => void;
  /** Called after the profile saves, before the dialog closes, to refresh the account. */
  onSaved?: () => Promise<void> | void;
}

function useObjectUrl(file: File | null) {
  const url = useMemo(() => (file ? URL.createObjectURL(file) : undefined), [file]);
  useEffect(
    () => () => {
      if (url) URL.revokeObjectURL(url);
    },
    [url],
  );
  return url;
}

/** Only a newly chosen file uploads, so discarding it returns to the previous source. */
type PictureChoice =
  | { kind: "source"; source: AvatarSource }
  | { kind: "file"; file: File; previousSource: AvatarSource };

interface ProfileFormProps {
  account: Account;
  formId: string;
  onSubmit: (data: FormData) => void;
  pending: boolean;
  imageError: string | undefined;
  onImageErrorChange: (error: string | undefined) => void;
}

function ProfileForm({
  account,
  formId,
  onSubmit,
  pending,
  imageError,
  onImageErrorChange,
}: ProfileFormProps) {
  const { metadata, provider } = account;
  const fileRef = useRef<HTMLInputElement>(null);
  const avatarMessageId = useId();
  const [displayName, setDisplayName] = useState(metadata.display_name ?? "");
  const [picture, setPicture] = useState<PictureChoice>({
    kind: "source",
    source: metadata.avatar_source,
  });
  const source = picture.kind === "file" ? "custom" : picture.source;
  const fileUrl = useObjectUrl(picture.kind === "file" ? picture.file : null);
  // Without a display name, an email-only account is named by its email address.
  const fallbackName = provider.name ?? account.email ?? account.name;

  let previewUrl: string | undefined;
  if (source === "provider") previewUrl = provider.avatarUrl;
  else if (source === "custom") {
    previewUrl =
      fileUrl ?? (metadata.avatar_path ? avatarStorageUrl(metadata.avatar_path) : undefined);
  }

  function chooseSource(next: Exclude<AvatarSource, "custom">) {
    if (fileRef.current) fileRef.current.value = "";
    onImageErrorChange(undefined);
    setPicture({ kind: "source", source: next });
  }

  function discardFile() {
    if (picture.kind !== "file") return;
    setPicture({ kind: "source", source: picture.previousSource });
  }

  function chooseFile(input: HTMLInputElement) {
    const [selected] = input.files ?? [];
    // Some browsers clear the selection when the picker is cancelled, so nothing would upload.
    if (!selected) {
      discardFile();
      return;
    }
    let error: string | undefined;
    if (!selected.type.startsWith("image/")) error = copy.profile.avatar.notImage;
    else if (selected.size > avatarUploadLimit) error = copy.profile.avatar.tooLarge;
    onImageErrorChange(error);
    if (error) {
      input.value = "";
      discardFile();
      return;
    }
    const previousSource = picture.kind === "file" ? picture.previousSource : picture.source;
    setPicture({ kind: "file", file: selected, previousSource });
  }

  return (
    <form
      id={formId}
      {...profileBem({ element: "form" })}
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit(new FormData(event.currentTarget));
      }}
    >
      <fieldset {...profileBem({ element: "fields" })} disabled={pending}>
        <section {...profileBem({ element: "avatar" })} aria-label={copy.profile.avatar.label}>
          <input type="hidden" name="avatar_source" value={source} />
          {/* The visible Upload button opens this native input, which still submits the file. */}
          <input
            ref={fileRef}
            type="file"
            name="avatar"
            accept={acceptedImages}
            aria-label={copy.profile.avatar.upload}
            hidden
            onChange={(event) => chooseFile(event.currentTarget)}
          />
          <Avatar
            {...profileBem({ element: "avatar-image" })}
            name={displayName.trim() || fallbackName}
            src={previewUrl}
            color={metadata.avatar_color}
          />
          <div {...profileBem({ element: "avatar-actions" })}>
            <Button
              type="button"
              color="tonal"
              size="small"
              icon={<MdSymbol>upload</MdSymbol>}
              aria-describedby={avatarMessageId}
              onClick={() => fileRef.current?.click()}
            >
              {copy.profile.avatar.upload}
            </Button>
            {provider.avatarUrl && source !== "provider" && (
              <Button
                type="button"
                color="text"
                size="small"
                icon={<MdSymbol>restore</MdSymbol>}
                onClick={() => chooseSource("provider")}
              >
                {copy.profile.avatar.restoreOriginal}
              </Button>
            )}
            {previewUrl && (
              <Button
                type="button"
                color="text"
                size="small"
                icon={<MdSymbol>hide_image</MdSymbol>}
                onClick={() => chooseSource("none")}
              >
                {copy.profile.avatar.remove}
              </Button>
            )}
          </div>
          <p
            {...profileBem({ element: "avatar-message", modifiers: { error: !!imageError } })}
            id={avatarMessageId}
            role={imageError ? "alert" : undefined}
          >
            {imageError ?? copy.profile.avatar.supportingText}
          </p>
        </section>
        <TextField
          {...profileBem({ element: "name" })}
          variant="outlined"
          name="display_name"
          label={copy.profile.displayName.label}
          leadingIcon={<MdSymbol>badge</MdSymbol>}
          maxLength={displayNameMaxLength}
          autoComplete="nickname"
          placeholder={fallbackName}
          supportingText={copy.profile.displayName.fallback(fallbackName)}
          value={displayName}
          onChange={(event) => setDisplayName(event.currentTarget.value)}
        />
      </fieldset>
    </form>
  );
}

/** Edits the signed-in user's display name and profile picture. */
export function ProfileDialog({ account, open, onClose, onSaved }: ProfileDialogProps) {
  const formId = useId();
  const [imageError, setImageError] = useState<string | undefined>();
  const saveOptions = updateProfile();
  const save = useMutation({
    ...saveOptions,
    // Refresh the account before the save settles, so the dialog stays pending until it shows.
    onSuccess: async (result, variables, onMutateResult, mutationContext) => {
      await saveOptions.onSuccess?.(result, variables, onMutateResult, mutationContext);
      if (result.status === "saved") await onSaved?.();
    },
    onError: (error) => console.error("Could not save the profile.", error),
  });

  function close() {
    save.reset();
    setImageError(undefined);
    onClose();
  }

  return (
    <Dialog
      open={open}
      onClose={close}
      closedby="closerequest"
      onCancel={(event) => {
        if (save.isPending) event.preventDefault();
      }}
    >
      {({ close: closeDialog, requestClose }) => (
        <DialogContent
          title={copy.profile.title}
          description={copy.profile.description}
          error={save.isError ? copy.profile.error : undefined}
          actions={
            <>
              <Button color="text" disabled={save.isPending} onClick={() => requestClose()}>
                {copy.profile.cancel}
              </Button>
              <Button type="submit" form={formId} loading={save.isPending}>
                {copy.profile.save}
              </Button>
            </>
          }
        >
          {/* Remount on open so the form starts from the saved profile. */}
          {open && (
            <ProfileForm
              account={account}
              formId={formId}
              pending={save.isPending}
              imageError={imageError}
              onImageErrorChange={setImageError}
              onSubmit={(data) => {
                setImageError(undefined);
                save.mutate(
                  { data },
                  {
                    onSuccess: (result) => {
                      if (result.status === "invalid-image") {
                        setImageError(copy.profile.avatar.invalid);
                      } else if (result.status === "missing-image") {
                        setImageError(copy.profile.avatar.missing);
                      } else {
                        closeDialog();
                      }
                    },
                  },
                );
              }}
            />
          )}
        </DialogContent>
      )}
    </Dialog>
  );
}
