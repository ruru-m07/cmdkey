"use client";

import { type CommandPaletteClassNames, formatShortcut, Palette } from "@cmdkey/ui";
import { useState } from "react";

import { createQuickSwitcher } from "./stores";

/**
 * A second, independent palette on the same page: its own store, its own
 * hotkey, and a theme object instead of per-part class names. It is here to
 * prove two palettes do not share ids or keys.
 */
const theme: CommandPaletteClassNames = {
  surface: "h-80 overflow-hidden rounded-xl border bg-card text-card-foreground shadow-sm",
  header: "flex items-center border-b px-2",
  back: "inline-flex size-8 items-center justify-center rounded-md text-muted-foreground hover:bg-accent",
  search:
    "min-w-0 flex-1 bg-transparent px-2 py-3 text-sm outline-none placeholder:text-muted-foreground/70",
  scrollArea: "min-h-0 flex-1",
  list: "h-full px-1.5 py-1.5",
  scrollbar: "m-0.5 flex w-1.5 opacity-0 transition-opacity data-hovering:opacity-100",
  scrollThumb: "flex-1 rounded-full bg-foreground/20",
  groupLabel: "px-2 pt-2 pb-1 text-[11px] font-medium text-muted-foreground",
  item: "flex min-h-9 cursor-default items-center justify-between gap-3 rounded-md px-2 text-sm select-none data-active:bg-accent not-data-active:hover:bg-accent/50",
  itemTitle: "truncate",
  itemSubtitle: "shrink-0 text-xs text-muted-foreground",
  empty: "grid flex-1 place-content-center px-6 text-center text-sm text-muted-foreground",
  footer: "flex items-center justify-end gap-3 border-t px-3 py-1.5 text-xs text-muted-foreground",
  footerAction: "inline-flex items-center gap-2 rounded px-1.5 py-0.5 hover:bg-accent",
  footerTitle: "truncate",
  footerSeparator: "h-3 w-px bg-border",
  kbd: "inline-flex h-5 min-w-5 items-center justify-center rounded border bg-muted/60 px-1 font-mono text-[10px]",
  actionPanel:
    "absolute right-2 bottom-10 z-20 w-56 overflow-hidden rounded-lg border bg-popover shadow-lg",
  actionSearch: "h-9 w-full border-b bg-transparent px-3 text-sm outline-none",
  actionList: "max-h-40 overflow-y-auto p-1",
  actionItem:
    "flex min-h-8 cursor-default items-center justify-between rounded-md px-2 text-sm data-active:bg-accent",
  actionEmpty: "px-3 py-4 text-center text-xs text-muted-foreground",
};

export function QuickSwitcher() {
  const [store] = useState(createQuickSwitcher);
  return (
    // Its own hotkey: the default `mod+k` belongs to the sidebar palette.
    <Palette.Root classNames={theme} hotkey="mod+j" store={store}>
      <Palette.Surface>
        <Palette.Page
          list={
            <>
              <Palette.Header>
                <Palette.Back />
                {/* Both palettes mount at once. Only the sidebar one should take focus on load. */}
                <Palette.Search autoFocus={false} placeholder="Jump to…" />
              </Palette.Header>
              <Palette.Status />
              <Palette.List />
              <Palette.Empty />
            </>
          }
        />
        <Palette.Footer>
          {/* The default footer always says mod+k. This palette answers to mod+j. */}
          {(footer) => (
            <>
              {footer.actions
                .filter((action) => action.role === "primary")
                .map((action) => (
                  <button
                    className="inline-flex items-center gap-2 rounded px-1.5 py-0.5 hover:bg-accent"
                    key={action.id}
                    {...footer.getActionProps(action)}
                  >
                    <span className="truncate">{action.title}</span>
                    <kbd className={theme.kbd}>↵</kbd>
                  </button>
                ))}
              {footer.more ? (
                <button
                  className="inline-flex items-center gap-2 rounded px-1.5 py-0.5 hover:bg-accent"
                  {...footer.getMoreProps()}
                >
                  <span>Actions</span>
                  <kbd className={theme.kbd}>{formatShortcut("mod+j")}</kbd>
                </button>
              ) : null}
            </>
          )}
        </Palette.Footer>
        <Palette.Actions />
      </Palette.Surface>
    </Palette.Root>
  );
}
