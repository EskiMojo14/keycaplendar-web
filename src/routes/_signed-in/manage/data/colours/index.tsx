import { useMutation, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";

import { useFetchErrorSnackbar } from "#/routes/(keysets)/-components/use-fetch-error-snackbar";
import { ManageBack } from "#/routes/_signed-in/manage/-components/back";
import { DataNoResults } from "#/routes/_signed-in/manage/data/-components/no-results";
import { DataPagination } from "#/routes/_signed-in/manage/data/-components/pagination";
import { DataSearchAppBar } from "#/routes/_signed-in/manage/data/-components/search";
import {
  filterData,
  useDataSearch,
} from "#/routes/_signed-in/manage/data/-components/search/query";
import * as dataCopy from "#/routes/_signed-in/manage/data/-copy";
import { CreateColourFab } from "#/routes/_signed-in/manage/data/colours/-components/create-fab";
import { ColourDialogs } from "#/routes/_signed-in/manage/data/colours/-components/form";
import {
  ColourList,
  ColourSystemsList,
} from "#/routes/_signed-in/manage/data/colours/-components/list";
import * as copy from "#/routes/_signed-in/manage/data/colours/-copy";
import {
  deleteColour,
  deleteColourSystem,
  getColours,
  getColourSystems,
} from "#/routes/_signed-in/manage/data/colours/-query";
import { useConfirm } from "#/shared/components/confirm/context";
import { MdSymbol } from "#/shared/components/symbol";
import { pageMetadata } from "#/shared/lib/metadata";
import { showSnackbar } from "#/shared/lib/snackbar";
import { useAppDispatch } from "#/shared/store/hooks";
import { modalClosed, modalOpened } from "#/shared/store/ui";
import { promiseAllKeyed } from "#/utils";

import styles from "#/routes/_signed-in/manage/data/-styles.css?url";

export const Route = createFileRoute("/_signed-in/manage/data/colours/")({
  staticData: {
    appBar: {
      search: (
        <DataSearchAppBar from="/manage/data/colours/" label={dataCopy.searchLabels.colours} />
      ),
      navigation: <ManageBack />,
    },
    fab: <CreateColourFab />,
  },
  loader: async ({ context: { supabase, queryClient } }) => {
    await promiseAllKeyed({
      systems: queryClient.query({ ...getColourSystems(supabase), staleTime: "static" }),
      colours: queryClient.query({ ...getColours(supabase), staleTime: "static" }),
    });
  },
  onLeave: ({ context }) => {
    context.store.dispatch(modalClosed("colour"));
    context.store.dispatch(modalClosed("colourSystem"));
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
  const dispatch = useAppDispatch();
  const systems = useSuspenseQuery(getColourSystems(supabase));
  const colours = useSuspenseQuery(getColours(supabase));
  const search = useDataSearch();
  const confirm = useConfirm();

  useFetchErrorSnackbar({
    failed: systems.isRefetchError || colours.isRefetchError,
    errorUpdatedAt: Math.max(systems.errorUpdatedAt, colours.errorUpdatedAt),
    message: copy.refreshError,
    retryLabel: copy.retry,
    retry: () => promiseAllKeyed({ systems: systems.refetch(), colours: colours.refetch() }),
  });
  const onDeleteError = (error: Error) => {
    console.error("Could not delete colour catalogue item", error);
    dispatch(showSnackbar({ message: copy.deleteError, showCloseButton: true, sound: "error" }));
  };
  const systemDeletion = useMutation({ ...deleteColourSystem(supabase), onError: onDeleteError });
  const colourDeletion = useMutation({ ...deleteColour(supabase), onError: onDeleteError });
  const matchingSystems = filterData(systems.data, search, (system) => system.name);
  const matchingColours = filterData(
    colours.data,
    search,
    (colour) => `${colour.system_name} ${colour.code}`,
  );
  const empty = systems.data.length === 0;
  const noMatches = !empty && matchingSystems.length === 0 && matchingColours.length === 0;
  return (
    <>
      <h1 className="data-management-title">{copy.title}</h1>
      {noMatches ? (
        <DataNoResults />
      ) : (
        <>
          {(empty || matchingSystems.length > 0) && (
            <section className="data-management-colour-section">
              <h2>{copy.systemsHeading}</h2>
              <DataPagination key={search} items={matchingSystems}>
                {(visible) => (
                  <ColourSystemsList
                    systems={visible}
                    onCreate={() => dispatch(modalOpened("colourSystem"))}
                    onEdit={(system) => dispatch(modalOpened("colourSystem", { original: system }))}
                    onDelete={(system) =>
                      void confirm({
                        heroIcon: <MdSymbol>delete</MdSymbol>,
                        title: copy.deleteSystemLabel(system.name),
                        description: copy.deleteSystemConfirmation(system.name),
                        confirmLabel: copy.deleteAction,
                        destructive: true,
                      }).then((confirmed) => confirmed && systemDeletion.mutate(system.name))
                    }
                  />
                )}
              </DataPagination>
            </section>
          )}
          {matchingColours.length > 0 && (
            <section className="data-management-colour-section">
              <h2>{copy.coloursHeading}</h2>
              <ColourList
                key={search}
                colours={matchingColours}
                onEdit={(colour) => dispatch(modalOpened("colour", { original: colour }))}
                onDelete={(colour) =>
                  void confirm({
                    heroIcon: <MdSymbol>delete</MdSymbol>,
                    title: copy.deleteColourLabel(colour.system_name, colour.code),
                    description: copy.deleteColourConfirmation(colour.system_name, colour.code),
                    confirmLabel: copy.deleteAction,
                    destructive: true,
                  }).then((confirmed) => confirmed && colourDeletion.mutate(colour))
                }
              />
            </section>
          )}
        </>
      )}
      <ColourDialogs supabase={supabase} systems={systems.data} />
    </>
  );
}
