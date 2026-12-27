"use client";

import { Dialog } from "@base-ui/react/dialog";
import { useCommandSelector } from "@cmdkey/react";
import type { CommandStore } from "@cmdkey/react/store";
import {
  type KeyboardEvent as ReactKeyboardEvent,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
} from "react";

import { ActionPanel } from "./actions.js";
import type { CommandPaletteClassNames } from "./class-names.js";
import { Confirmation } from "./confirmation.js";
import { PaletteProvider, type PaletteSlots, usePalette } from "./context.js";
import { DetailPage } from "./detail.js";
import { Footer } from "./footer.js";
import { FormPage } from "./form.js";
import { type CommandPaletteLabels, defaultLabels } from "./labels.js";
import { ListPage } from "./list.js";
import { matchesHotkey } from "./shortcut.js";

export interface CommandPaletteProps extends PaletteSlots {
  readonly store: CommandStore;
  readonly classNames?: CommandPaletteClassNames;
  readonly labels?: Partial<CommandPaletteLabels>;
  /**
   * Opens the palette, and inside it toggles the actions panel.
   * Defaults to `mod+k`. Pass `false` to bind your own.
   */
  readonly hotkey?: string | false;
}

function isSearchInput(target: EventTarget | null): boolean {
  return target instanceof HTMLInputElement && target.dataset.cmdkeySearch === "true";
}

function Page() {
  const { store } = usePalette();
  const kind = useCommandSelector(store, (state) => state.mainPage().kind);
  if (kind === "form") return <FormPage />;
  if (kind === "detail" || kind === "custom") return <DetailPage />;
  return <ListPage />;
}

/**
 * An unstyled command palette on Base UI Dialog.
 *
 * The store owns the list, the pages, the keys and the actions. Base UI owns the
 * modal, focus trap, scroll lock, outside press, the select popup and the
 * confirmation. The app owns every pixel through `classNames` and the render slots.
 */
export function CommandPalette({
  store,
  classNames = {},
  labels,
  hotkey = "mod+k",
  renderItem,
  renderActionItem,
  renderAnnotation,
  renderPage,
}: CommandPaletteProps) {
  const open = useCommandSelector(store, (state) => state.openState()) === "open";
  const notice = useCommandSelector(store, (state) => state.notice());
  const opener = useRef<HTMLElement | null>(null);

  const context = useMemo(
    () => ({
      store,
      classNames,
      labels: { ...defaultLabels, ...labels },
      renderItem,
      renderActionItem,
      renderAnnotation,
      renderPage,
    }),
    [store, classNames, labels, renderItem, renderActionItem, renderAnnotation, renderPage],
  );

  // The store opens the dialog without a Base UI trigger, so remember who had focus
  // and hand it back when the palette closes.
  useLayoutEffect(() => {
    if (!open) return;
    const active = document.activeElement;
    opener.current = active instanceof HTMLElement && active !== document.body ? active : null;
  }, [open]);

  useEffect(() => {
    if (hotkey === false) return;
    function onKeyDown(event: KeyboardEvent) {
      if (!matchesHotkey(event, hotkey as string)) return;
      event.preventDefault();
      if (store.openState() !== "open") {
        store.open();
        return;
      }
      if (store.actionsOpen()) store.closeActions();
      else if (store.footer().more) store.openActions();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [store, hotkey]);

  return (
    <PaletteProvider value={context}>
      <Dialog.Root
        open={open}
        onOpenChange={(next, details) => {
          // Escape peels one layer at a time: confirmation, actions, page, query, then the dialog.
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
        <Dialog.Portal>
          <Dialog.Backdrop
            className={classNames.backdrop}
            style={{ position: "fixed", inset: 0 }}
          />
          {/* A pinned top edge keeps the search field still while the list changes height. */}
          <Dialog.Viewport
            className={classNames.viewport}
            style={{
              position: "fixed",
              inset: 0,
              display: "flex",
              justifyContent: "center",
              alignItems: "flex-start",
            }}
          >
            <Dialog.Popup
              aria-label={context.labels.palette}
              className={classNames.popup}
              data-slot="popup"
              finalFocus={() => opener.current}
              style={{ display: "flex", flexDirection: "column", position: "relative" }}
              onKeyDown={(event) => {
                if (focusSearchForTyping(event)) return;
                if (event.key === "Escape") return;
                if (
                  event.key === "Enter" &&
                  event.target instanceof HTMLTextAreaElement &&
                  !(event.metaKey || event.ctrlKey)
                ) {
                  return;
                }
                if (event.key === "Enter" && event.target instanceof HTMLButtonElement) return;
                if (
                  (event.key === "ArrowDown" ||
                    event.key === "ArrowUp" ||
                    event.key === "Backspace") &&
                  !isSearchInput(event.target)
                ) {
                  return;
                }
                const handled = store.handleKey({
                  key: event.key,
                  metaKey: event.metaKey,
                  ctrlKey: event.ctrlKey,
                  altKey: event.altKey,
                  shiftKey: event.shiftKey,
                });
                if (!handled) return;
                event.preventDefault();
                event.stopPropagation();
              }}
            >
              <Page />
              {notice ? (
                <div className={classNames.notice} data-slot="notice" role="alert">
                  {notice.message}
                </div>
              ) : null}
              <Footer />
              <ActionPanel />
              <Confirmation />
            </Dialog.Popup>
          </Dialog.Viewport>
        </Dialog.Portal>
      </Dialog.Root>
    </PaletteProvider>
  );
}

/**
 * Typing while focus rests on a button or the popup itself moves focus to the
 * nearest search field, and the keystroke lands there. Returns true when it did.
 */
function focusSearchForTyping(event: ReactKeyboardEvent<HTMLElement>): boolean {
  const target = event.target;
  if (!(target instanceof HTMLElement) || !event.currentTarget.contains(target)) return false;
  if (event.metaKey || event.ctrlKey || event.altKey || event.nativeEvent.isComposing) return false;
  if (event.key.length !== 1) return false;
  if (event.key === " " && target instanceof HTMLButtonElement) return false;
  if (
    target.closest(
      "input, textarea, select, [contenteditable], [role=alertdialog], [data-slot=select-popup]",
    )
  ) {
    return false;
  }
  const search =
    event.currentTarget.querySelector<HTMLElement>('[data-slot="action-search"]') ??
    event.currentTarget.querySelector<HTMLElement>('[data-slot="search"]');
  if (search == null) return false;
  search.focus();
  return true;
}
