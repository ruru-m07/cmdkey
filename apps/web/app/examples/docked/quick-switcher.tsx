"use client";

import { Palette } from "@cmdkey/ui";
import { useState } from "react";

import { createQuickSwitcher } from "./stores";

const kbd =
  "inline-flex h-5 min-w-5 items-center justify-center rounded border bg-muted/60 px-1 font-mono text-[10px]";
const footerButton = "inline-flex items-center gap-2 rounded px-1.5 py-0.5 hover:bg-accent";

/**
 * A second, independent palette on the same page: its own store and its own
 * hotkey. It is here to prove two palettes do not share ids or keys.
 */
export function QuickSwitcher() {
  const [store] = useState(createQuickSwitcher);
  return (
    // Its own hotkey: the default `mod+k` belongs to the sidebar palette.
    <Palette.Root hotkey="mod+j" store={store}>
      <Palette.Surface className="h-80 overflow-hidden rounded-xl border bg-card text-card-foreground shadow-sm">
        <Palette.Page
          list={
            <>
              <Palette.Header className="flex items-center border-b px-2">
                <Palette.Back className="inline-flex size-8 items-center justify-center rounded-md text-muted-foreground hover:bg-accent" />
                {/* Both palettes mount at once. Only the sidebar one should take focus on load. */}
                <Palette.Search
                  autoFocus={false}
                  className="min-w-0 flex-1 bg-transparent px-2 py-3 text-sm outline-none placeholder:text-muted-foreground/70"
                  placeholder="Jump to…"
                />
              </Palette.Header>
              <Palette.Status />
              <Palette.List
                className="min-h-0 flex-1"
                scrollbarClassName="m-0.5 flex w-1.5 opacity-0 transition-opacity data-hovering:opacity-100"
                thumbClassName="flex-1 rounded-full bg-foreground/20"
                viewportClassName="h-full px-1.5 py-1.5"
              >
                <Palette.Groups>
                  <Palette.Group>
                    <Palette.GroupLabel className="px-2 pt-2 pb-1 text-[11px] font-medium text-muted-foreground" />
                    <Palette.Items>
                      <Palette.Item className="flex min-h-9 cursor-default select-none items-center justify-between gap-3 rounded-md px-2 text-sm data-active:bg-accent not-data-active:hover:bg-accent/50">
                        {(item) => (
                          <>
                            <span className="truncate">{item.title}</span>
                            <span className="shrink-0 text-xs text-muted-foreground">
                              {item.subtitle}
                            </span>
                          </>
                        )}
                      </Palette.Item>
                    </Palette.Items>
                  </Palette.Group>
                </Palette.Groups>
              </Palette.List>
              <Palette.Empty className="grid flex-1 place-content-center px-6 text-center text-sm text-muted-foreground" />
            </>
          }
        />
        <Palette.Footer className="flex items-center justify-end gap-3 border-t px-3 py-1.5 text-xs text-muted-foreground">
          <Palette.FooterActions>
            <Palette.FooterAction className={footerButton}>
              {(action) => (
                <>
                  <span className="truncate">{action.title}</span>
                  <Palette.Kbd className={kbd} shortcut="enter" />
                </>
              )}
            </Palette.FooterAction>
          </Palette.FooterActions>
          {/* This palette answers to mod+j, so the hint follows the hotkey on Root. */}
          <Palette.FooterMore className={footerButton}>
            <span>Actions</span>
            <Palette.Kbd className={kbd} shortcut="mod+j" />
          </Palette.FooterMore>
        </Palette.Footer>
        <Palette.Actions className="absolute right-2 bottom-10 z-20 w-56 overflow-hidden rounded-lg border bg-popover shadow-lg">
          <Palette.ActionsSearch className="h-9 w-full border-b bg-transparent px-3 text-sm outline-none" />
          <Palette.ActionsList className="max-h-40 p-1">
            <Palette.ActionItems>
              <Palette.ActionItem className="flex min-h-8 cursor-default items-center justify-between rounded-md px-2 text-sm data-active:bg-accent" />
            </Palette.ActionItems>
          </Palette.ActionsList>
          <Palette.ActionsEmpty className="px-3 py-4 text-center text-xs text-muted-foreground" />
        </Palette.Actions>
      </Palette.Surface>
    </Palette.Root>
  );
}
