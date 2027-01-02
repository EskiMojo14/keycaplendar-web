import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, getRouteApi, redirect, rootRouteId } from "@tanstack/react-router";

import * as keysetNameCopy from "#/routes/(keysets)/-keyset-name-copy";
import { keysetShareUrl } from "#/routes/(keysets)/-keyset-share-url";
import { Wordmark } from "#/shared/components/wordmark";
import { colorStylePreference } from "#/shared/constants/preferences";
import { canEditKeysets, publicProfile } from "#/shared/lib/auth/account";
import { keysetPalette, keysetSeedPalettes } from "#/shared/lib/keysets";
import { collectionChoicesOptions } from "#/shared/lib/keysets/collections";
import { savedSetMembershipOptions } from "#/shared/lib/keysets/saved-queries";
import { useKeysetPalette } from "#/shared/lib/keysets/use-keyset-palette";
import { pageMetadata } from "#/shared/lib/metadata";
import { savedColorStyle } from "#/shared/lib/palette/saved-color-style";
import { preloadQuery } from "#/shared/lib/query";
import { promiseAllKeyed } from "#/utils";

import { DetailActions, PublicDetailActions } from "./-components/detail-actions";
import { useDeleteKeyset } from "./-components/detail-actions/use-delete-keyset";
import { DetailBack } from "./-components/detail-back";
import { useEscapeBack } from "./-components/detail-back/use-escape-back";
import { KeysetDetail } from "./-components/keyset-detail";
import { ResultNavigation } from "./-components/result-navigation";
import { useResultNavigation } from "./-components/result-navigation/use-result-navigation";
import * as copy from "./-detail-copy";
import { keysetDetailOptions } from "./-detail-query";

import creatorStyles from "#/routes/(keysets)/-components/collection-creator/index.css?url";
import collectionFormStyles from "#/routes/(keysets)/-components/collection-form/index.css?url";
import collectionsStyles from "./-components/collections-dialog/index.css?url";
import detailStyles from "./-components/keyset-detail/index.css?url";
import navigationStyles from "./-components/result-navigation/index.css?url";

export const Route = createFileRoute("/(keysets)/keysets/$id/{-$displayName}")({
  staticData: {
    hideMobileNavigation: true,
    appBar: {
      title: <Wordmark />,
      navigation: <DetailBack />,
    },
  },
  loader: async ({ context: { queryClient, supabase, account }, params: { id, displayName } }) => {
    // Revalidate on entry so cached details cannot preserve an outdated URL name.
    const keyset = queryClient.query({ ...keysetDetailOptions(supabase, id), staleTime: 0 });
    const memberships = account
      ? queryClient
          .query({
            ...savedSetMembershipOptions(supabase, account.id, id),
            staleTime: "static",
          })
          .catch((error: unknown) => {
            console.error("Could not preload saved-set status.", error);
          })
      : undefined;
    if (account) {
      preloadQuery(queryClient, collectionChoicesOptions({ supabase, accountId: account.id }, id));
    }
    const { detail } = await promiseAllKeyed({ detail: keyset, memberships });
    const latestDisplayName = keysetNameCopy.name(detail);
    if (displayName !== latestDisplayName) {
      throw redirect({
        to: "/keysets/$id/{-$displayName}",
        params: { id, displayName: latestDisplayName },
        search: true,
        hash: true,
        state: true,
        replace: true,
      });
    }
    return { ...detail, routePalette: keysetSeedPalettes([detail])[0] };
  },
  head: ({ loaderData, params, matches }) => {
    const title = loaderData ? keysetNameCopy.name(loaderData) : undefined;
    const metadata = pageMetadata({
      title,
      description: copy.description,
      canonicalPath: title
        ? `/keysets/${encodeURIComponent(params.id)}/${encodeURIComponent(title)}`
        : undefined,
    });
    const palette = loaderData ? keysetPalette(loaderData, savedColorStyle(matches)) : undefined;
    const extendedColorHexes = loaderData
      ? [
          ...new Set(
            loaderData.keyset_colors.flatMap(({ hex, is_generic }) =>
              !is_generic && hex ? [hex] : [],
            ),
          ),
        ]
      : [];
    const extendedColorPreloads = extendedColorHexes.map((hex) => ({
      rel: "preload" as const,
      href: `/extended-colors/v1/${hex.slice(1)}.css`,
      as: "style" as const,
    }));
    // disabled: false prevents React from deduplicating this link against a result.
    return {
      ...metadata,
      links: [
        ...metadata.links,
        { rel: "stylesheet", href: detailStyles },
        { rel: "stylesheet", href: navigationStyles },
        { rel: "stylesheet", href: collectionsStyles },
        { rel: "stylesheet", href: collectionFormStyles },
        { rel: "stylesheet", href: creatorStyles },
        ...(palette
          ? [
              { rel: "stylesheet", href: palette.href, disabled: false },
              { rel: "stylesheet", href: palette.harmonizedHref, disabled: false },
            ]
          : []),
        ...extendedColorPreloads,
      ],
    };
  },
  component: RouteComponent,
});

const rootApi = getRouteApi(rootRouteId);

function useKeyset() {
  const { id } = Route.useParams();
  const { supabase } = Route.useRouteContext();
  const { data: keyset } = useSuspenseQuery(keysetDetailOptions(supabase, id));
  return keyset;
}

// oxlint-disable-next-line react/only-export-components
function RouteComponent() {
  useEscapeBack();
  const { previous, next, swipeHandlers } = useResultNavigation();
  const keyset = useKeyset();
  const loadedKeyset = Route.useLoaderData();
  const palette = useKeysetPalette(keyset);
  const savedStyle = rootApi.useLoaderData({
    select: (data) => data?.preferences?.colorStyle ?? colorStylePreference.defaultValue,
  });
  // The head links this palette, until a refetch or a new colour style changes it.
  const loadedPalette = keysetPalette(loadedKeyset, savedStyle);
  const refreshedPalette = palette?.href !== loadedPalette?.href ? palette : undefined;
  const { supabase, account } = Route.useRouteContext();
  const displayName = keysetNameCopy.name(keyset);
  const shareUrl = keysetShareUrl(keyset.id, displayName);
  const { onDelete, deleting } = useDeleteKeyset(supabase, { id: keyset.id, name: displayName });
  const canEdit = canEditKeysets(account);
  const actions = account ? (
    <DetailActions
      keysetId={keyset.id}
      shareUrl={shareUrl}
      accountId={account.id}
      creator={publicProfile(account)}
      seedColor={palette?.primary ?? null}
      accentColor={palette?.accent}
      preservePrimaryChroma={palette?.preservePrimaryChroma}
      supabase={supabase}
      canEdit={canEdit}
      onDelete={canEdit ? onDelete : undefined}
      deleting={deleting}
    />
  ) : (
    <PublicDetailActions
      shareUrl={shareUrl}
      seedColor={palette?.primary ?? null}
      accentColor={palette?.accent}
      preservePrimaryChroma={palette?.preservePrimaryChroma}
    />
  );
  return (
    <>
      {refreshedPalette && (
        <>
          <link rel="stylesheet" href={refreshedPalette.href} />
          <link rel="stylesheet" href={refreshedPalette.harmonizedHref} />
        </>
      )}
      {/* The key gives each keyset a new heading, which must take focus to be announced. */}
      <KeysetDetail
        key={keyset.id}
        keyset={keyset}
        actions={actions}
        navigation={<ResultNavigation previous={previous} next={next} />}
        swipeHandlers={swipeHandlers}
      />
    </>
  );
}
