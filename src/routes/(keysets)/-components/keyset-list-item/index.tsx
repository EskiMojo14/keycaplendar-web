import { useState, type ReactNode } from "react";
import BEMHelper from "react-bem-helper";

import type { KeysetCardData } from "#/routes/(keysets)/-components/keyset-card";
import * as cardCopy from "#/routes/(keysets)/-components/keyset-card/copy";
import { formatKeysetSupportingDate } from "#/routes/(keysets)/-components/keyset-card/period";
import { formatKeysetDesigners } from "#/routes/(keysets)/-keyset-designers";
import { keysetTransitionName } from "#/routes/(keysets)/-keyset-transition-name";
import { ExternalLinkIconButton, IconButton } from "#/shared/components/buttons/icon-button";
import { InternalLinkListItemAction, ListItem } from "#/shared/components/list";
import { MdSymbol } from "#/shared/components/symbol";

import * as copy from "./copy";

const bem = BEMHelper("keyset-list-item");

export interface KeysetListItemProps {
  keyset: KeysetCardData;
  favourite?: {
    selected: boolean;
    onToggle: () => void;
    busy?: boolean;
  };
  actions?: ReactNode;
  suspendPalette?: boolean;
  transitionEnabled?: boolean;
  transitionOccurrence?: string;
  resultTransitionEnabled?: boolean;
  columnStart?: boolean;
  columnEnd?: boolean;
}

export function KeysetListItem({
  keyset,
  favourite,
  actions,
  suspendPalette = true,
  transitionEnabled = true,
  transitionOccurrence,
  resultTransitionEnabled = true,
  columnStart,
  columnEnd,
}: KeysetListItemProps) {
  const [failedThumbnail, setFailedThumbnail] = useState<string | null>(null);
  const name = `${keyset.profile} ${keyset.colorway}`;
  const palette = keyset.seed_color?.slice(1);
  const imageUnavailable = !keyset.thumbnail || failedThumbnail === keyset.thumbnail;
  const designers = formatKeysetDesigners(keyset.designers);
  const transitionName = keysetTransitionName(keyset.id);
  const mediaTransition = transitionEnabled ? `${transitionName}-media` : "none";
  const period = formatKeysetSupportingDate({
    icDate: keyset.ic_date,
    start: keyset.gb_launch,
    startPrecision: keyset.gb_launch_precision,
    end: keyset.gb_end,
  });

  return (
    <ListItem
      {...bem()}
      data-palette={palette}
      data-keyset=""
      data-column-start={columnStart ? "" : undefined}
      data-column-end={columnEnd ? "" : undefined}
      style={{ "--keyset-transition-name": resultTransitionEnabled ? transitionName : "none" }}
      threeLine
      leading={
        <>
          {palette && (
            <link
              rel="stylesheet"
              href={`/palettes/v1/${palette}.css`}
              precedence={suspendPalette ? "palette" : undefined}
            />
          )}
          {imageUnavailable ? (
            <span
              {...bem("image-placeholder")}
              style={{ "--keyset-detail-transition": mediaTransition }}
            >
              <MdSymbol aria-label={cardCopy.unavailableThumbnail(name)}>broken_image</MdSymbol>
            </span>
          ) : (
            <img
              {...bem("thumbnail")}
              style={{ "--keyset-detail-transition": mediaTransition }}
              src={keyset.thumbnail}
              alt={cardCopy.thumbnailAlt(name)}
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
        </>
      }
      overline={
        designers && (
          <span
            {...bem("designer")}
            style={{
              "--keyset-detail-transition": transitionEnabled
                ? `${transitionName}-designer`
                : "none",
            }}
          >
            {designers}
          </span>
        )
      }
      supporting={
        period && (
          <span
            {...bem("period")}
            style={{
              "--keyset-detail-transition": transitionEnabled ? `${transitionName}-period` : "none",
            }}
          >
            {period}
          </span>
        )
      }
      trailing={
        <>
          <ExternalLinkIconButton
            color="standard"
            href={keyset.details}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={copy.openPage(name)}
            tooltip={cardCopy.openPage}
            icon={<MdSymbol>open_in_new</MdSymbol>}
          />
          {favourite && (
            <IconButton
              color="standard"
              aria-label={copy.favourite(name)}
              selected={favourite.selected}
              aria-disabled={favourite.busy}
              onClick={favourite.onToggle}
              icon={<MdSymbol fill={favourite.selected}>favorite</MdSymbol>}
            />
          )}
          {actions}
        </>
      }
    >
      <InternalLinkListItemAction
        to="/keysets/$id/{-$displayName}"
        params={{ id: keyset.id, displayName: name }}
        state={
          transitionOccurrence
            ? ({ __TSR_key: locationKey }) => ({
                keysetDetailOrigin: { occurrence: transitionOccurrence, locationKey },
              })
            : undefined
        }
      >
        <span
          {...bem("name")}
          style={{
            "--keyset-detail-transition": transitionEnabled ? `${transitionName}-name` : "none",
          }}
        >
          {name}
        </span>
      </InternalLinkListItemAction>
    </ListItem>
  );
}
