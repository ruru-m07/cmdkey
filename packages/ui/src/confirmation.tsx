"use client";

import { AlertDialog } from "@base-ui/react/alert-dialog";
import { useCommandSelector } from "@cmdkey/react";
import type { ReactNode } from "react";

import { usePalette } from "./context.js";
import { type PartProps, useSlot } from "./part.js";

/** The confirmation's title, such as the command that asked. */
export function ConfirmationTitle({
  className,
  children,
}: {
  readonly className?: string;
  readonly children?: ReactNode;
}) {
  const { store } = usePalette();
  const confirmation = useCommandSelector(store, (state) => state.confirmation());
  return (
    <AlertDialog.Title className={className} data-slot="confirm-title">
      {children ?? confirmation?.title}
    </AlertDialog.Title>
  );
}

export function ConfirmationDescription({
  className,
  children,
}: {
  readonly className?: string;
  readonly children?: ReactNode;
}) {
  const { store, labels } = usePalette();
  const confirmation = useCommandSelector(store, (state) => state.confirmation());
  return (
    <AlertDialog.Description className={className} data-slot="confirm-description">
      {children ??
        (confirmation?.kind === "discard"
          ? labels.discardDescription
          : labels.destructiveDescription)}
    </AlertDialog.Description>
  );
}

/** Holds the two buttons. */
export function ConfirmationActions({ render, ref, ...rest }: PartProps<"div">) {
  return useSlot({ tag: "div", slot: "confirm-actions", render, ref: ref as never, rest });
}

/** Cancels. Base UI puts focus here first, so Enter never confirms by accident. */
export function ConfirmationCancel({
  className,
  children,
}: {
  readonly className?: string;
  readonly children?: ReactNode;
}) {
  const { store, labels } = usePalette();
  const confirmation = useCommandSelector(store, (state) => state.confirmation());
  return (
    <AlertDialog.Close className={className} data-slot="confirm-cancel" type="button">
      {children ?? (confirmation?.kind === "discard" ? labels.keepEditing : labels.cancel)}
    </AlertDialog.Close>
  );
}

/** Confirms: runs the command, or discards the form. */
export function ConfirmationAccept({ render, ref, children, ...rest }: PartProps<"button">) {
  const { store, labels } = usePalette();
  const confirmation = useCommandSelector(store, (state) => state.confirmation());
  return useSlot({
    tag: "button",
    slot: "confirm-accept",
    render,
    ref: ref as never,
    props: {
      type: "button",
      "data-kind": confirmation?.kind,
      children: children ?? (confirmation?.kind === "discard" ? labels.discard : labels.confirm),
      onClick: () => void store.confirm(),
    },
    rest,
  });
}

export interface ConfirmationProps {
  /** The popup. */
  readonly className?: string;
  readonly backdropClassName?: string;
  readonly viewportClassName?: string;
  /** Defaults to the title, description, and a cancel and accept button. */
  readonly children?: ReactNode;
}

/** Discard and destructive confirmations on Base UI Alert Dialog. Focus starts on Cancel. */
export function Confirmation({
  className,
  backdropClassName,
  viewportClassName,
  children,
}: ConfirmationProps) {
  const { store } = usePalette();
  const open = useCommandSelector(store, (state) => state.confirmation() != null);
  return (
    <AlertDialog.Root
      open={open}
      onOpenChange={(next) => {
        if (!next) store.cancelConfirmation();
      }}
    >
      <AlertDialog.Portal>
        <AlertDialog.Backdrop
          className={backdropClassName}
          data-slot="confirm-backdrop"
          style={{ position: "fixed", inset: 0 }}
        />
        <AlertDialog.Viewport
          className={viewportClassName}
          data-slot="confirm-viewport"
          style={{ position: "fixed", inset: 0, display: "grid", placeItems: "center" }}
        >
          <AlertDialog.Popup className={className} data-slot="confirm">
            {children ?? (
              <>
                <ConfirmationTitle />
                <ConfirmationDescription />
                <ConfirmationActions>
                  <ConfirmationCancel />
                  <ConfirmationAccept />
                </ConfirmationActions>
              </>
            )}
          </AlertDialog.Popup>
        </AlertDialog.Viewport>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}
