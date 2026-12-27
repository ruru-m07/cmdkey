"use client";

import type { CommandItem, CommandStore } from "@cmdkey/react/store";
import {
  type CommandPaletteClassNames,
  formatShortcut,
  CommandPalette as Palette,
} from "@cmdkey/ui";
import type { ReactNode } from "react";

import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/**
 * The app's look. `@cmdkey/ui` ships structure and behavior only, so every region
 * is styled here and nowhere else.
 */
const button = cn(buttonVariants({ variant: "ghost", size: "sm" }), "text-muted-foreground");
const input =
  "h-9 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground outline-none ring-ring/24 focus-visible:border-ring focus-visible:ring-[3px] data-invalid:border-destructive/40 disabled:opacity-60 dark:bg-input/32";

const classNames: CommandPaletteClassNames = {
  backdrop: "z-50 bg-foreground/5",
  viewport: "z-50 p-0 pt-3 sm:pt-[10dvh]",
  popup: cn(
    "max-h-[calc(100dvh-1.5rem)] w-[calc(100vw-0.75rem)] max-w-170 overflow-hidden rounded-xl border border-border bg-canvas text-left text-foreground shadow-sm outline-none sm:max-h-[80dvh] sm:w-[calc(100vw-1.75rem)]",
    "[--panel-x-min-gutter:--spacing(1.5)] [--panel-x-inner-gutter:--spacing(3)]",
  ),
  header: "flex items-center px-(--panel-x-min-gutter) data-[page=form]:pt-3",
  back: "ml-2 inline-flex size-8 shrink-0 items-center justify-center rounded-md text-sm hover:bg-accent",
  search:
    "min-w-0 flex-1 border-0 bg-transparent px-(--panel-x-inner-gutter) pt-4 pb-3 text-sm text-foreground outline-none placeholder:text-muted-foreground/70",
  scrollArea:
    "max-h-[min(45dvh,24rem)] **:data-[slot='scrollbar']:data-[orientation=vertical]:w-0.5 **:data-[slot='scrollbar']:hover:data-[orientation=vertical]:w-1.5 **:data-[slot='scrollbar']:hover:data-[orientation=vertical]:transition-all",
  list: "max-h-[min(45dvh,24rem)] overscroll-contain px-(--panel-x-min-gutter) pb-1.5",
  scrollbar:
    "m-1 flex opacity-0 transition-opacity delay-300 data-hovering:opacity-100 data-scrolling:opacity-100 data-hovering:delay-0 data-scrolling:delay-0 data-hovering:duration-100 data-scrolling:duration-100 data-[orientation=vertical]:w-1.5",
  scrollThumb: "relative flex-1 translate-x-0.5 rounded-full bg-foreground/20",
  groupLabel: "flex h-8 items-center px-(--panel-x-inner-gutter) text-xs text-muted-foreground",
  item: cn(
    "group flex min-h-10 touch-manipulation select-none items-center gap-2.5 rounded-md px-2.5 py-1.5 text-foreground",
    "data-active:bg-input/70 not-data-active:not-data-disabled:hover:bg-input/45 data-disabled:cursor-not-allowed data-disabled:opacity-50",
    "forced-colors:data-active:outline forced-colors:data-active:outline-1 [@media(pointer:coarse)]:min-h-11",
  ),
  empty: "px-5 py-10 text-center text-sm text-muted-foreground",
  emptyTitle: "block font-medium text-foreground",
  emptyHint: "mt-1 block",
  loading: "px-5 py-8 text-center text-sm text-muted-foreground",
  error:
    "mx-3 mb-3 rounded-md border border-border-strong border-l-2 border-l-foreground bg-panel-raised p-3 text-xs text-foreground",
  loadMore:
    "mx-3 my-2 min-h-9 self-end rounded-md border border-border-strong bg-panel px-3 text-xs font-medium hover:bg-panel-raised",
  notice:
    "mx-(--panel-x-min-gutter) mb-2 rounded-md border border-destructive/30 bg-destructive/8 px-3 py-2 text-sm text-destructive-foreground",
  footer: "flex items-center justify-end gap-1 border-t px-(--panel-x-min-gutter) py-2",
  footerAction: button,
  footerTitle: "max-w-40 truncate text-sm",
  footerSeparator: "h-4 w-px bg-border",
  kbd: "pointer-events-none inline-flex h-5 min-w-5 select-none items-center justify-center rounded-[.25rem] bg-muted px-1 font-sans text-xs font-medium text-muted-foreground",
  actionPanel: cn(
    "absolute inset-x-2 bottom-14 z-20 pt-1 sm:right-3 sm:left-auto sm:w-88",
    "rounded-xl border bg-[color-mix(in_oklab,var(--color-foreground)_5%,var(--color-canvas))]",
  ),
  actionSearch:
    "w-full border-0 bg-transparent px-3 pt-4 pb-3 text-sm text-foreground outline-none placeholder:text-muted-foreground/70",
  actionList: "max-h-64 rounded-xl border bg-popover p-1",
  actionItem: cn(
    "flex w-full cursor-default items-center justify-between gap-3 rounded-md px-2.5 py-1.5 text-left text-sm [&_svg]:size-4 [&_svg]:shrink-0",
    "data-active:bg-accent not-data-active:not-data-disabled:hover:bg-accent/50 data-disabled:cursor-not-allowed data-disabled:opacity-50",
  ),
  actionEmpty: "px-4 py-8 text-center text-xs text-muted-foreground",
  form: "max-h-[min(65dvh,38rem)] space-y-4 px-4 pb-4 sm:px-5",
  formHeader: "space-y-1.5 pt-1",
  formTitle: "text-pretty text-xl font-semibold tracking-tight text-foreground",
  formDescription: "text-pretty text-xs leading-5 text-muted-foreground",
  field: "space-y-1.5",
  fieldLabel: "inline-flex items-center gap-2 text-sm font-medium text-foreground",
  fieldControl: cn(input, "min-h-18 py-2 [&:not(textarea)]:min-h-9 [&:not(textarea)]:py-0"),
  fieldError: "text-xs leading-5 font-medium text-foreground",
  checkbox:
    "flex size-4 shrink-0 items-center justify-center rounded-[.25rem] border border-input bg-background data-checked:border-foreground data-checked:bg-foreground data-checked:text-canvas",
  checkboxIndicator: "text-[0.625rem] leading-none before:content-['✓']",
  selectTrigger: cn(input, "flex items-center justify-between text-left"),
  selectIcon: "text-xs text-muted-foreground",
  selectPopup:
    "z-50 min-w-(--anchor-width) rounded-lg border bg-popover p-1 text-sm text-foreground shadow-md outline-none",
  selectItem:
    "flex min-h-8 cursor-default items-center rounded-md px-2.5 text-sm outline-none data-highlighted:bg-accent",
  detail: "space-y-2 p-5 sm:p-6",
  detailTitle: "text-pretty text-xl font-semibold tracking-tight text-foreground",
  detailDescription: "max-w-prose text-pretty text-sm leading-6 text-muted-foreground",
  confirmBackdrop: "z-60 bg-foreground/10",
  confirmViewport: "z-60 p-4",
  confirmPopup:
    "w-full max-w-sm space-y-2 rounded-2xl border bg-popover p-6 text-popover-foreground shadow-lg",
  confirmTitle: "text-lg font-semibold tracking-tight",
  confirmDescription: "text-sm text-muted-foreground",
  confirmActions: "flex flex-col-reverse gap-2 pt-3 sm:flex-row sm:justify-end",
  confirmCancel: buttonVariants({ variant: "outline" }),
  confirmAccept: buttonVariants({ variant: "default" }),
};

export interface CommandPaletteProps {
  readonly store: CommandStore;
  readonly renderIcon?: (item: CommandItem) => ReactNode;
  readonly renderActionIcon?: (item: CommandItem) => ReactNode;
  readonly renderAnnotation?: (query: string) => ReactNode;
}

export function CommandPalette({
  store,
  renderIcon,
  renderActionIcon,
  renderAnnotation,
}: CommandPaletteProps) {
  return (
    <Palette
      store={store}
      classNames={classNames}
      renderAnnotation={renderAnnotation}
      renderPage={(page, commands) =>
        page.kind === "detail" ? (
          <button
            className={cn(buttonVariants({ size: "sm" }), "mt-4")}
            type="button"
            onClick={() => commands.pop()}
          >
            Mark Reviewed
          </button>
        ) : null
      }
      renderItem={(item) => (
        <>
          <span
            aria-hidden="true"
            className="grid shrink-0 text-sm text-muted-foreground group-data-active:text-foreground"
          >
            {renderIcon?.(item) ?? "⌘"}
          </span>
          <span className="min-w-0 flex-1 truncate text-sm">{item.title}</span>
        </>
      )}
      renderActionItem={(item) => (
        <>
          <span className="flex min-w-0 items-center gap-2">
            {renderActionIcon?.(item)}
            <span className="truncate">{item.title}</span>
          </span>
          {item.shortcut ? (
            <kbd className={classNames.kbd}>{formatShortcut(item.shortcut)}</kbd>
          ) : null}
        </>
      )}
    />
  );
}
