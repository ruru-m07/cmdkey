"use client";

import { AlertDialog } from "@base-ui/react/alert-dialog";
import { useCommandSelector } from "@cmdkey/react";

import { usePalette } from "./context.js";

/** Discard and destructive confirmations. Base UI traps focus and puts it on Cancel first. */
export function Confirmation() {
  const { store, classNames, labels } = usePalette();
  const confirmation = useCommandSelector(store, (state) => state.confirmation());
  const isDiscard = confirmation?.kind === "discard";

  return (
    <AlertDialog.Root
      open={confirmation != null}
      onOpenChange={(open) => {
        if (!open) store.cancelConfirmation();
      }}
    >
      <AlertDialog.Portal>
        <AlertDialog.Backdrop
          className={classNames.confirmBackdrop}
          style={{ position: "fixed", inset: 0 }}
        />
        <AlertDialog.Viewport
          className={classNames.confirmViewport}
          style={{ position: "fixed", inset: 0, display: "grid", placeItems: "center" }}
        >
          <AlertDialog.Popup className={classNames.confirmPopup} data-slot="confirm">
            <AlertDialog.Title className={classNames.confirmTitle}>
              {confirmation?.title}
            </AlertDialog.Title>
            <AlertDialog.Description className={classNames.confirmDescription}>
              {isDiscard ? labels.discardDescription : labels.destructiveDescription}
            </AlertDialog.Description>
            <div className={classNames.confirmActions}>
              <AlertDialog.Close className={classNames.confirmCancel} type="button">
                {isDiscard ? labels.keepEditing : labels.cancel}
              </AlertDialog.Close>
              <button
                className={classNames.confirmAccept}
                data-kind={confirmation?.kind}
                type="button"
                onClick={() => void store.confirm()}
              >
                {isDiscard ? labels.discard : labels.confirm}
              </button>
            </div>
          </AlertDialog.Popup>
        </AlertDialog.Viewport>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}
