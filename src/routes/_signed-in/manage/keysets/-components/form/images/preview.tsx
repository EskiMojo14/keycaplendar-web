import { useEffect, useState } from "react";
import BEMHelper from "react-bem-helper";

import * as copy from "#/routes/_signed-in/manage/keysets/-components/form/copy";
import type { FileOrUrlValue } from "#/shared/components/file-or-url-input";

const bem = BEMHelper("keyset-form");

interface ImagePreviewProps {
  value: FileOrUrlValue;
  label: string;
  crop?: boolean;
}

interface PreviewImageProps {
  src: string;
  label: string;
  crop: boolean;
}

function PreviewImage({ src, label, crop }: PreviewImageProps) {
  const [failed, setFailed] = useState(false);
  if (failed) return <output>{copy.imagePreviewError}</output>;
  return (
    <img
      {...bem({ element: "image-preview", modifier: crop ? "thumbnail" : undefined })}
      src={src}
      alt={label}
      onError={() => setFailed(true)}
    />
  );
}

export function ImagePreview({ value, label, crop = false }: ImagePreviewProps) {
  const [fileUrl, setFileUrl] = useState<{ file: File; url: string } | null>(null);

  useEffect(() => {
    if (value === null || typeof value === "string") return undefined;
    const url = URL.createObjectURL(value);
    // Object URLs must be created and revoked outside render.
    // oxlint-disable-next-line react/set-state-in-effect
    setFileUrl({ file: value, url });
    return () => URL.revokeObjectURL(url);
  }, [value]);

  const src =
    typeof value === "string"
      ? URL.canParse(value.trim())
        ? value.trim()
        : null
      : fileUrl?.file === value
        ? fileUrl.url
        : null;

  if (!src) return null;
  if (!crop) return <PreviewImage key={src} src={src} label={label} crop={false} />;
  return (
    <figure {...bem({ element: "thumbnail-preview" })}>
      <PreviewImage key={src} src={src} label={label} crop />
      <figcaption>{copy.thumbnailCropPreview}</figcaption>
    </figure>
  );
}
