"use client";

import {
  revealItem,
  useCommandItem,
  useCommandKeys,
  useCommandList,
  useCommandSearch,
  useCommandStore,
} from "@cmdkey/react";
import type { CommandItem, CommandSection, CommandStore } from "@cmdkey/react/store";
import { type KeyboardEvent, memo, useEffect, useId, useRef, useState } from "react";

import { EMOJI, EMOJI_BY_ID, type Emoji, toCommands } from "./data";
import { COLUMNS, isArrow, step, toRows } from "./grid-nav";

interface Picked {
  readonly emoji: Emoji;
  readonly count: number;
}

/**
 * An emoji picker over a CmdKey store, built from the headless hooks only. The
 * hooks own the query, the ranking, the active cell, ids and ARIA. Everything
 * you see here (the grid, the preview, the composer) is this file's markup.
 */
export function EmojiPicker() {
  const id = useId();
  const [picked, setPicked] = useState<Picked | null>(null);
  const [message, setMessage] = useState("");

  // Only the store's first options are used, so this runs once. The setters are
  // stable, which is why a command's `run` can close over them.
  const [commands] = useState(() =>
    toCommands((emoji) => {
      setPicked((current) => ({ emoji, count: (current?.count ?? 0) + 1 }));
      setMessage((current) => current + emoji.glyph);
    }),
  );
  const store = useCommandStore({ id: "emoji-grid", title: "Emoji", commands });

  const searchRef = useRef<HTMLInputElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const goal = useRef<{ id: string; column: number } | null>(null);

  const search = useCommandSearch(store, { id });
  const searchProps = search.getInputProps();
  const list = useCommandList(store, { id, scrollRef });
  const keys = useCommandKeys(store, { hotkey: false });

  useEffect(() => {
    searchRef.current?.focus();
  }, []);

  // The hook reveals a group's label only for the group's first item. In a grid the
  // label sits above the whole first row, so reveal it for every cell of that row.
  const activeId = list.activeId;
  useEffect(() => {
    const container = scrollRef.current;
    if (container == null || activeId == null) return;
    const cell = container.querySelector<HTMLElement>(`[data-item-id="${CSS.escape(activeId)}"]`);
    const group = cell?.parentElement;
    const label = group?.querySelector<HTMLElement>('[data-slot="group-label"]');
    const first = group?.querySelector<HTMLElement>('[role="option"]');
    if (cell != null && label != null && first != null && cell.offsetTop === first.offsetTop) {
      revealItem(label, container);
    }
  }, [activeId]);

  const highlighted = list.activeId == null ? undefined : EMOJI_BY_ID.get(list.activeId);

  /**
   * The hook's handler moves linearly. A grid wants all four arrows, so they are
   * handled here first and everything else (Enter, Escape, typing anywhere) is
   * delegated to the hook.
   */
  function onKeyDown(event: KeyboardEvent<HTMLElement>) {
    const plain = !(event.altKey || event.ctrlKey || event.metaKey || event.shiftKey);
    if (isArrow(event.key) && plain && !event.nativeEvent.isComposing) {
      event.preventDefault();
      event.stopPropagation();
      const from = store.activeId();
      const next = step(toRows(store.sections(), COLUMNS), from, event.key, goal.current);
      if (next != null) {
        goal.current = { id: next.id, column: next.column };
        store.setActive(next.id);
      }
      if (document.activeElement !== searchRef.current) searchRef.current?.focus();
      return;
    }
    keys.handleKeyDown(event);
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-border bg-card text-card-foreground shadow-sm">
      {/* biome-ignore lint/a11y/noStaticElementInteractions: one delegated keydown for the whole picker; the combobox inside is the real control. */}
      <div
        // Focusable so that a click on the preview still counts as "inside the picker".
        tabIndex={-1}
        onKeyDown={onKeyDown}
        className="outline-none"
        data-testid="surface"
      >
        <div className="flex items-center gap-3 border-b border-border px-4 py-3">
          <SearchIcon />
          <input
            ref={searchRef}
            {...searchProps}
            onChange={(event) => {
              searchProps.onChange?.(event);
              // The store keeps the active cell when it still matches. A new query
              // should start on its best match, so Enter picks what the grid shows first.
              const best = store.sections()[0]?.items[0];
              if (best != null) store.setActive(best.id);
              goal.current = null;
            }}
            aria-label="Search emoji"
            placeholder="Search emoji, try smile, food or cat"
            className="min-w-0 flex-1 bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground/70"
          />
          <span className="text-xs text-muted-foreground tabular-nums" aria-hidden="true">
            {search.count} of {EMOJI.length}
          </span>
        </div>

        <div className="grid md:grid-cols-[minmax(0,1fr)_16rem]">
          <div className="relative border-border border-b md:border-r md:border-b-0">
            {/* biome-ignore lint/a11y/noStaticElementInteractions lint/a11y/useAriaPropsSupportedByRole: the hook sets role="listbox"; the handler only keeps focus in the search field. */}
            <div
              ref={scrollRef}
              {...list.getListProps()}
              aria-label="Emoji"
              // Clicking a cell must not pull focus out of the search field.
              onMouseDown={(event) => event.preventDefault()}
              hidden={list.count === 0}
              className="flex h-80 flex-col gap-3 overflow-y-auto overscroll-contain p-3"
            >
              {list.sections.map((section) => (
                <Category key={section.label} section={section} store={store} id={id} />
              ))}
            </div>
            {list.count === 0 ? (
              <div
                role="status"
                className="flex h-80 flex-col items-center justify-center gap-1 px-6 text-center"
              >
                <p className="font-medium text-foreground text-sm">No emoji for “{search.query}”</p>
                <p className="text-muted-foreground text-xs">Press Escape to clear the search.</p>
              </div>
            ) : null}
          </div>

          <aside className="flex flex-col items-center gap-3 p-5 text-center">
            <p className="font-medium text-muted-foreground text-xs uppercase tracking-wider">
              Picked
            </p>
            <div
              // A new key replays the pop animation for every pick.
              key={picked?.count ?? 0}
              data-testid="preview"
              className="fade-in zoom-in-75 flex size-32 animate-in items-center justify-center rounded-3xl bg-accent text-7xl duration-200"
            >
              {picked == null ? (
                <span className="text-4xl text-muted-foreground/40">?</span>
              ) : (
                <span aria-hidden="true">{picked.emoji.glyph}</span>
              )}
            </div>
            <div>
              <p className="font-medium text-sm" data-testid="preview-name">
                {picked?.emoji.name ?? "Nothing picked yet"}
              </p>
              <p className="mt-0.5 text-muted-foreground text-xs">
                {picked == null ? "Press Enter or click a cell" : `Pick number ${picked.count}`}
              </p>
            </div>

            <div className="mt-auto w-full border-border border-t pt-3 text-left">
              <p className="font-medium text-muted-foreground text-xs uppercase tracking-wider">
                Highlighted
              </p>
              {highlighted == null ? (
                <p className="mt-1 text-muted-foreground text-xs">None</p>
              ) : (
                <div className="mt-1 flex items-center gap-2" data-testid="highlighted">
                  <span className="text-2xl leading-none" aria-hidden="true">
                    {highlighted.glyph}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate font-medium text-xs">{highlighted.name}</p>
                    <p className="truncate text-muted-foreground text-xs">
                      {highlighted.keywords.join(", ")}
                    </p>
                  </div>
                </div>
              )}
            </div>
          </aside>
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-border border-t bg-muted/40 px-4 py-2 text-muted-foreground text-xs">
          <Hint keys={["←", "↑", "↓", "→"]} label="move" />
          <Hint keys={["Enter"]} label="pick" />
          <Hint keys={["Esc"]} label="clear search" />
          <span>Type anywhere to search</span>
        </div>
      </div>

      <div className="flex items-end gap-3 border-border border-t p-3">
        <label className="flex-1">
          <span className="mb-1 block font-medium text-muted-foreground text-xs">Message</span>
          <textarea
            value={message}
            onChange={(event) => setMessage(event.target.value)}
            rows={2}
            placeholder="Picked emoji are appended here"
            className="block w-full resize-none rounded-lg border border-input bg-background px-3 py-2 text-base text-foreground outline-none ring-ring/24 placeholder:text-muted-foreground/70 focus-visible:border-ring focus-visible:ring-[3px]"
          />
        </label>
        <button
          type="button"
          onClick={() => setMessage("")}
          disabled={message.length === 0}
          className="h-9 rounded-lg border border-input px-3 text-sm hover:bg-accent disabled:opacity-50"
        >
          Clear
        </button>
      </div>

      <p role="status" aria-live="polite" className="sr-only">
        {picked == null ? "" : `Picked ${picked.emoji.name}. `}
        {`${search.count} results`}
      </p>
    </div>
  );
}

function Category({
  section,
  store,
  id,
}: {
  section: CommandSection;
  store: CommandStore;
  id: string;
}) {
  return (
    // biome-ignore lint/a11y/useSemanticElements: a group inside a listbox cannot be a fieldset.
    <div role="group" aria-label={section.label} className="grid grid-cols-8 gap-1">
      {/* The first cell's previous sibling is the label, which lets the hook reveal it. */}
      <div
        role="presentation"
        data-slot="group-label"
        className="col-span-full flex items-baseline justify-between pt-1 pb-0.5 font-medium text-muted-foreground text-xs uppercase tracking-wider"
      >
        <span>{section.label}</span>
        <span className="font-normal tabular-nums">{section.items.length}</span>
      </div>
      {section.items.map((item) => (
        <Cell key={item.id} item={item} store={store} id={id} />
      ))}
    </div>
  );
}

/** One cell. It re-renders only when it becomes or stops being the active one. */
const Cell = memo(function Cell({
  item,
  store,
  id,
}: {
  item: CommandItem;
  store: CommandStore;
  id: string;
}) {
  const { getItemProps } = useCommandItem(store, item, { id });
  return (
    // biome-ignore lint/a11y/useAriaPropsSupportedByRole: the hook sets role="option".
    <div
      {...getItemProps()}
      aria-label={item.title}
      title={item.title}
      className="flex aspect-square cursor-pointer select-none items-center justify-center rounded-lg text-2xl leading-none transition-colors hover:bg-accent/60 data-active:bg-accent data-active:ring-2 data-active:ring-foreground/60"
    >
      {EMOJI_BY_ID.get(item.id)?.glyph}
    </div>
  );
});

function Hint({ keys, label }: { keys: readonly string[]; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className="inline-flex gap-0.5">
        {keys.map((key) => (
          <kbd
            key={key}
            className="inline-flex h-5 min-w-5 items-center justify-center rounded bg-muted px-1 font-sans font-medium text-[0.6875rem] text-muted-foreground"
          >
            {key}
          </kbd>
        ))}
      </span>
      {label}
    </span>
  );
}

function SearchIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="size-4 shrink-0 text-muted-foreground"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.5-3.5" />
    </svg>
  );
}
