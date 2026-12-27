"use client";

import { useCommandSelector } from "@cmdkey/react";
import type { CommandItem } from "@cmdkey/react/store";
import { useEffect, useId, useRef } from "react";

import { usePalette } from "./context.js";
import { revealItem } from "./reveal.js";
import { formatShortcut } from "./shortcut.js";

function ActionRow({ item, active }: { readonly item: CommandItem; readonly active: boolean }) {
  const { store, classNames, renderActionItem } = usePalette();
  return (
    // biome-ignore lint/a11y/useFocusableInteractive: the search field keeps focus and points at the active option.
    // biome-ignore lint/a11y/useKeyWithClickEvents: keys are handled by the dialog through the store.
    <div
      aria-disabled={item.disabled ? true : undefined}
      aria-selected={active}
      className={classNames.actionItem}
      data-active={active ? "" : undefined}
      data-disabled={item.disabled ? "" : undefined}
      data-item-id={item.id}
      data-slot="action-item"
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
      {renderActionItem?.(item, { active }) ?? (
        <>
          <span>{item.title}</span>
          {item.shortcut ? (
            <kbd className={classNames.kbd}>{formatShortcut(item.shortcut)}</kbd>
          ) : null}
        </>
      )}
    </div>
  );
}

/** The second stack. It floats over the list and never replaces it. */
export function ActionPanel() {
  const { store, classNames, labels } = usePalette();
  const open = useCommandSelector(store, (state) => state.actionsOpen());
  const actions = useCommandSelector(store, (state) => state.actions());
  const query = useCommandSelector(store, (state) => state.query());
  const activeId = useCommandSelector(store, (state) => state.activeId());
  const listRef = useRef<HTMLDivElement>(null);
  const listId = useId();

  useEffect(() => {
    if (!open || activeId == null) return;
    const node = listRef.current?.querySelector(`[data-item-id="${CSS.escape(activeId)}"]`);
    if (node instanceof HTMLElement) revealItem(node, listRef.current);
  }, [activeId, open]);

  if (!open) return null;

  return (
    <section
      aria-label={labels.actionsPanel}
      className={classNames.actionPanel}
      data-slot="action-panel"
    >
      <input
        aria-activedescendant={activeId != null ? `cmdkey-action-${activeId}` : undefined}
        aria-autocomplete="list"
        aria-controls={listId}
        aria-expanded={actions.length > 0}
        aria-label={labels.actionsSearch}
        autoComplete="off"
        className={classNames.actionSearch}
        data-cmdkey-search="true"
        data-slot="action-search"
        // biome-ignore lint/a11y/noAutofocus: opening the panel is a request to type in it.
        autoFocus
        placeholder={labels.actionsSearch}
        role="combobox"
        spellCheck={false}
        value={query}
        onChange={(event) => store.setQuery(event.target.value)}
      />
      <div
        aria-label={labels.actionsPanel}
        className={classNames.actionList}
        data-slot="action-list"
        id={listId}
        ref={listRef}
        role="listbox"
        style={{ overflowY: "auto", overscrollBehavior: "contain" }}
      >
        {actions.map((item) => (
          <ActionRow active={item.id === activeId} item={item} key={item.id} />
        ))}
      </div>
      {actions.length === 0 ? (
        <div className={classNames.actionEmpty} data-slot="action-empty">
          {labels.actionsEmpty}
        </div>
      ) : null}
    </section>
  );
}
