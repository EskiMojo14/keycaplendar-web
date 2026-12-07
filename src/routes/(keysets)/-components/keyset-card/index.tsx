import { useId, useState, type ReactNode } from "react";
import BEMHelper from "react-bem-helper";

import {
  Card,
  CardPrimary,
  InternalLinkCardAction,
  type CardProps,
} from "#/shared/components/card";
import { MdSymbol } from "#/shared/components/symbol";
import type { Keyset } from "#/shared/lib/keysets";
import { useImagePaletteSeed } from "#/shared/lib/palette/image-seed";

import * as copy from "./copy";
import { formatKeysetPeriod } from "./period";

const bem = BEMHelper("keyset-card");
const designerNameFormatter = new Intl.ListFormat("en-GB", {
  type: "conjunction",
  style: "short",
});

export type KeysetCardData = Pick<
  Keyset,
  | "id"
  | "profile"
  | "colorway"
  | "thumbnail"
  | "gb_launch"
  | "gb_launch_precision"
  | "gb_end"
  | "designers"
> &
  Partial<Pick<Keyset, "seed_color">>;

export interface KeysetCardProps extends Omit<CardProps, "children" | "variant"> {
  keyset: KeysetCardData;
  headingLevel?: 2 | 3 | 4 | 5 | 6;
  actions?: ReactNode;
}

export function KeysetCard({
  keyset,
  headingLevel = 2,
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
  const designers = keyset.designers.length ? designerNameFormatter.format(keyset.designers) : null;
  const period = formatKeysetPeriod({
    start: keyset.gb_launch,
    startPrecision: keyset.gb_launch_precision,
    end: keyset.gb_end,
  });
  const content = (
    <>
      {imageUnavailable ? (
        <div {...bem("image-placeholder")}>
          <MdSymbol {...bem("image-symbol")} aria-label={copy.unavailableThumbnail(name)}>
            broken_image
          </MdSymbol>
        </div>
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
      {designers && <p {...bem("designer")}>{designers}</p>}
      <Heading id={titleId} {...bem("name")}>
        <InternalLinkCardAction to="/keysets/$id" params={{ id: keyset.id }}>
          {name}
        </InternalLinkCardAction>
      </Heading>
      {period && <p {...bem("period")}>{period}</p>}
    </>
  );

  return (
    <Card
      aria-labelledby={titleId}
      {...props}
      variant="elevated"
      {...bem({ extra: className })}
      data-palette={palette}
    >
      {palette && (
        <link rel="stylesheet" href={`/palettes/v1/${palette}.css`} precedence="palette" />
      )}
      {actions ? <CardPrimary>{content}</CardPrimary> : content}
      {actions && <footer>{actions}</footer>}
    </Card>
  );
}
