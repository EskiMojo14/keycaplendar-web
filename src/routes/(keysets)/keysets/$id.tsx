import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, useCanGoBack, useRouter } from "@tanstack/react-router";

import { IconButton } from "#/shared/components/buttons/icon-button";
import { MdSymbol } from "#/shared/components/symbol";
import type { TopAppBarProps } from "#/shared/components/top-app-bar";
import { pageMetadata } from "#/shared/lib/metadata";

import { KeysetDetail } from "./-detail";
import { KeysetDetailAppBar } from "./-detail-app-bar";
import * as copy from "./-detail-copy";
import { KeysetDetailFooter } from "./-detail-footer";
import { keysetDetailOptions } from "./-detail-query";

import detailStyles from "./-detail.css?url";

export const Route = createFileRoute("/(keysets)/keysets/$id")({
  staticData: {
    appBar: {
      component: DetailAppBar,
      title: <DetailTitle />,
      navigation: <DetailBack />,
    },
    footer: <DetailFooter />,
  },
  loader: ({ context: { queryClient, supabase }, params: { id } }) =>
    queryClient.query({ ...keysetDetailOptions(supabase, id), staleTime: "static" }),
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
function DetailAppBar(props: TopAppBarProps) {
  const keyset = useKeyset();
  return <KeysetDetailAppBar {...props} keyset={keyset} />;
}

// oxlint-disable-next-line react/only-export-components
function DetailFooter() {
  const keyset = useKeyset();
  return <KeysetDetailFooter keyset={keyset} />;
}

// oxlint-disable-next-line react/only-export-components
function DetailTitle() {
  const keyset = useKeyset();
  return `${keyset.profile} ${keyset.colorway}`;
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
  return <KeysetDetail keyset={keyset} />;
}
