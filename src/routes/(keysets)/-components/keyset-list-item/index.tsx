import { useState, type ReactNode } from "react";
import BEMHelper from "react-bem-helper";

import type { KeysetCardData } from "#/routes/(keysets)/-components/keyset-card";
import * as cardCopy from "#/routes/(keysets)/-components/keyset-card/copy";
import { formatKeysetSupportingDate } from "#/routes/(keysets)/-components/keyset-card/period";
import { formatKeysetDesigners } from "#/routes/(keysets)/-keyset-designers";
import * as keysetNameCopy from "#/routes/(keysets)/-keyset-name-copy";
import { keysetTransitionName } from "#/routes/(keysets)/-keyset-transition-name";
import { IconButton } from "#/shared/components/buttons/icon-button";
import { InternalLinkListItemAction, ListItem } from "#/shared/components/list";
import { MdSymbol } from "#/shared/components/symbol";
import { keysetPalette } from "#/shared/lib/keysets";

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
  const displayName = `${keyset.profile} ${keyset.colorway}`;
  const name = keysetNameCopy.name(keyset);
  const palette = keysetPalette(keyset);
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
      data-palette={palette?.selector}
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
              href={palette.href}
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
          {displayName}
          {keyset.revision !== null && (
            <>
              {" "}
              <span {...bem("revision")}>{keysetNameCopy.revision(keyset.revision)}</span>
            </>
          )}
        </span>
      </InternalLinkListItemAction>
    </ListItem>
  );
}
