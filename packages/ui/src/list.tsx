"use client";

import { ScrollArea } from "@base-ui/react/scroll-area";
import { useCommandSelector } from "@cmdkey/react";
import type { CommandItem } from "@cmdkey/react/store";
import { useEffect, useId, useRef } from "react";

import { usePalette } from "./context.js";
import { revealItem } from "./reveal.js";

function Row({ item, active }: { readonly item: CommandItem; readonly active: boolean }) {
  const { store, classNames, renderItem } = usePalette();
  return (
    // biome-ignore lint/a11y/useFocusableInteractive: the search field keeps focus and points at the active option.
    // biome-ignore lint/a11y/useKeyWithClickEvents: keys are handled by the dialog through the store.
    <div
      aria-disabled={item.disabled ? true : undefined}
      aria-selected={active}
      className={classNames.item}
      data-active={active ? "" : undefined}
      data-disabled={item.disabled ? "" : undefined}
      data-item-id={item.id}
      data-slot="item"
      id={`cmdkey-item-${item.id}`}
      role="option"
      onClick={() => {
        if (item.disabled) return;
        store.setActive(item.id);
        void store.run(item.id);
      }}
    >
      {renderItem?.(item, { active }) ?? (
        <>
          <span className={classNames.itemTitle}>{item.title}</span>
          {item.subtitle ? <span className={classNames.itemSubtitle}>{item.subtitle}</span> : null}
        </>
      )}
    </div>
  );
}

export function ListPage() {
  const { store, classNames, labels, renderAnnotation } = usePalette();
  const page = useCommandSelector(store, (state) => state.mainPage());
  const sections = useCommandSelector(store, (state) => state.sections());
  const listState = useCommandSelector(store, (state) => state.listState());
  const activeId = useCommandSelector(store, (state) => state.activeId());
  const actionsOpen = useCommandSelector(store, (state) => state.actionsOpen());
  const hasMore = useCommandSelector(store, (state) => state.hasMore());
  const scrollRef = useRef<HTMLDivElement>(null);
  const listId = useId();
  const itemCount = sections.reduce((count, section) => count + section.items.length, 0);

  useEffect(() => {
    if (activeId == null || actionsOpen) return;
    const node = scrollRef.current?.querySelector(`[data-item-id="${CSS.escape(activeId)}"]`);
    if (node instanceof HTMLElement) revealItem(node, scrollRef.current);
  }, [activeId, actionsOpen]);

  const status =
    listState === "loading"
      ? labels.statusLoading
      : itemCount === 0
        ? labels.statusEmpty
        : labels.statusResults(itemCount);

  return (
    <>
      <div className={classNames.header} data-page="list" data-slot="header">
        {page.canGoBack ? (
          <button
            aria-label={labels.back}
            className={classNames.back}
            data-slot="back"
            type="button"
            onClick={() => store.pop()}
          >
            <span aria-hidden="true">←</span>
          </button>
        ) : null}
        <input
          aria-activedescendant={
            activeId != null && !actionsOpen ? `cmdkey-item-${activeId}` : undefined
          }
          aria-autocomplete="list"
          aria-controls={listId}
          aria-expanded={itemCount > 0}
          aria-label={labels.searchPage(page.title)}
          autoComplete="off"
          className={classNames.search}
          data-cmdkey-search="true"
          data-slot="search"
          // biome-ignore lint/a11y/noAutofocus: the palette search is the dialog's entry point.
          autoFocus
          name="cmdkey-search"
          placeholder={
            page.canGoBack ? labels.searchPagePlaceholder(page.title) : labels.searchPlaceholder
          }
          readOnly={actionsOpen}
          role="combobox"
          spellCheck={false}
          value={page.query}
          onChange={(event) => {
            if (!actionsOpen) store.setQuery(event.target.value);
          }}
        />
      </div>

      <p aria-live="polite" role="status" style={SR_ONLY}>
        {status}
      </p>

      {renderAnnotation?.(page.query)}

      {itemCount > 0 ? (
        <ScrollArea.Root className={classNames.scrollArea} data-slot="scroll-area">
          <ScrollArea.Viewport
            className={classNames.list}
            data-slot="list"
            ref={scrollRef}
            style={{ overscrollBehavior: "contain", maxHeight: "inherit" }}
            tabIndex={-1}
          >
            <ScrollArea.Content style={{ minWidth: 0 }}>
              <div
                aria-label={page.title}
                id={listId}
                role="listbox"
                style={actionsOpen ? { pointerEvents: "none" } : undefined}
              >
                {sections.map((section) => (
                  // biome-ignore lint/a11y/useSemanticElements: a listbox groups its options with role=group, not a fieldset.
                  <div
                    aria-label={section.label.length > 0 ? section.label : page.title}
                    className={classNames.group}
                    data-slot="group"
                    key={section.items[0]?.id ?? section.label}
                    role="group"
                  >
                    <div
                      aria-hidden="true"
                      className={classNames.groupLabel}
                      data-slot="group-label"
                    >
                      {section.label.length > 0 ? section.label : page.title}
                    </div>
                    {section.items.map((item) => (
                      <Row
                        active={!actionsOpen && item.id === activeId}
                        item={item}
                        key={item.id}
                      />
                    ))}
                  </div>
                ))}
              </div>
            </ScrollArea.Content>
          </ScrollArea.Viewport>
          <ScrollArea.Scrollbar
            className={classNames.scrollbar}
            data-slot="scrollbar"
            orientation="vertical"
          >
            <ScrollArea.Thumb className={classNames.scrollThumb} data-slot="scroll-thumb" />
          </ScrollArea.Scrollbar>
        </ScrollArea.Root>
      ) : null}

      {listState === "empty" ? (
        <div className={classNames.empty} data-slot="empty">
          <strong className={classNames.emptyTitle}>{labels.emptyTitle}</strong>
          <span className={classNames.emptyHint}>{labels.emptyHint}</span>
        </div>
      ) : null}

      {listState === "loading" && itemCount === 0 ? (
        <div className={classNames.loading} data-slot="loading">
          {labels.loading}
        </div>
      ) : null}

      {listState === "error" ? (
        <div className={classNames.error} data-slot="error" role="alert">
          {labels.error}
        </div>
      ) : null}

      {hasMore ? (
        <button
          className={classNames.loadMore}
          data-slot="load-more"
          type="button"
          onClick={() => store.loadMore()}
        >
          {labels.loadMore}
        </button>
      ) : null}
    </>
  );
}

export const SR_ONLY = {
  position: "absolute",
  width: 1,
  height: 1,
  margin: -1,
  padding: 0,
  overflow: "hidden",
  clip: "rect(0 0 0 0)",
  whiteSpace: "nowrap",
  border: 0,
} as const;
