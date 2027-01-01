import {
  QueryErrorResetBoundary,
  useQueryErrorResetBoundary,
  useSuspenseQuery,
} from "@tanstack/react-query";
import { CatchBoundary, linkOptions, type ErrorComponentProps } from "@tanstack/react-router";
import { Suspense, useId, useState } from "react";
import BEMHelper from "react-bem-helper";

import * as cardCopy from "#/routes/(keysets)/-components/keyset-card/copy";
import { formatKeysetRecordDate } from "#/routes/(keysets)/-components/keyset-card/period";
import type { KeysetRecordDate } from "#/routes/(keysets)/-components/keyset-group";
import { useFetchErrorSnackbar } from "#/routes/(keysets)/-components/use-fetch-error-snackbar";
import { fittedShapePath } from "#/routes/(keysets)/-fitted-shape-path";
import * as keysetNameCopy from "#/routes/(keysets)/-keyset-name-copy";
import { keysetTransitionName } from "#/routes/(keysets)/-keyset-transition-name";
import { SearchEmptyState } from "#/routes/(keysets)/search/-components/empty-state";
import * as copy from "#/routes/(keysets)/search/-copy";
import { recentKeysetsOptions, type RecentKeyset } from "#/routes/(keysets)/search/-queries";
import { InternalLinkButton } from "#/shared/components/buttons/button";
import { Carousel } from "#/shared/components/carousel";
import { LoadingIndicator } from "#/shared/components/loading-indicator";
import { MdSymbol } from "#/shared/components/symbol";
import { TextPulse } from "#/shared/components/text-pulse";
import { useKeysetPalette } from "#/shared/lib/keysets/use-keyset-palette";
import { useAppSelector } from "#/shared/store/hooks";
import { selectKeysetDetailTransitionSource } from "#/shared/store/ui";
import type { AppSupabaseClient } from "#types/supabase";

const bem = BEMHelper("recent-keysets");
/** Leaves 160px for the image, at which a 320px square thumbnail is sharp on a 2x screen. */
const cardWidth = 184;
/** The image and spacing, then two lines of the name and one of the date. */
const cardHeight = "calc(194px + 3.5rem)";
const thumbnailPaths = {
  created_at: fittedShapePath("Cookie9Sided"),
  updated_at: fittedShapePath("Gem"),
} satisfies Record<KeysetRecordDate, string>;

interface RecentKeysetsProps {
  supabase: AppSupabaseClient;
  accountId: string | null;
  emphasizeTitle?: boolean;
}

/** The sets added and updated most recently, for browsing before searching. */
export function RecentKeysets(props: RecentKeysetsProps) {
  return (
    <QueryErrorResetBoundary>
      {() => (
        <CatchBoundary
          getResetKey={() => props.accountId ?? ""}
          errorComponent={RecentKeysetsError}
          onCatch={(error) => console.error("Could not load recent keysets.", error)}
        >
          <Suspense fallback={<RecentKeysetsLoading />}>
            <RecentKeysetsData {...props} />
          </Suspense>
        </CatchBoundary>
      )}
    </QueryErrorResetBoundary>
  );
}

function RecentKeysetsLoading() {
  return (
    <div {...bem()}>
      <h1 {...bem("heading")}>{copy.emptyState.title}</h1>
      <div {...bem("loading")}>
        <LoadingIndicator label={copy.recent.loading} />
      </div>
    </div>
  );
}

/** Searching still works without these sets, so their failure leaves the usual prompt in place. */
function RecentKeysetsError({ reset }: ErrorComponentProps) {
  const queryReset = useQueryErrorResetBoundary();
  useFetchErrorSnackbar({
    failed: true,
    errorUpdatedAt: 0,
    message: copy.recent.error,
    retryLabel: copy.recent.retry,
    retry: async () => {
      queryReset.reset();
      reset();
    },
  });
  return <SearchEmptyState emphasizeTitle={false} />;
}

function RecentKeysetsData({ supabase, accountId, emphasizeTitle = true }: RecentKeysetsProps) {
  const recent = useSuspenseQuery(recentKeysetsOptions(supabase, accountId));
  useFetchErrorSnackbar({
    failed: recent.isRefetchError,
    errorUpdatedAt: recent.errorUpdatedAt,
    message: copy.recent.refreshError,
    retryLabel: copy.recent.retry,
    retry: recent.refetch,
  });
  const detailSource = useAppSelector(selectKeysetDetailTransitionSource);
  const { added, updated } = recent.data;
  if (!added.length) return <SearchEmptyState emphasizeTitle={emphasizeTitle} />;

  return (
    <div {...bem()} data-keyset-detail-source={detailSource ? "" : undefined}>
      <h1 {...bem("heading")}>
        {emphasizeTitle ? (
          <TextPulse token="headline-small" once>
            {copy.emptyState.title}
          </TextPulse>
        ) : (
          copy.emptyState.title
        )}
      </h1>
      <RecentSection keysets={added} recordDate="created_at" />
      {updated.length > 0 && <RecentSection keysets={updated} recordDate="updated_at" />}
    </div>
  );
}

interface RecentSectionProps {
  keysets: ReadonlyArray<RecentKeyset>;
  recordDate: KeysetRecordDate;
}

function RecentSection({ keysets, recordDate }: RecentSectionProps) {
  const clipId = useId();
  const title = copy.recent.titles[recordDate];
  return (
    <div {...bem("section")}>
      <svg
        width="0"
        height="0"
        aria-hidden="true"
        focusable="false"
        style={{ position: "absolute" }}
      >
        <clipPath id={clipId} clipPathUnits="objectBoundingBox">
          <path d={thumbnailPaths[recordDate]} />
        </clipPath>
      </svg>
      <div {...bem("section-header")}>
        <h2 {...bem("section-heading")}>{title}</h2>
        <InternalLinkButton
          to="/{-$tab}"
          params={{ tab: "archive" }}
          search={{ sortBy: recordDate }}
          color="text"
          aria-label={copy.recent.showAllLabels[recordDate]}
        >
          {copy.recent.showAll}
        </InternalLinkButton>
      </div>
      <Carousel
        label={title}
        variant="uncontained"
        itemWidth={cardWidth}
        itemHeight={cardHeight}
        items={keysets.map((keyset) => {
          const name = keysetNameCopy.name(keyset);
          return {
            id: keyset.id,
            label: name,
            ...linkOptions({
              to: "/keysets/$id/{-$displayName}",
              params: { id: keyset.id, displayName: name },
              state: ({ __TSR_key: locationKey }) => ({
                keysetDetailOrigin: { occurrence: `${recordDate}-${keyset.id}`, locationKey },
              }),
            }),
            content: (
              <RecentCard keyset={keyset} name={name} recordDate={recordDate} clipId={clipId} />
            ),
          };
        })}
      />
    </div>
  );
}

interface RecentCardProps {
  keyset: RecentKeyset;
  name: string;
  recordDate: KeysetRecordDate;
  clipId: string;
}

function RecentCard({ keyset, name, recordDate, clipId }: RecentCardProps) {
  const palette = useKeysetPalette(keyset);
  const transitionName = keysetTransitionName(keyset.id);
  const [failedImages, setFailedImages] = useState<ReadonlyArray<string>>([]);
  const image = [keyset.square_thumbnail, keyset.thumbnail].find(
    (url) => url && !failedImages.includes(url),
  );
  const imageStyle = {
    "--keyset-detail-transition": `${transitionName}-media`,
    clipPath: `url(#${clipId})`,
  };
  function handleImageError(url: string) {
    setFailedImages((previous) => (previous.includes(url) ? previous : [...previous, url]));
  }
  return (
    <>
      {palette && <link rel="stylesheet" href={palette.href} />}
      <div {...bem("card")} data-palette={palette?.selector}>
        {image ? (
          <img
            // A new element, so that the failed image's state isn't read as this one's.
            key={image}
            {...bem("thumbnail")}
            style={imageStyle}
            src={image}
            alt=""
            decoding="async"
            ref={(element) => {
              if (element?.complete && element.naturalWidth === 0) handleImageError(image);
            }}
            onError={() => handleImageError(image)}
          />
        ) : (
          <div {...bem("thumbnail", "unavailable")} style={imageStyle}>
            <MdSymbol size={48} aria-label={cardCopy.unavailableThumbnail(name)}>
              broken_image
            </MdSymbol>
          </div>
        )}
        <p {...bem("name")} style={{ "--keyset-detail-transition": `${transitionName}-name` }}>
          {name}
        </p>
        <p {...bem("date")}>{formatKeysetRecordDate(keyset, recordDate)}</p>
      </div>
    </>
  );
}
