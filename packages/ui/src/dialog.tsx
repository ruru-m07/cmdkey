"use client";

import { Dialog as BaseDialog } from "@base-ui/react/dialog";
import { useCommandSelector } from "@cmdkey/react";
import { type ReactNode, useLayoutEffect, useRef, useState } from "react";

import { PortalContext, usePalette } from "./context.js";

export interface DialogProps {
  /** The popup. */
  readonly className?: string;
  readonly backdropClassName?: string;
  /** Positions the popup. Fixed `padding-top` here keeps the search field from moving. */
  readonly viewportClassName?: string;
  readonly children?: ReactNode;
}

/**
 * A modal over the store's open state: Base UI Dialog with its backdrop, a
 * positioning viewport and a popup. Escape peels one layer at a time:
 * confirmation, actions, page, query, then the dialog. Focus returns to the
 * element that had it when the palette opened.
 */
export function Dialog({ className, backdropClassName, viewportClassName, children }: DialogProps) {
  const { store, classNames, labels, handleKeyDown } = usePalette();
  const open = useCommandSelector(store, (state) => state.openState()) === "open";
  const opener = useRef<HTMLElement | null>(null);
  // Popups (a select) open into the dialog so using them is not an outside press.
  const [popup, setPopup] = useState<HTMLElement | null>(null);

  // The store opens the dialog without a Base UI trigger, so remember who had focus
  // and hand it back when the palette closes.
  useLayoutEffect(() => {
    if (!open) return;
    const active = document.activeElement;
    opener.current = active instanceof HTMLElement && active !== document.body ? active : null;
  }, [open]);

  return (
    <BaseDialog.Root
      open={open}
      onOpenChange={(next, details) => {
        if (!next && details.reason === "escape-key") {
          const event = details.event;
          const handled = store.handleKey({
            key: "Escape",
            metaKey: "metaKey" in event ? event.metaKey : false,
            ctrlKey: "ctrlKey" in event ? event.ctrlKey : false,
            altKey: "altKey" in event ? event.altKey : false,
            shiftKey: "shiftKey" in event ? event.shiftKey : false,
          });
          if (handled) {
            details.cancel();
            return;
          }
        }
        if (next) store.open();
        else store.close();
      }}
    >
      <BaseDialog.Portal>
        <BaseDialog.Backdrop
          className={backdropClassName ?? classNames.backdrop}
          data-slot="backdrop"
          style={{ position: "fixed", inset: 0 }}
        />
        <BaseDialog.Viewport
          className={viewportClassName ?? classNames.viewport}
          data-slot="viewport"
          style={{
            position: "fixed",
            inset: 0,
            display: "flex",
            justifyContent: "center",
            alignItems: "flex-start",
          }}
        >
          <BaseDialog.Popup
            aria-label={labels.palette}
            className={className ?? classNames.popup}
            data-slot="popup"
            finalFocus={() => opener.current}
            ref={setPopup}
            style={{ display: "flex", flexDirection: "column", position: "relative" }}
            onKeyDown={(event) => handleKeyDown(event, { escape: false })}
          >
            <PortalContext value={popup}>{children}</PortalContext>
          </BaseDialog.Popup>
        </BaseDialog.Viewport>
      </BaseDialog.Portal>
    </BaseDialog.Root>
  );
}
