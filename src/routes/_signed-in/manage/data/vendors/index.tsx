import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";

import { ManageBack } from "#/routes/_signed-in/manage/-components/back";
import { CreateDataFab } from "#/routes/_signed-in/manage/data/-components/create-fab";
import { DataPage } from "#/routes/_signed-in/manage/data/-components/page";
import { DataSearchAppBar } from "#/routes/_signed-in/manage/data/-components/search";
import * as dataCopy from "#/routes/_signed-in/manage/data/-copy";
import { VendorDialogs } from "#/routes/_signed-in/manage/data/vendors/-components/form";
import { VendorList } from "#/routes/_signed-in/manage/data/vendors/-components/list";
import { deleteVendor, getAllVendors } from "#/routes/_signed-in/manage/data/vendors/-query";
import { pageMetadata } from "#/shared/lib/metadata";

import * as copy from "./-copy";

import styles from "#/routes/_signed-in/manage/data/-styles.css?url";

export const Route = createFileRoute("/_signed-in/manage/data/vendors/")({
  staticData: {
    appBar: {
      search: (
        <DataSearchAppBar from="/manage/data/vendors/" label={dataCopy.searchLabels.vendors} />
      ),
      navigation: <ManageBack />,
    },
    fab: <CreateDataFab modal="vendor" label={copy.create} />,
  },
  loader: async ({ context: { supabase, queryClient } }) => {
    await queryClient.query({ ...getAllVendors(supabase), staleTime: "static" });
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
  const vendors = useSuspenseQuery(getAllVendors(supabase));
  return (
    <>
      <DataPage
        modal="vendor"
        query={vendors}
        getName={(vendor) => vendor.name}
        deletion={deleteVendor(supabase)}
        copy={copy}
      >
        {(visibleVendors, actions) => <VendorList vendors={visibleVendors} {...actions} />}
      </DataPage>
      <VendorDialogs />
    </>
  );
}
