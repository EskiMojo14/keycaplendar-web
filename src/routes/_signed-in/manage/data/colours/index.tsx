import { useMutation, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";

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
import {
  ColourForm,
  CreateColourFab,
  SystemForm,
} from "#/routes/_signed-in/manage/data/colours/-components/form";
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
  type Colour,
  type ColourSystem,
} from "#/routes/_signed-in/manage/data/colours/-query";
import { useConfirm } from "#/shared/components/confirm/context";
import { MdSymbol } from "#/shared/components/symbol";
import { pageMetadata } from "#/shared/lib/metadata";
import { showSnackbar } from "#/shared/lib/snackbar";
import { useAppDispatch, useAppSelector } from "#/shared/store/hooks";
import { modalClosed, modalOpened, selectModalOpen } from "#/shared/store/ui";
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

type SelectedForm =
  | { kind: "system"; original: ColourSystem }
  | { kind: "colour"; original: Colour };

// oxlint-disable-next-line react/only-export-components
function RouteComponent() {
  const { supabase } = Route.useRouteContext();
  const dispatch = useAppDispatch();
  const systems = useSuspenseQuery(getColourSystems(supabase));
  const colours = useSuspenseQuery(getColours(supabase));
  const search = useDataSearch();
  const [selected, setSelected] = useState<SelectedForm | null>(null);
  const createOpen = useAppSelector((state) => selectModalOpen(state, "createColour"));
  const createSystemOpen = useAppSelector((state) => selectModalOpen(state, "createColourSystem"));
  const confirm = useConfirm();
  useEffect(
    () => () => {
      dispatch(modalClosed("createColour"));
      dispatch(modalClosed("createColourSystem"));
    },
    [dispatch],
  );

  useFetchErrorSnackbar(
    systems.isRefetchError || colours.isRefetchError,
    Math.max(systems.errorUpdatedAt, colours.errorUpdatedAt),
    copy.refreshError,
    copy.retry,
    () => promiseAllKeyed({ systems: systems.refetch(), colours: colours.refetch() }),
  );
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
                    onCreate={() => dispatch(modalOpened("createColourSystem"))}
                    onEdit={(system) => setSelected({ kind: "system", original: system })}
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
              <DataPagination key={search} items={matchingColours}>
                {(visible) => (
                  <ColourList
                    colours={visible}
                    onEdit={(colour) => setSelected({ kind: "colour", original: colour })}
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
                )}
              </DataPagination>
            </section>
          )}
        </>
      )}
      {selected?.kind === "system" && (
        <SystemForm
          supabase={supabase}
          original={selected.original}
          onClose={() => setSelected(null)}
        />
      )}
      {selected?.kind === "colour" && (
        <ColourForm
          supabase={supabase}
          systems={systems.data}
          original={selected.original}
          onClose={() => setSelected(null)}
        />
      )}
      {createOpen && (
        <ColourForm
          supabase={supabase}
          systems={systems.data}
          onClose={() => dispatch(modalClosed("createColour"))}
        />
      )}
      {createSystemOpen && (
        <SystemForm
          supabase={supabase}
          onClose={() => dispatch(modalClosed("createColourSystem"))}
        />
      )}
    </>
  );
}
