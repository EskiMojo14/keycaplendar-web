import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, useCanGoBack, useRouter } from "@tanstack/react-router";

import { IconButton } from "#/shared/components/buttons/icon-button";
import { MdSymbol } from "#/shared/components/symbol";
import { pageMetadata } from "#/shared/lib/metadata";
import { savedSetMembershipOptions } from "#/shared/lib/user-keyset-queries";
import { promiseAllKeyed } from "#/utils";

import { KeysetDetail } from "./-detail";
import { DetailActions } from "./-detail-actions";
import * as copy from "./-detail-copy";
import { keysetDetailOptions } from "./-detail-query";

import detailStyles from "./-detail.css?url";

export const Route = createFileRoute("/(keysets)/keysets/$id")({
  staticData: {
    hideMobileNavigationWhenSignedIn: true,
    appBar: {
      navigation: <DetailBack />,
    },
  },
  loader: async ({ context: { queryClient, supabase, account }, params: { id } }) => {
    const keyset = queryClient.query({ ...keysetDetailOptions(supabase, id), staleTime: "static" });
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
    const { detail } = await promiseAllKeyed({ detail: keyset, memberships });
    return detail;
  },
  head: ({ loaderData, params }) => {
    const title = loaderData ? `${loaderData.profile} ${loaderData.colorway}` : undefined;
    const metadata = pageMetadata({
      title,
      description: copy.description,
      canonicalPath: `/keysets/${encodeURIComponent(params.id)}`,
    });
    const palette = loaderData?.seed_color?.slice(1);
    return {
      ...metadata,
      links: [
        ...metadata.links,
        { rel: "stylesheet", href: detailStyles },
        ...(palette
          ? [{ rel: "stylesheet", href: `/palettes/v1/${palette}.css`, precedence: "palette" }]
          : []),
      ],
    };
  },
  component: RouteComponent,
});

function useKeyset() {
  const { id } = Route.useParams();
  const { supabase } = Route.useRouteContext();
  const { data: keyset } = useSuspenseQuery(keysetDetailOptions(supabase, id));
  return keyset;
}

// oxlint-disable-next-line react/only-export-components
function DetailBack() {
  const router = useRouter();
  const canGoBack = useCanGoBack();
  return (
    <IconButton
      color="standard"
      aria-label={copy.back}
      tooltip={copy.back}
      tooltipOpts={{ placement: "bottom" }}
      icon={<MdSymbol flipRtl>arrow_back</MdSymbol>}
      onClick={() => {
        if (canGoBack) {
          router.history.back();
        } else {
          void router.navigate({ to: "/{-$tab}", params: { tab: undefined } });
        }
      }}
    />
  );
}

// oxlint-disable-next-line react/only-export-components
function RouteComponent() {
  const keyset = useKeyset();
  const { supabase, account } = Route.useRouteContext();
  const actions = account ? (
    <DetailActions
      keysetId={keyset.id}
      accountId={account.id}
      seedColor={keyset.seed_color}
      supabase={supabase}
    />
  ) : undefined;
  return <KeysetDetail keyset={keyset} actions={actions} />;
}
