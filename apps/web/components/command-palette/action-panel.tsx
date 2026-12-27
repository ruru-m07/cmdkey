"use client";

import { useCommandSelector } from "@cmdkey/react";
import type { CommandItem, CommandStore } from "@cmdkey/react/store";
import { type ReactNode, useEffect, useId, useRef } from "react";

import { Kbd } from "@/components/ui/kbd";
import { cn } from "@/lib/utils";
import { revealItem } from "./reveal";

export function formatShortcut(shortcut: string | undefined): string {
  if (shortcut == null || shortcut.length === 0) return "↵";
  return shortcut
    .split("+")
    .filter((part) => part.length > 0)
    .map((part) => {
      const name = part.toLowerCase();
      if (name === "mod" || name === "meta") return "⌘";
      if (name === "ctrl") return "⌃";
      if (name === "alt" || name === "opt") return "⌥";
      if (name === "shift") return "⇧";
      if (name === "enter") return "↵";
      if (name === "space") return "Space";
      return part.length === 1 ? part.toUpperCase() : part;
    })
    .join(" ");
}

function ActionItem({
  store,
  item,
  active,
  renderIcon,
}: {
  readonly store: CommandStore;
  readonly item: CommandItem;
  readonly active: boolean;
  readonly renderIcon?: (item: CommandItem) => ReactNode;
}) {
  return (
    // biome-ignore lint/a11y/useFocusableInteractive: the search field keeps focus and points at the active option.
    // biome-ignore lint/a11y/useKeyWithClickEvents: keys are handled by the dialog through the store.
    <div
      aria-disabled={item.disabled ? true : undefined}
      aria-selected={active}
      className={cn(
        "flex w-full cursor-default items-center justify-between gap-3 rounded-md px-2.5 py-1.5 text-left text-sm [&_svg]:size-4 [&_svg]:shrink-0",
        active ? "bg-accent" : undefined,
        item.disabled ? "cursor-not-allowed opacity-50" : undefined,
      )}
      data-active={active ? "" : undefined}
      data-item-id={item.id}
      id={`cmdkey-action-${item.id}`}
      role="option"
      onClick={() => {
        if (item.disabled) return;
        store.setActive(item.id);
        void store.run(item.id);
      }}
      onMouseMove={() => {
        if (item.disabled || active) return;
        store.setActive(item.id);
      }}
    >
      <span className="flex min-w-0 items-center gap-2">
        {renderIcon?.(item)}
        <span className="truncate">{item.title}</span>
      </span>
      {item.shortcut ? <Kbd>{formatShortcut(item.shortcut)}</Kbd> : null}
    </div>
  );
}

export function ActionPanel({
  store,
  renderActionIcon,
}: {
  readonly store: CommandStore;
  readonly renderActionIcon?: (item: CommandItem) => ReactNode;
}) {
  const open = useCommandSelector(store, (state) => state.actionsOpen());
  const actions = useCommandSelector(store, (state) => state.actions());
  const query = useCommandSelector(store, (state) => state.query());
  const activeId = useCommandSelector(store, (state) => state.activeId());
  const listRef = useRef<HTMLDivElement>(null);
  const listId = useId();

  useEffect(() => {
    if (!open || activeId == null) return;
    const node = listRef.current?.querySelector(`[data-item-id="${CSS.escape(activeId)}"]`);
    if (node instanceof HTMLElement) revealItem(node);
  }, [activeId, open]);

  if (!open) return null;

  return (
    <section
      className={cn(
        "absolute inset-x-2 bottom-14 z-20 pt-1 sm:right-3 sm:left-auto sm:w-88",
        "rounded-xl border bg-[color-mix(in_oklab,var(--color-foreground)_5%,var(--color-canvas))]",
      )}
      aria-label="Contextual actions"
    >
      <input
        className="w-full border-0 bg-transparent px-3 pt-4 pb-3 text-sm text-foreground placeholder:text-muted-foreground/70 focus-visible:outline-0"
        aria-label="Search actions"
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={actions.length > 0}
        aria-controls={listId}
        aria-activedescendant={activeId != null ? `cmdkey-action-${activeId}` : undefined}
        autoComplete="off"
        // biome-ignore lint/a11y/noAutofocus: the palette search is the dialog's entry point.
        autoFocus
        data-cmdkey-search="true"
        placeholder="Search actions…"
        spellCheck={false}
        value={query}
        onChange={(event) => store.setQuery(event.target.value)}
      />
      <div
        className="max-h-64 overflow-y-auto overscroll-contain rounded-xl border bg-popover p-1"
        id={listId}
        aria-label="Contextual actions"
        ref={listRef}
        role="listbox"
      >
        {actions.map((item) => (
          <ActionItem
            key={item.id}
            store={store}
            item={item}
            active={item.id === activeId}
            renderIcon={renderActionIcon}
          />
        ))}
      </div>
      {actions.length === 0 ? (
        <div className="px-4 py-8 text-center text-xs text-muted-foreground">No actions found</div>
      ) : null}
    </section>
  );
}
