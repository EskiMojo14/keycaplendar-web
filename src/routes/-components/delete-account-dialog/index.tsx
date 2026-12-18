import { useMutation } from "@tanstack/react-query";
import { useEffect, useId, useRef } from "react";
import BEMHelper from "react-bem-helper";

import { Button } from "#/shared/components/buttons/button";
import { Dialog, DialogContent } from "#/shared/components/dialog";
import { MdSymbol } from "#/shared/components/symbol";
import { deleteCurrentAccount } from "#/shared/lib/auth";

import * as copy from "./copy";

const deleteAccountBem = BEMHelper("delete-account-dialog");

interface DeleteAccountDialogProps {
  open: boolean;
  onClose: () => void;
  onDeleted: () => void;
}

export function DeleteAccountDialog({ open, onClose, onDeleted }: DeleteAccountDialogProps) {
  const cancelRef = useRef<HTMLButtonElement>(null);
  const errorId = useId();
  const deletionOptions = deleteCurrentAccount();
  const deletion = useMutation({
    ...deletionOptions,
    onSuccess: async (result, variables, onMutateResult, mutationContext) => {
      await deletionOptions.onSuccess?.(result, variables, onMutateResult, mutationContext);
      if (result.status === "deleted") onDeleted();
    },
    onError: (error) => {
      console.error("Could not delete the account.", error);
    },
  });

  let errorMessage: string | null = null;
  if (deletion.isError) errorMessage = copy.deleteAccount.error;
  else if (deletion.data?.status === "last-admin") errorMessage = copy.deleteAccount.lastAdminError;

  useEffect(() => {
    // showModal would focus the body, which is only a scroll container during the
    // opening animation; focus is then lost when the animation ends.
    if (open) cancelRef.current?.focus();
  }, [open]);

  function close() {
    deletion.reset();
    onClose();
  }

  return (
    <Dialog
      variant="alert"
      open={open}
      onClose={close}
      closedby={deletion.isPending ? "none" : "any"}
    >
      {({ close: closeDialog }) => (
        <DialogContent
          title={copy.deleteAccount.title}
          description={copy.deleteAccount.description}
          heroIcon={<MdSymbol size={24}>person_remove</MdSymbol>}
          actions={
            <>
              <Button
                ref={cancelRef}
                color="text"
                disabled={deletion.isPending}
                onClick={() => closeDialog()}
              >
                {copy.deleteAccount.cancel}
              </Button>
              <Button
                {...deleteAccountBem({ element: "confirm" })}
                color="filled"
                loading={deletion.isPending}
                aria-describedby={errorMessage ? errorId : undefined}
                onClick={() => deletion.mutate()}
              >
                {copy.deleteAccount.confirm}
              </Button>
            </>
          }
        >
          <p>{copy.deleteAccount.removed}</p>
          <p>{copy.deleteAccount.kept}</p>
          {errorMessage && (
            <p id={errorId} role="alert">
              {errorMessage}
            </p>
          )}
        </DialogContent>
      )}
    </Dialog>
  );
}
