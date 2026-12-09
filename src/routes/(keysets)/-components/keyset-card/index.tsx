import { materialShape, polygonToPath, toSvgPathData } from "@kyralabs/m3e-shapes";
import { useId, useState, type ReactNode } from "react";
import BEMHelper from "react-bem-helper";

import { formatKeysetDesigners } from "#/routes/(keysets)/-keyset-designers";
import { keysetTransitionName } from "#/routes/(keysets)/-keyset-transition-name";
import { ExternalLinkIconButton, IconButton } from "#/shared/components/buttons/icon-button";
import {
  Card,
  CardPrimary,
  InternalLinkCardAction,
  type CardProps,
} from "#/shared/components/card";
import { useSeedColorTransition } from "#/shared/components/prefs/use-seed-color-transition";
import { MdSymbol } from "#/shared/components/symbol";
import type { Keyset } from "#/shared/lib/keysets";

import * as copy from "./copy";
import { formatKeysetSupportingDate } from "./period";

const bem = BEMHelper("keyset-card");
const thumbnailShape = materialShape("Cookie6Sided");
const thumbnailPath = polygonToPath(thumbnailShape);
const thumbnailPathData = toSvgPathData(thumbnailPath);

export type KeysetCardData = Pick<
  Keyset,
  | "id"
  | "profile"
  | "colorway"
  | "thumbnail"
  | "ic_date"
  | "gb_launch"
  | "gb_launch_precision"
  | "gb_end"
  | "designers"
  | "seed_color"
  | "details"
>;

export interface KeysetCardProps extends Omit<CardProps, "children" | "variant"> {
  keyset: KeysetCardData;
  headingLevel?: 2 | 3 | 4 | 5 | 6;
  actions?: ReactNode;
  suspendPalette?: boolean;
  transitionEnabled?: boolean;
  transitionOccurrence?: string;
}

export function KeysetCard({
  keyset,
  headingLevel = 2,
  actions,
  suspendPalette = true,
  transitionEnabled = true,
  transitionOccurrence,
  className,
  ...props
}: KeysetCardProps) {
  const titleId = useId();
  const { loadingColour, applyColour } = useSeedColorTransition();
  const clipId = `${titleId}-thumbnail`;
  const [failedThumbnail, setFailedThumbnail] = useState<string | null>(null);
  const name = `${keyset.profile} ${keyset.colorway}`;
  const Heading = `h${headingLevel}` as const;
  const imageUnavailable = !keyset.thumbnail || failedThumbnail === keyset.thumbnail;
  const seedColor = keyset.seed_color;
  const palette = seedColor?.slice(1);
  const designers = formatKeysetDesigners(keyset.designers);
  const transitionName = keysetTransitionName(keyset.id);
  const mediaTransition = transitionEnabled ? `${transitionName}-media` : "none";
  const designerTransition = transitionEnabled ? `${transitionName}-designer` : "none";
  const nameTransition = transitionEnabled ? `${transitionName}-name` : "none";
  const periodTransition = transitionEnabled ? `${transitionName}-period` : "none";
  const period = formatKeysetSupportingDate({
    icDate: keyset.ic_date,
    start: keyset.gb_launch,
    startPrecision: keyset.gb_launch_precision,
    end: keyset.gb_end,
  });

  const content = (
    <>
      {imageUnavailable ? (
        <div
          {...bem("image-placeholder")}
          style={{
            "--keyset-detail-transition": mediaTransition,
            "--keyset-thumbnail-clip": `url(#${clipId})`,
          }}
        >
          <MdSymbol {...bem("image-symbol")} aria-label={copy.unavailableThumbnail(name)}>
            broken_image
          </MdSymbol>
        </div>
      ) : (
        <img
          {...bem("thumbnail")}
          style={{
            "--keyset-detail-transition": mediaTransition,
            "--keyset-thumbnail-clip": `url(#${clipId})`,
          }}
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
      {designers && (
        <p {...bem("designer")} style={{ "--keyset-detail-transition": designerTransition }}>
          {designers}
        </p>
      )}
      <Heading
        id={titleId}
        {...bem("name")}
        style={{ "--keyset-detail-transition": nameTransition }}
      >
        <InternalLinkCardAction
          to="/keysets/$id/{-$displayName}"
          params={{ id: keyset.id, displayName: name }}
          state={
            transitionOccurrence
              ? ({ __TSR_key: locationKey }) => ({
                  keysetDetailOrigin: {
                    occurrence: transitionOccurrence,
                    locationKey,
                  },
                })
              : undefined
          }
        >
          {name}
        </InternalLinkCardAction>
      </Heading>
      {period && (
        <p {...bem("period")} style={{ "--keyset-detail-transition": periodTransition }}>
          {period}
        </p>
      )}
    </>
  );

  // Keep the optional non-suspending stylesheet outside the card so its media stays first.
  return (
    <>
      {palette && (
        <link
          rel="stylesheet"
          href={`/palettes/v1/${palette}.css`}
          precedence={suspendPalette ? "palette" : undefined}
        />
      )}
      <svg
        width="0"
        height="0"
        aria-hidden="true"
        focusable="false"
        style={{ position: "absolute" }}
      >
        <clipPath id={clipId} clipPathUnits="objectBoundingBox">
          <path d={thumbnailPathData} />
        </clipPath>
      </svg>
      <Card
        aria-labelledby={titleId}
        {...props}
        variant="elevated"
        {...bem({ extra: className })}
        data-palette={palette}
      >
        <CardPrimary>{content}</CardPrimary>
        <footer>
          <ExternalLinkIconButton
            {...bem("details")}
            color="standard"
            href={keyset.details}
            target="_blank"
            rel="noopener noreferrer"
            tooltip={copy.openPage}
            tooltipAsLabel
            icon={<MdSymbol>open_in_new</MdSymbol>}
          />
          {seedColor && (
            <IconButton
              color="standard"
              tooltip={copy.applyColours(name)}
              tooltipAsLabel
              loading={loadingColour}
              icon={<MdSymbol>palette</MdSymbol>}
              onClick={(event) => void applyColour(seedColor, event.currentTarget)}
            />
          )}
          {actions}
        </footer>
      </Card>
    </>
  );
}
