import { materialShape, polygonToPath, toSvgPathData } from "@kyralabs/m3e-shapes";
import { getRouteApi } from "@tanstack/react-router";
import { useId, useState } from "react";
import BEMHelper from "react-bem-helper";

import type { KeysetRecordDate } from "#/routes/(keysets)/-components/keyset-group";
import { KeysetLiveIndicator } from "#/routes/(keysets)/-components/keyset-live-indicator";
import { KeysetShareButton } from "#/routes/(keysets)/-components/keyset-share-action";
import { formatKeysetDesigners } from "#/routes/(keysets)/-keyset-designers";
import * as keysetNameCopy from "#/routes/(keysets)/-keyset-name-copy";
import { keysetTransitionName } from "#/routes/(keysets)/-keyset-transition-name";
import type { KeysetResultsKey } from "#/routes/(keysets)/-result-queries";
import {
  thumbnailLoadingProps,
  type ThumbnailLoading,
} from "#/routes/(keysets)/-thumbnail-loading";
import { InternalLinkButton } from "#/shared/components/buttons/button";
import { ExternalLinkIconButton } from "#/shared/components/buttons/icon-button";
import {
  Card,
  CardPrimary,
  InternalLinkCardAction,
  type CardProps,
} from "#/shared/components/card";
import { MdSymbol } from "#/shared/components/symbol";
import { canEditKeysets } from "#/shared/lib/auth/account";
import { keysetPalette, type Keyset } from "#/shared/lib/keysets";

import * as copy from "./copy";
import { formatKeysetRecordDate, formatKeysetSupportingDate } from "./period";

const bem = BEMHelper("keyset-card");
const thumbnailShape = materialShape("Cookie6Sided");
const thumbnailPath = polygonToPath(thumbnailShape);
const thumbnailPathData = toSvgPathData(thumbnailPath);
/**
 * The window widths at which result cards use the horizontal layout, with its square thumbnail:
 * the card's container widths plus the page's 16px margins. Images can't query their container, so
 * a card laid out differently crops whichever image this picks.
 */
const squareThumbnailMedia = "(272px <= width < 420px)";

export type KeysetCardData = Pick<
  Keyset,
  | "id"
  | "profile"
  | "non_default_material"
  | "colorway"
  | "revision"
  | "thumbnail"
  | "square_thumbnail"
  | "ic_date"
  | "gb_launch"
  | "gb_launch_precision"
  | "gb_end"
  | "status"
  | "designers"
  | "seed_color"
  | "keyset_colors"
  | "details"
  | KeysetRecordDate
>;

export interface KeysetCardProps extends Omit<CardProps, "children" | "variant" | "hasAction"> {
  keyset: KeysetCardData;
  /** Shows when the keyset was added or last updated instead of its group buy or interest check. */
  recordDate?: KeysetRecordDate;
  headingLevel?: 2 | 3 | 4 | 5 | 6;
  suspendPalette?: boolean;
  transitionEnabled?: boolean;
  transitionOccurrence?: string;
  resultsKey?: KeysetResultsKey;
  thumbnailLoading?: ThumbnailLoading;
}

const routeApi = getRouteApi("__root__");
export function KeysetCard({
  keyset,
  recordDate,
  headingLevel = 2,
  suspendPalette = false,
  transitionEnabled = true,
  transitionOccurrence,
  resultsKey,
  thumbnailLoading = "lazy",
  className,
  ...props
}: KeysetCardProps) {
  const { account } = routeApi.useRouteContext();
  const titleId = useId();
  const clipId = `${titleId}-thumbnail`;
  const [failedThumbnail, setFailedThumbnail] = useState<string | null>(null);
  const [failedSquare, setFailedSquare] = useState<string | null>(null);
  const displayName = keysetNameCopy.heading(keyset);
  const name = keysetNameCopy.name(keyset);
  const Heading = `h${headingLevel}` as const;
  const imageUnavailable = !keyset.thumbnail || failedThumbnail === keyset.thumbnail;
  // A failed `<source>` doesn't fall back to the `<img>`'s `src`, so it is removed instead.
  const squareUnavailable = failedSquare === keyset.square_thumbnail;
  function handleImageError(image: HTMLImageElement) {
    const square = URL.parse(keyset.square_thumbnail, image.baseURI)?.href;
    if (image.currentSrc === square && keyset.square_thumbnail !== keyset.thumbnail) {
      setFailedSquare(keyset.square_thumbnail);
    } else {
      setFailedThumbnail(keyset.thumbnail);
    }
  }
  const palette = keysetPalette(keyset);
  const designers = formatKeysetDesigners(keyset.designers);
  const transitionName = keysetTransitionName(keyset.id);
  const mediaTransition = transitionEnabled ? `${transitionName}-media` : "none";
  const designerTransition = transitionEnabled ? `${transitionName}-designer` : "none";
  const nameTransition = transitionEnabled ? `${transitionName}-name` : "none";
  const periodTransition = transitionEnabled ? `${transitionName}-period` : "none";
  const liveTransition = transitionEnabled ? `${transitionName}-live` : "none";
  const period = recordDate
    ? formatKeysetRecordDate(keyset, recordDate)
    : formatKeysetSupportingDate({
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
        <picture>
          {!squareUnavailable && (
            <source media={squareThumbnailMedia} srcSet={keyset.square_thumbnail} />
          )}
          <img
            {...bem("thumbnail")}
            style={{
              "--keyset-detail-transition": mediaTransition,
              "--keyset-thumbnail-clip": `url(#${clipId})`,
            }}
            src={keyset.thumbnail}
            alt={copy.thumbnailAlt(name)}
            {...thumbnailLoadingProps(thumbnailLoading)}
            decoding="async"
            ref={(image) => {
              if (image?.complete && image.naturalWidth === 0) handleImageError(image);
            }}
            onError={(event) => handleImageError(event.currentTarget)}
          />
        </picture>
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
                  keysetResults: resultsKey,
                })
              : undefined
          }
        >
          {displayName}
          {keyset.revision !== null && (
            <>
              {" "}
              <span {...bem("revision")}>{keyset.revision}</span>
            </>
          )}
        </InternalLinkCardAction>
      </Heading>
      {period && (
        <p {...bem("period")} style={{ "--keyset-detail-transition": periodTransition }}>
          {period}
        </p>
      )}
      <KeysetLiveIndicator {...bem("live")} keyset={keyset} transitionName={liveTransition} />
    </>
  );

  const canEdit = canEditKeysets(account);

  // Keep the optional non-suspending stylesheet outside the card so its media stays first.
  return (
    <>
      {palette && (
        <link
          rel="stylesheet"
          href={palette.href}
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
        hasAction
        aria-labelledby={titleId}
        {...props}
        {...bem({ extra: className })}
        data-palette={palette?.selector}
      >
        <CardPrimary>{content}</CardPrimary>
        <footer>
          {canEdit ? (
            <InternalLinkButton
              to="/manage/keysets/edit/$id"
              params={{ id: keyset.id }}
              icon={<MdSymbol>edit</MdSymbol>}
              aria-label={copy.editLabel(name)}
            >
              {copy.edit}
            </InternalLinkButton>
          ) : (
            <KeysetShareButton keysetId={keyset.id} name={name} />
          )}
          <ExternalLinkIconButton
            href={keyset.details}
            target="_blank"
            rel="noopener noreferrer"
            icon={<MdSymbol>open_in_new</MdSymbol>}
            tooltip={copy.openPage}
            tooltipAsLabel={false}
            aria-label={copy.openPageLabel(name)}
            color="tonal"
          />
        </footer>
      </Card>
    </>
  );
}
