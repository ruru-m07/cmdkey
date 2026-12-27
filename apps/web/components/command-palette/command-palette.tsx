"use client";

import { useCommandSelector } from "@cmdkey/react";
import type { CommandItem, CommandStore, FooterAction } from "@cmdkey/react/store";
import { CircleAlertIcon } from "lucide-react";
import { Fragment, type ReactNode, useEffect, useLayoutEffect, useRef } from "react";

import { Alert, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogBackdrop,
  DialogPortal,
  DialogPrimitive,
  DialogViewport,
} from "@/components/ui/dialog";
import { Kbd } from "@/components/ui/kbd";
import { cn } from "@/lib/utils";
import { ActionPanel, formatShortcut } from "./action-panel";
import { Confirmation } from "./confirmation";
import { DetailView } from "./detail-view";
import { FormView } from "./form-view";
import { ListView } from "./list-view";

export interface CommandPaletteProps {
  readonly store: CommandStore;
  readonly renderListAnnotation?: (query: string) => ReactNode;
  readonly renderItemIcon?: (item: CommandItem) => ReactNode;
  readonly renderActionIcon?: (item: CommandItem) => ReactNode;
}

function isSearchInput(target: EventTarget | null): boolean {
  return target instanceof HTMLInputElement && target.dataset.cmdkeySearch === "true";
}

function FooterButton({
  action,
  disabled,
  onClick,
}: {
  readonly action: FooterAction;
  readonly disabled?: boolean;
  readonly onClick: () => void;
}) {
  return (
    <Button variant="ghost" size="sm" disabled={disabled} type="button" onClick={onClick}>
      <span className="max-w-40 truncate text-sm text-muted-foreground">{action.title}</span>
      <Kbd>
        {formatShortcut(
          action.shortcut ??
            (action.role === "primary" || action.role === "submit" ? "enter" : undefined),
        )}
      </Kbd>
    </Button>
  );
}

function DefaultFooter({ store }: { readonly store: CommandStore }) {
  const footer = useCommandSelector(store, (state) => state.footer());
  const draft = useCommandSelector(store, (state) => state.draft());
  const page = useCommandSelector(store, (state) => state.mainPage());
  if (page.kind === "detail") return null;
  if (footer.actions.length === 0 && !footer.more) return null;

  return (
    <footer className="flex items-center justify-end gap-1 border-t px-(--panel-x-min-gutter) py-2 text-muted-foreground">
      {footer.actions.map((action, index) => (
        <Fragment key={`${action.role}:${action.id}`}>
          {index > 0 ? <span className="h-4 w-px bg-border" /> : null}
          <FooterButton
            action={
              action.role === "submit" && draft.submitting
                ? { ...action, title: "Submitting…" }
                : action
            }
            disabled={action.role === "submit" && draft.submitting}
            onClick={() => {
              if (action.role === "submit") void store.submit();
              else void store.run(action.id);
            }}
          />
        </Fragment>
      ))}
      {footer.more ? (
        <>
          {footer.actions.length > 0 ? <span className="h-4 w-px bg-border" /> : null}
          <Button variant="ghost" size="sm" type="button" onClick={() => store.openActions()}>
            <span className="text-sm text-muted-foreground">Actions</span>
            <Kbd>{formatShortcut("mod+k")}</Kbd>
          </Button>
        </>
      ) : null}
    </footer>
  );
}

function ActiveView({ store, renderListAnnotation, renderItemIcon }: CommandPaletteProps) {
  const page = useCommandSelector(store, (state) => state.mainPage());
  if (page.kind === "form") return <FormView store={store} />;
  if (page.kind === "detail") return <DetailView store={store} />;
  if (page.kind === "custom") {
    return (
      <div className="p-6 text-sm text-muted-foreground" role="status">
        {page.title}
      </div>
    );
  }
  return (
    <ListView
      store={store}
      renderAnnotation={renderListAnnotation}
      renderItemIcon={renderItemIcon}
    />
  );
}

export function CommandPalette({
  store,
  renderListAnnotation,
  renderItemIcon,
  renderActionIcon,
}: CommandPaletteProps) {
  const open = useCommandSelector(store, (state) => state.openState()) === "open";
  const notice = useCommandSelector(store, (state) => state.notice());
  const opener = useRef<HTMLElement | null>(null);

  // The store opens the dialog without a Base UI trigger, so remember who had focus
  // and hand it back when the palette closes.
  useLayoutEffect(() => {
    if (!open) return;
    const active = document.activeElement;
    opener.current = active instanceof HTMLElement && active !== document.body ? active : null;
  }, [open]);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key.toLowerCase() !== "k" || event.altKey || event.shiftKey) return;
      if (!event.metaKey && !event.ctrlKey) return;
      event.preventDefault();
      if (store.openState() !== "open") {
        store.open();
        return;
      }
      // Inside the palette the same shortcut toggles the contextual actions.
      if (store.actionsOpen()) store.closeActions();
      else if (store.footer().more) store.openActions();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [store]);

  return (
    <Dialog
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
      <DialogPortal>
        <DialogBackdrop className="bg-foreground/5 backdrop-blur-none transition-none" />
        {/* The top edge is fixed, so the search field stays put while the list grows and shrinks. */}
        <DialogViewport className="flex items-start justify-center p-0 pt-3 sm:pt-[10dvh]">
          <DialogPrimitive.Popup
            aria-label="Command palette"
            finalFocus={() => opener.current}
            className={cn(
              "relative flex max-h-[calc(100dvh-1.5rem)] w-[calc(100vw-0.75rem)] max-w-170 flex-col overflow-hidden rounded-xl border border-border bg-canvas p-0 text-left text-foreground shadow-sm outline-none transition-none sm:max-h-[80dvh] sm:w-[calc(100vw-1.75rem)]",
              "[--panel-x-min-gutter:--spacing(1.5)]",
              "[--panel-x-inner-gutter:--spacing(3)]",
            )}
            onKeyDown={(event) => {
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
            <ActiveView
              store={store}
              renderListAnnotation={renderListAnnotation}
              renderItemIcon={renderItemIcon}
            />
            {notice ? (
              <div className="px-(--panel-x-min-gutter) pb-2">
                <Alert variant="error">
                  <CircleAlertIcon aria-label="Error" role="img" />
                  <AlertTitle>{notice.message}</AlertTitle>
                </Alert>
              </div>
            ) : null}
            <DefaultFooter store={store} />
            <ActionPanel store={store} renderActionIcon={renderActionIcon} />
            <Confirmation store={store} />
          </DialogPrimitive.Popup>
        </DialogViewport>
      </DialogPortal>
    </Dialog>
  );
}
