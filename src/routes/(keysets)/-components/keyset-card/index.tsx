import { useId, useState, type MouseEvent, type ReactNode } from "react";
import BEMHelper from "react-bem-helper";

import { markKeysetTransitionCard } from "#/routes/(keysets)/-detail-transition";
import { formatKeysetDesigners } from "#/routes/(keysets)/-keyset-designers";
import {
  Card,
  CardPrimary,
  InternalLinkCardAction,
  type CardProps,
} from "#/shared/components/card";
import { MdSymbol } from "#/shared/components/symbol";
import type { Keyset } from "#/shared/lib/keysets";

import * as copy from "./copy";
import { formatKeysetPeriod } from "./period";

const bem = BEMHelper("keyset-card");

function selectTransitionCard(event: MouseEvent<HTMLAnchorElement>) {
  if (
    event.defaultPrevented ||
    event.button !== 0 ||
    event.metaKey ||
    event.ctrlKey ||
    event.shiftKey ||
    event.altKey
  ) {
    return;
  }
  const card = event.currentTarget.closest(".keyset-card");
  if (!card) throw new Error("Keyset card action must be inside its card.");
  markKeysetTransitionCard(card);
}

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
  | "seed_color"
>;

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
  const name = `${keyset.profile} ${keyset.colorway}`;
  const Heading = `h${headingLevel}` as const;
  const imageUnavailable = !keyset.thumbnail || failedThumbnail === keyset.thumbnail;
  const palette = keyset.seed_color?.slice(1);
  const designers = formatKeysetDesigners(keyset.designers);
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
            }
          }}
          onError={() => setFailedThumbnail(keyset.thumbnail)}
        />
      )}
      {designers && <p {...bem("designer")}>{designers}</p>}
      <Heading id={titleId} {...bem("name")}>
        <InternalLinkCardAction
          to="/keysets/$id"
          params={{ id: keyset.id }}
          viewTransition={{ types: ["keyset-detail"] }}
          onClick={selectTransitionCard}
        >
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
