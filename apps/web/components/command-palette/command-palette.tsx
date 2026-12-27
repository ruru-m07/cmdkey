"use client";

import { useCommandSelector } from "@cmdkey/react";
import type { CommandItem, CommandStore, FooterAction } from "@cmdkey/react/store";
import { CircleAlertIcon } from "lucide-react";
import { Fragment, type ReactNode, useEffect } from "react";

import { Alert, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Dialog, DialogPopup } from "@/components/ui/dialog";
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
  readonly renderItemAccessory?: (item: CommandItem) => ReactNode;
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
          </Button>
        </>
      ) : null}
    </footer>
  );
}

function ActiveView({
  store,
  renderListAnnotation,
  renderItemIcon,
  renderItemAccessory,
}: CommandPaletteProps) {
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
      renderItemAccessory={renderItemAccessory}
    />
  );
}

export function CommandPalette({
  store,
  renderListAnnotation,
  renderItemIcon,
  renderItemAccessory,
  renderActionIcon,
}: CommandPaletteProps) {
  const open = useCommandSelector(store, (state) => state.openState()) === "open";
  const notice = useCommandSelector(store, (state) => state.notice());

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key.toLowerCase() !== "k" || event.altKey || event.shiftKey) return;
      if (!event.metaKey && !event.ctrlKey) return;
      event.preventDefault();
      if (store.openState() === "open") store.close();
      else store.open();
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
      <DialogPopup
        aria-label="Command palette"
        className={cn(
          "w-[calc(100vw-0.75rem)] max-w-170 overflow-hidden rounded-xl border-border bg-canvas p-0 text-left text-foreground sm:w-[calc(100vw-1.75rem)]",
          "[--panel-x-min-gutter:--spacing(1.5)]",
          "[--panel-x-inner-gutter:--spacing(3)]",
        )}
        showCloseButton={false}
        onKeyDown={(event) => {
          if (event.key === "Escape") return;
          if (event.key === "Enter" && event.target instanceof HTMLTextAreaElement) return;
          if (event.key === "Enter" && event.target instanceof HTMLButtonElement) return;
          if (
            (event.key === "ArrowDown" || event.key === "ArrowUp" || event.key === "Backspace") &&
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
          renderItemAccessory={renderItemAccessory}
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
      </DialogPopup>
    </Dialog>
  );
}
