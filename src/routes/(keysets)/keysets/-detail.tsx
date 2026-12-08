import { materialShape, polygonToPath, toSvgPathData } from "@kyralabs/m3e-shapes";
import { useId, useState } from "react";
import BEMHelper from "react-bem-helper";

import { formatKeysetDesigners } from "#/routes/(keysets)/-keyset-designers";
import { keysetTransitionName } from "#/routes/(keysets)/-keyset-transition-name";
import { MdSymbol } from "#/shared/components/symbol";
import type { Keyset } from "#/shared/lib/keysets";

import * as copy from "./-detail-copy";

const bem = BEMHelper("keyset-detail");
const thumbnailShape = toSvgPathData(polygonToPath(materialShape("Cookie4Sided")));

interface KeysetDetailProps {
  keyset: Pick<Keyset, "id" | "profile" | "colorway" | "seed_color" | "designers" | "thumbnail">;
}

interface LoadedThumbnail {
  src: string;
  size: number;
}

export function KeysetDetail({ keyset }: KeysetDetailProps) {
  const clipId = useId();
  const [failedThumbnail, setFailedThumbnail] = useState<string | null>(null);
  const [loadedThumbnail, setLoadedThumbnail] = useState<LoadedThumbnail | null>(null);
  const palette = keyset.seed_color?.slice(1);
  const designers = formatKeysetDesigners(keyset.designers);
  const transitionName = keysetTransitionName(keyset.id);
  const name = `${keyset.profile} ${keyset.colorway}`;
  const imageUnavailable = !keyset.thumbnail || failedThumbnail === keyset.thumbnail;
  const thumbnailSize =
    loadedThumbnail?.src === keyset.thumbnail ? `${loadedThumbnail.size}px` : undefined;

  function recordThumbnailSize(image: HTMLImageElement) {
    const src = keyset.thumbnail;
    if (!src) return;
    const size = Math.min(image.naturalWidth, image.naturalHeight);
    setLoadedThumbnail((previous) =>
      previous?.src === src && previous.size === size ? previous : { src, size },
    );
  }

  return (
    <div {...bem()} data-palette={palette}>
      {palette && (
        <link rel="stylesheet" href={`/palettes/v1/${palette}.css`} precedence="palette" />
      )}
      <svg
        width="0"
        height="0"
        aria-hidden="true"
        focusable="false"
        style={{ position: "absolute" }}
      >
        <clipPath id={clipId} clipPathUnits="objectBoundingBox">
          <path d={thumbnailShape} />
        </clipPath>
      </svg>
      <div {...bem("content")}>
        <div {...bem("heading")}>
          {designers && (
            <p
              {...bem("designer")}
              style={{ "--keyset-detail-transition": `${transitionName}-designer` }}
            >
              {designers}
            </p>
          )}
          <h2 {...bem("name")} style={{ "--keyset-detail-transition": `${transitionName}-name` }}>
            {name}
          </h2>
        </div>
        <div
          {...bem("media")}
          style={{ clipPath: `url(#${clipId})`, "--thumbnail-size": thumbnailSize }}
        >
          {imageUnavailable ? (
            <MdSymbol {...bem("image-symbol")} aria-label={copy.unavailableThumbnail(name)}>
              broken_image
            </MdSymbol>
          ) : (
            <img
              {...bem("thumbnail")}
              src={keyset.thumbnail}
              alt={copy.thumbnailAlt(name)}
              style={{ objectFit: thumbnailSize ? "cover" : "scale-down" }}
              fetchPriority="high"
              decoding="async"
              ref={(image) => {
                if (image?.complete && image.naturalWidth === 0) {
                  setFailedThumbnail(keyset.thumbnail);
                } else if (image?.complete) {
                  recordThumbnailSize(image);
                }
              }}
              onLoad={(event) => recordThumbnailSize(event.currentTarget)}
              onError={() => setFailedThumbnail(keyset.thumbnail)}
            />
          )}
        </div>
      </div>
    </div>
  );
}
