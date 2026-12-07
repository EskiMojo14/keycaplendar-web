import { useId, useState, type ReactNode } from "react";
import BEMHelper from "react-bem-helper";

import { Card, CardAction, CardPrimary, type CardProps } from "#/shared/components/card";
import { StatusChip } from "#/shared/components/chip";
import { MdSymbol } from "#/shared/components/symbol";
import { useImagePaletteSeed } from "#/shared/lib/palette/image-seed";
import type { Tables } from "#types/supabase.gen";

import { statusAppearance } from "./constants";
import * as copy from "./copy";

const bem = BEMHelper("keyset-card");

export type KeysetCardData = Pick<
  Tables<"keysets_with_status">,
  "profile" | "colorway" | "thumbnail" | "status" | "shipped"
> &
  Partial<Pick<Tables<"keysets_with_status">, "seed_color">>;

export interface KeysetCardProps extends Omit<CardProps, "children"> {
  keyset: KeysetCardData;
  showStatus?: boolean;
  headingLevel?: 2 | 3 | 4 | 5 | 6;
  onOpen?: () => void;
  actions?: ReactNode;
}

export function KeysetCard({
  keyset,
  showStatus = false,
  headingLevel = 2,
  onOpen,
  actions,
  className,
  ...props
}: KeysetCardProps) {
  const titleId = useId();
  const [failedThumbnail, setFailedThumbnail] = useState<string | null>(null);
  const [loadedThumbnail, setLoadedThumbnail] = useState<string | null>(null);
  const name = `${keyset.profile} ${keyset.colorway}`;
  const Heading = `h${headingLevel}` as const;
  const imageUnavailable = !keyset.thumbnail || failedThumbnail === keyset.thumbnail;
  const thumbnailForPalette =
    !keyset.seed_color && !imageUnavailable && loadedThumbnail === keyset.thumbnail
      ? keyset.thumbnail
      : undefined;
  const imageSeed = useImagePaletteSeed(thumbnailForPalette);
  const seed = keyset.seed_color ?? imageSeed;
  const palette = seed?.slice(1);
  const hasStatus = showStatus && (keyset.status !== null || keyset.shipped === true);
  const content = (
    <>
      {imageUnavailable ? (
        <figure {...bem("image-placeholder")} aria-label={copy.unavailableThumbnail(name)}>
          <MdSymbol {...bem("image-symbol")}>broken_image</MdSymbol>
          <span>{copy.imageUnavailable}</span>
        </figure>
      ) : (
        <img
          {...bem("thumbnail")}
          src={keyset.thumbnail}
          alt={copy.thumbnailAlt(name)}
          loading="lazy"
          decoding="async"
          ref={(image) => {
            if (image?.complete && image.naturalWidth === 0) {
              setFailedThumbnail(keyset.thumbnail);
            } else if (image?.complete) {
              setLoadedThumbnail(keyset.thumbnail);
            }
          }}
          onLoad={() => setLoadedThumbnail(keyset.thumbnail)}
          onError={() => setFailedThumbnail(keyset.thumbnail)}
        />
      )}
      <Heading id={titleId}>
        {onOpen ? <CardAction onClick={onOpen}>{name}</CardAction> : name}
      </Heading>
      {hasStatus && (
        <ul {...bem("status")}>
          {keyset.status !== null && (
            <li>
              <StatusChip
                color={statusAppearance[keyset.status].color}
                icon={<MdSymbol>{statusAppearance[keyset.status].icon}</MdSymbol>}
              >
                {copy.statusLabels[keyset.status]}
              </StatusChip>
            </li>
          )}
          {keyset.shipped === true && (
            <li>
              <StatusChip color="green" icon={<MdSymbol>local_shipping</MdSymbol>}>
                {copy.shipped}
              </StatusChip>
            </li>
          )}
        </ul>
      )}
    </>
  );

  return (
    <Card
      aria-labelledby={titleId}
      {...props}
      {...bem({ extra: className })}
      data-palette={palette}
    >
      {palette && (
        <link rel="stylesheet" href={`/palettes/v1/${palette}.css`} precedence="palette" />
      )}
      {onOpen && actions ? <CardPrimary>{content}</CardPrimary> : content}
      {actions && <footer>{actions}</footer>}
    </Card>
  );
}
