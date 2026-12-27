"use client";

import { useCommandSelector } from "@cmdkey/react";
import type { CommandStore } from "@cmdkey/react/store";

import {
  AlertDialog,
  AlertDialogClose,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogPopup,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";

export function Confirmation({ store }: { readonly store: CommandStore }) {
  const confirmation = useCommandSelector(store, (state) => state.confirmation());
  const isDiscard = confirmation?.kind === "discard";

  return (
    <AlertDialog
      open={confirmation != null}
      onOpenChange={(open) => {
        if (!open) store.cancelConfirmation();
      }}
    >
      <AlertDialogPopup className="max-w-sm">
        <AlertDialogHeader>
          <AlertDialogTitle>{confirmation?.title}</AlertDialogTitle>
          <AlertDialogDescription>
            {isDiscard
              ? "Your unsaved form changes will be discarded."
              : "This action cannot be undone. Confirm only if you want to continue."}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter variant="bare">
          <AlertDialogClose render={<Button variant="outline" type="button" />}>
            {isDiscard ? "Keep editing" : "Cancel"}
          </AlertDialogClose>
          <Button type="button" onClick={() => void store.confirm()}>
            {isDiscard ? "Discard changes" : "Confirm action"}
          </Button>
        </AlertDialogFooter>
      </AlertDialogPopup>
    </AlertDialog>
  );
}
