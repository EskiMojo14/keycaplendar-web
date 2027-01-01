import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";

import { ManageBack } from "#/routes/_signed-in/manage/-components/back";
import { CreateDataFab } from "#/routes/_signed-in/manage/data/-components/create-fab";
import { DataPage } from "#/routes/_signed-in/manage/data/-components/page";
import { DataSearchAppBar } from "#/routes/_signed-in/manage/data/-components/search";
import * as dataCopy from "#/routes/_signed-in/manage/data/-copy";
import { ManufacturerDialogs } from "#/routes/_signed-in/manage/data/manufacturers/-components/form";
import { ManufacturerList } from "#/routes/_signed-in/manage/data/manufacturers/-components/list";
import {
  deleteManufacturer,
  getAllManufacturers,
} from "#/routes/_signed-in/manage/data/manufacturers/-query";
import { pageMetadata } from "#/shared/lib/metadata";

import * as copy from "./-copy";

import styles from "#/routes/_signed-in/manage/data/-styles.css?url";

export const Route = createFileRoute("/_signed-in/manage/data/manufacturers/")({
  staticData: {
    appBar: {
      search: (
        <DataSearchAppBar
          from="/manage/data/manufacturers/"
          label={dataCopy.searchLabels.manufacturers}
        />
      ),
      navigation: <ManageBack />,
    },
    fab: <CreateDataFab modal="manufacturer" label={copy.create} />,
  },
  loader: async ({ context: { supabase, queryClient } }) => {
    await queryClient.query({ ...getAllManufacturers(supabase), staleTime: "static" });
  },
  head: () => {
    const metadata = pageMetadata({
      title: copy.title,
      description: copy.description,
      noIndex: true,
    });
    return { ...metadata, links: [...metadata.links, { rel: "stylesheet", href: styles }] };
  },
  component: RouteComponent,
});

// oxlint-disable-next-line react/only-export-components
function RouteComponent() {
  const { supabase } = Route.useRouteContext();
  const manufacturers = useSuspenseQuery(getAllManufacturers(supabase));
  return (
    <>
      <DataPage
        modal="manufacturer"
        query={manufacturers}
        getName={(manufacturer) => manufacturer.name}
        deletion={deleteManufacturer(supabase)}
        copy={copy}
      >
        {(visibleManufacturers, actions) => (
          <ManufacturerList manufacturers={visibleManufacturers} {...actions} />
        )}
      </DataPage>
      <ManufacturerDialogs />
    </>
  );
}
