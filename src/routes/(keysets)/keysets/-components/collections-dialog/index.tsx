import {
  QueryErrorResetBoundary,
  useMutation,
  useQueryErrorResetBoundary,
  useSuspenseQuery,
} from "@tanstack/react-query";
import { CatchBoundary, type ErrorComponentProps } from "@tanstack/react-router";
import { Suspense, useState } from "react";
import BEMHelper from "react-bem-helper";

import { CreateCollectionDialog } from "#/routes/(keysets)/-components/collection-form";
import { CollectionSymbol } from "#/routes/(keysets)/-components/collection-symbol";
import { Button } from "#/shared/components/buttons/button";
import { Dialog, DialogContent } from "#/shared/components/dialog";
import { List, SelectableListItem } from "#/shared/components/list";
import { LoadingIndicator } from "#/shared/components/loading-indicator";
import { MdSymbol } from "#/shared/components/symbol";
import type { PublicProfile } from "#/shared/lib/auth/account";
import {
  collectionChoicesOptions,
  setCollectionMembership,
  type CollectionChoice,
} from "#/shared/lib/keysets/collections";
import type { AppSupabaseClient } from "#types/supabase";

import * as copy from "./copy";

const bem = BEMHelper("collections-dialog");

interface KeysetCollectionsProps {
  supabase: AppSupabaseClient;
  accountId: string;
  keysetId: string;
}

export interface CollectionsDialogProps extends KeysetCollectionsProps {
  /** How other people see the account, previewed before it shares a new collection. */
  creator: PublicProfile;
  open: boolean;
  onClose: () => void;
}

interface ErrorChangeProps {
  onErrorChange: (error: string | undefined) => void;
}

/**
 * Chooses which of the account's collections contain a keyset, saving each change as it's made.
 * Making a new collection closes the list and opens the form in its place.
 */
export function CollectionsDialog({ open, onClose, creator, ...props }: CollectionsDialogProps) {
  const [error, setError] = useState<string>();
  const [step, setStep] = useState<"choose" | "leaving" | "create">("choose");
  return (
    <>
      <Dialog
        {...bem()}
        open={open && step === "choose"}
        onClose={() => {
          setError(undefined);
          if (step === "leaving") setStep("create");
          else onClose();
        }}
      >
        {({ requestClose }) => (
          <DialogContent
            title={copy.title}
            error={error}
            actions={
              <>
                <Button
                  color="tonal"
                  icon={<MdSymbol>add</MdSymbol>}
                  onClick={() => setStep("leaving")}
                >
                  {copy.create}
                </Button>
                <Button color="text" onClick={() => requestClose()}>
                  {copy.done}
                </Button>
              </>
            }
          >
            <QueryErrorResetBoundary>
              {() => (
                <CatchBoundary
                  getResetKey={() => props.keysetId}
                  errorComponent={ChoicesError}
                  onCatch={(cause) => console.error("Could not load collections.", cause)}
                >
                  <Suspense
                    fallback={
                      <div {...bem("loading")}>
                        <LoadingIndicator label={copy.loading} />
                      </div>
                    }
                  >
                    <CollectionChoices {...props} onErrorChange={setError} />
                  </Suspense>
                </CatchBoundary>
              )}
            </QueryErrorResetBoundary>
          </DialogContent>
        )}
      </Dialog>
      {open && step === "create" && (
        <CreateCollectionDialog
          {...props}
          creator={creator}
          onClose={() => {
            setStep("choose");
            onClose();
          }}
        />
      )}
    </>
  );
}

function ChoicesError({ reset }: ErrorComponentProps) {
  const queryReset = useQueryErrorResetBoundary();
  return (
    <>
      <p role="alert">{copy.loadError}</p>
      <Button
        color="outlined"
        onClick={() => {
          queryReset.reset();
          reset();
        }}
      >
        {copy.retry}
      </Button>
    </>
  );
}

function CollectionChoices({ onErrorChange, ...props }: KeysetCollectionsProps & ErrorChangeProps) {
  const { data } = useSuspenseQuery(collectionChoicesOptions(props, props.keysetId));
  if (!data.length) return <p {...bem("empty")}>{copy.empty}</p>;
  return (
    <List selectionMode="multiple" aria-label={copy.listLabel}>
      {data.map((choice) => (
        <CollectionOption
          key={choice.id}
          {...props}
          choice={choice}
          onErrorChange={onErrorChange}
        />
      ))}
    </List>
  );
}

interface CollectionOptionProps extends KeysetCollectionsProps, ErrorChangeProps {
  choice: CollectionChoice;
}

function CollectionOption({ choice, onErrorChange, ...props }: CollectionOptionProps) {
  const membership = useMutation({
    ...setCollectionMembership(props, props.keysetId),
    // Changes to one collection apply in the order they were made.
    scope: { id: JSON.stringify(["collection-membership", choice.id, props.keysetId]) },
    onMutate: () => onErrorChange(undefined),
    onError: (error, { selected }) => {
      console.error("Could not update a collection.", error);
      onErrorChange(selected ? copy.addError(choice.name) : copy.removeError(choice.name));
    },
  });
  const selected = membership.isPending ? membership.variables.selected : choice.selected;
  return (
    <SelectableListItem
      leading={<CollectionSymbol icon={choice.icon} fill={selected} />}
      selected={selected}
      onSelectedChange={(next) => membership.mutate({ collectionId: choice.id, selected: next })}
      supporting={choice.shared ? copy.isShared : copy.isPrivate}
    >
      {choice.name}
    </SelectableListItem>
  );
}
