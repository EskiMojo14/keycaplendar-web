import { useEffect, useState } from "react";
import BEMHelper from "react-bem-helper";

import type { FileOrUrlValue } from "#/shared/components/file-or-url-input";

import * as copy from "./copy";

const bem = BEMHelper("keyset-form");

interface ImagePreviewProps {
  value: FileOrUrlValue;
  label: string;
}

interface PreviewImageProps {
  src: string;
  label: string;
}

function PreviewImage({ src, label }: PreviewImageProps) {
  const [failed, setFailed] = useState(false);
  if (failed) return <output>{copy.imagePreviewError}</output>;
  return (
    <img
      {...bem({ element: "image-preview" })}
      src={src}
      alt={label}
      onError={() => setFailed(true)}
    />
  );
}

export function ImagePreview({ value, label }: ImagePreviewProps) {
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
  return <PreviewImage key={src} src={src} label={label} />;
}
