"use client";

import { useCommandSelector } from "@cmdkey/react";
import type { CommandItem, CommandStore } from "@cmdkey/react/store";
import { type ReactNode, useEffect, useId, useRef } from "react";

import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";
import { ResultItem } from "./result-item";
import { quietButton } from "./styles";

export interface ListViewProps {
  readonly store: CommandStore;
  readonly renderAnnotation?: (query: string) => ReactNode;
  readonly renderItemIcon?: (item: CommandItem) => ReactNode;
}

export function ListView({ store, renderAnnotation, renderItemIcon }: ListViewProps) {
  const page = useCommandSelector(store, (state) => state.mainPage());
  const sections = useCommandSelector(store, (state) => state.sections());
  const hasMore = useCommandSelector(store, (state) => state.hasMore());
  const listState = useCommandSelector(store, (state) => state.listState());
  const activeId = useCommandSelector(store, (state) => state.activeId());
  const actionsOpen = useCommandSelector(store, (state) => state.actionsOpen());
  const listRef = useRef<HTMLDivElement>(null);
  const listId = useId();
  const itemCount = sections.reduce((count, section) => count + section.items.length, 0);
  const annotation = renderAnnotation?.(page.query);

  useEffect(() => {
    if (activeId == null || actionsOpen) return;
    const node = listRef.current?.querySelector(`[data-item-id="${CSS.escape(activeId)}"]`);
    if (node instanceof HTMLElement) node.scrollIntoView({ block: "nearest" });
  }, [activeId, actionsOpen]);

  return (
    <>
      <div className="relative flex items-center px-(--panel-x-min-gutter)">
        {page.canGoBack ? (
          <button
            className={`${quietButton} ml-2 shrink-0 border-transparent bg-transparent px-2`}
            type="button"
            onClick={() => store.pop()}
          >
            <span aria-hidden="true">←</span>
            <span className="sr-only">Back</span>
          </button>
        ) : null}
        <input
          className="text-sm min-w-0 flex-1 border-0 bg-transparent px-(--panel-x-inner-gutter) pt-4 pb-3 text-foreground placeholder:text-muted-foreground/70 focus-visible:outline-0"
          aria-label={`Search ${page.title}`}
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={itemCount > 0}
          aria-controls={listId}
          aria-activedescendant={
            activeId != null && !actionsOpen ? `cmdkey-item-${activeId}` : undefined
          }
          data-cmdkey-search="true"
          name="cmdkey-search"
          autoComplete="off"
          // biome-ignore lint/a11y/noAutofocus: the palette search is the dialog's entry point.
          autoFocus
          spellCheck={false}
          readOnly={actionsOpen}
          placeholder={
            page.canGoBack ? `Search ${page.title.toLowerCase()}…` : "Type a command or search…"
          }
          value={page.query}
          onChange={(event) => {
            if (!actionsOpen) store.setQuery(event.target.value);
          }}
        />
      </div>

      <p aria-live="polite" className="sr-only" role="status">
        {listState === "loading"
          ? "Loading results"
          : itemCount === 0
            ? "No matches"
            : `${itemCount} ${itemCount === 1 ? "result" : "results"}`}
      </p>

      {annotation}

      {itemCount > 0 ? (
        <ScrollArea
          className={cn(
            "**:data-[slot='scroll-area-thumb']:translate-x-0.5 **:data-[slot='scroll-area-scrollbar']:data-[orientation=vertical]:w-0.5",
            "**:data-[slot='scroll-area-scrollbar']:hover:data-[orientation=vertical]:transition-all **:data-[slot='scroll-area-scrollbar']:hover:data-[orientation=vertical]:w-1.5",
          )}
          viewportProps={{
            className:
              "max-h-[min(45dvh,24rem)] scroll-py-15 overscroll-contain px-(--panel-x-min-gutter) pb-1.5",
            tabIndex: -1,
          }}
        >
          <div
            aria-label={page.title}
            id={listId}
            className={actionsOpen ? "pointer-events-none" : undefined}
            ref={listRef}
            role="listbox"
          >
            {sections.map((section) => (
              // biome-ignore lint/a11y/useSemanticElements: a listbox groups its options with role=group, not a fieldset.
              <div
                key={section.items[0]?.id ?? section.label}
                role="group"
                aria-label={section.label.length > 0 ? section.label : page.title}
              >
                <div
                  aria-hidden="true"
                  className="flex h-8 items-center justify-between gap-4 px-(--panel-x-inner-gutter) text-xs text-muted-foreground"
                >
                  <span>{section.label.length > 0 ? section.label : page.title}</span>
                </div>
                {section.items.map((item) => (
                  <ResultItem
                    key={item.id}
                    store={store}
                    item={item}
                    active={!actionsOpen && item.id === activeId}
                    first={item.id === sections[0]?.items[0]?.id}
                    renderIcon={renderItemIcon}
                  />
                ))}
              </div>
            ))}
          </div>
        </ScrollArea>
      ) : null}

      {listState === "empty" ? (
        <div className="px-5 py-10 text-center text-sm text-muted-foreground">
          <strong className="block font-medium text-foreground">No Matches</strong>
          <span className="mt-1 block">Try a broader search.</span>
        </div>
      ) : null}

      {listState === "loading" && itemCount === 0 ? (
        <div className="px-5 py-8 text-center text-sm text-muted-foreground">Loading results…</div>
      ) : null}

      {listState === "error" ? (
        <div
          className="mx-3 mb-3 rounded-md border border-border-strong border-l-2 border-l-foreground bg-panel-raised p-3 text-xs text-foreground"
          role="alert"
        >
          Results could not be loaded.
        </div>
      ) : null}

      {hasMore ? (
        <div className="flex items-center justify-end border-t border-border px-3 py-2">
          <button className={quietButton} type="button" onClick={() => store.loadMore()}>
            Load More
          </button>
        </div>
      ) : null}
    </>
  );
}
