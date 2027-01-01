import { getRouteApi } from "@tanstack/react-router";
import { useState } from "react";
import BEMHelper from "react-bem-helper";

import type { KeysetCardData } from "#/routes/(keysets)/-components/keyset-card";
import * as cardCopy from "#/routes/(keysets)/-components/keyset-card/copy";
import {
  formatKeysetRecordDate,
  formatKeysetSupportingDate,
} from "#/routes/(keysets)/-components/keyset-card/period";
import type { KeysetRecordDate } from "#/routes/(keysets)/-components/keyset-group";
import { KeysetLiveIndicator } from "#/routes/(keysets)/-components/keyset-live-indicator";
import { KeysetShareIconButton } from "#/routes/(keysets)/-components/keyset-share-action";
import { formatKeysetDesigners } from "#/routes/(keysets)/-keyset-designers";
import * as keysetNameCopy from "#/routes/(keysets)/-keyset-name-copy";
import { keysetTransitionName } from "#/routes/(keysets)/-keyset-transition-name";
import type { KeysetResultsKey } from "#/routes/(keysets)/-result-queries";
import {
  thumbnailLoadingProps,
  type ThumbnailLoading,
} from "#/routes/(keysets)/-thumbnail-loading";
import {
  ExternalLinkIconButton,
  InternalLinkIconButton,
} from "#/shared/components/buttons/icon-button";
import { InternalLinkListItemAction, ListItem } from "#/shared/components/list";
import { MdSymbol } from "#/shared/components/symbol";
import { canEditKeysets } from "#/shared/lib/auth/account";
import { useKeysetPalette } from "#/shared/lib/keysets/use-keyset-palette";

import * as copy from "./copy";

const bem = BEMHelper("keyset-list-item");

export interface KeysetListItemProps {
  keyset: KeysetCardData;
  /** Shows when the keyset was added or last updated instead of its group buy or interest check. */
  recordDate?: KeysetRecordDate;
  suspendPalette?: boolean;
  transitionEnabled?: boolean;
  transitionOccurrence?: string;
  resultsKey?: KeysetResultsKey;
  resultTransitionEnabled?: boolean;
  columnStart?: boolean;
  columnEnd?: boolean;
  thumbnailLoading?: ThumbnailLoading;
}

const routeApi = getRouteApi("__root__");
export function KeysetListItem({
  keyset,
  recordDate,
  suspendPalette = false,
  transitionEnabled = true,
  transitionOccurrence,
  resultsKey,
  resultTransitionEnabled = true,
  columnStart,
  columnEnd,
  thumbnailLoading = "lazy",
}: KeysetListItemProps) {
  const { account } = routeApi.useRouteContext();
  const [failedThumbnail, setFailedThumbnail] = useState<string | null>(null);
  const displayName = keysetNameCopy.heading(keyset);
  const name = keysetNameCopy.name(keyset);
  const palette = useKeysetPalette(keyset);
  const imageUnavailable = !keyset.thumbnail || failedThumbnail === keyset.thumbnail;
  const designers = formatKeysetDesigners(keyset.designers);
  const transitionName = keysetTransitionName(keyset.id);
  const mediaTransition = transitionEnabled ? `${transitionName}-media` : "none";
  const period = recordDate
    ? formatKeysetRecordDate(keyset, recordDate)
    : formatKeysetSupportingDate({
        icDate: keyset.ic_date,
        start: keyset.gb_launch,
        startPrecision: keyset.gb_launch_precision,
        end: keyset.gb_end,
      });

  const canEdit = canEditKeysets(account);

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
              {...thumbnailLoadingProps(thumbnailLoading)}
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
          <KeysetLiveIndicator
            {...bem("live")}
            keyset={keyset}
            transitionName={transitionEnabled ? `${transitionName}-live` : "none"}
          />
          {canEdit ? (
            <InternalLinkIconButton
              to="/manage/keysets/edit/$id"
              params={{ id: keyset.id }}
              icon={<MdSymbol>edit</MdSymbol>}
              tooltip={copy.editTooltip}
              tooltipAsLabel={false}
              aria-label={copy.edit(name)}
            />
          ) : (
            <KeysetShareIconButton keysetId={keyset.id} name={name} />
          )}
          <ExternalLinkIconButton
            href={keyset.details}
            target="_blank"
            rel="noopener noreferrer"
            icon={<MdSymbol>open_in_new</MdSymbol>}
            tooltip={cardCopy.openPage}
            tooltipAsLabel={false}
            aria-label={cardCopy.openPageLabel(name)}
            color="tonal"
          />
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
                keysetResults: resultsKey,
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
              <span {...bem("revision")}>{keyset.revision}</span>
            </>
          )}
        </span>
      </InternalLinkListItemAction>
    </ListItem>
  );
}
