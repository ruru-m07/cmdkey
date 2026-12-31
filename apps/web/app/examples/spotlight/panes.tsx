"use client";

import { formatShortcut, useCommandSelector } from "@cmdkey/react";
import type { CommandItem, CommandStore } from "@cmdkey/react/store";
import { Palette } from "@cmdkey/ui";
import { useEffect, useRef } from "react";

import { DETAILS } from "./commands";

/**
 * Rows and footer buttons are not focus targets: the search field is the combobox, so
 * a click must leave focus where it is or the arrow keys stop working.
 */
const keepFocus = { onMouseDown: (event: { preventDefault(): void }) => event.preventDefault() };

const KBD =
  "inline-flex h-6 min-w-6 select-none items-center justify-center rounded-lg px-1.5 font-sans text-xs font-medium";
const KBD_TONE = { soft: "bg-slate-100 text-slate-500", onAccent: "bg-white/20 text-white" };

/**
 * `formatShortcut` reads `navigator.platform`, so server and client disagree about
 * "Ctrl" and the command key. The text is the only thing that differs.
 */
function Shortcut({
  value,
  tone = "soft",
}: {
  value: string | undefined;
  tone?: keyof typeof KBD_TONE;
}) {
  return (
    <kbd className={`${KBD} ${KBD_TONE[tone]}`} suppressHydrationWarning>
      {formatShortcut(value)}
    </kbd>
  );
}

export function SearchIcon() {
  return (
    <svg
      aria-hidden="true"
      className="size-6 shrink-0 text-violet-500"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeWidth="2"
      viewBox="0 0 24 24"
    >
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.5-3.5" />
    </svg>
  );
}

function Tile({ id, size }: { id: string; size: "sm" | "lg" }) {
  const detail = DETAILS[id];
  return (
    <span
      aria-hidden="true"
      className={`grid shrink-0 place-items-center ${detail?.tint ?? "bg-slate-100"} ${
        size === "lg" ? "size-16 rounded-2xl text-3xl" : "size-10 rounded-xl text-xl"
      }`}
    >
      {detail?.icon ?? "⌘"}
    </span>
  );
}

/** How many results there are, shown in the header. */
export function ResultCount({ store }: { store: CommandStore }) {
  const count = useCommandSelector(store, (state) => state.list().length);
  return (
    <span className="shrink-0 rounded-full bg-violet-50 px-3 py-1 text-xs font-medium text-violet-700 tabular-nums">
      {count} {count === 1 ? "result" : "results"}
    </span>
  );
}

/** The left column: sections of rows inside a scroll area, built from the parts. */
export function Results({ store }: { store: CommandStore }) {
  const count = useCommandSelector(store, (state) => state.list().length);
  return (
    <div className="min-h-0 min-w-0 border-slate-100 md:border-r">
      {count > 0 ? (
        <Palette.Scroll
          className="h-full"
          viewportClassName="h-full px-3 pb-3"
          scrollbarClassName="m-1 flex w-1.5 opacity-0 transition-opacity delay-300 data-hovering:opacity-100 data-hovering:delay-0 data-scrolling:opacity-100 data-scrolling:delay-0"
          thumbClassName="flex-1 rounded-full bg-violet-200"
        >
          <Palette.Listbox render={<ul />}>
            {(list) =>
              list.sections.map((section) => (
                <Palette.Group
                  className="list-none"
                  key={section.items[0]?.id ?? section.label}
                  render={<li />}
                  section={section}
                >
                  <Palette.GroupLabel
                    className="px-3 pt-4 pb-1.5 font-semibold text-[11px] text-slate-400 uppercase tracking-[0.14em]"
                    render={<p />}
                    section={section}
                  />
                  <ul className="space-y-1" role="presentation">
                    {section.items.map((item) => (
                      <Row item={item} key={item.id} />
                    ))}
                  </ul>
                </Palette.Group>
              ))
            }
          </Palette.Listbox>
        </Palette.Scroll>
      ) : (
        <Palette.Empty className="grid h-full place-content-center px-8 text-center">
          <span className="text-4xl">🫧</span>
          <strong className="mt-3 block font-semibold text-slate-800">Nothing matches</strong>
          <span className="mt-1 block text-slate-500 text-sm">
            Try another word, or clear the search.
          </span>
        </Palette.Empty>
      )}
    </div>
  );
}

function Row({ item }: { item: CommandItem }) {
  return (
    <Palette.Item
      className="group flex cursor-default select-none list-none items-center gap-3 rounded-2xl px-3 py-2 transition-colors data-active:bg-violet-600 data-active:text-white data-active:shadow-lg data-active:shadow-violet-600/25 data-disabled:opacity-40 not-data-active:not-data-disabled:hover:bg-violet-50"
      item={item}
      render={<li />}
      {...keepFocus}
    >
      {(_, { active }) => (
        <>
          <Tile id={item.id} size="sm" />
          <span className="min-w-0 flex-1">
            <span className="block truncate font-medium text-[15px]">{item.title}</span>
            {item.subtitle ? (
              <span className="block truncate text-slate-500 text-xs group-data-active:text-violet-100">
                {item.subtitle}
              </span>
            ) : null}
          </span>
          {active ? (
            <Shortcut tone="onAccent" value={undefined} />
          ) : item.shortcut ? (
            <Shortcut value={item.shortcut} />
          ) : null}
        </>
      )}
    </Palette.Item>
  );
}

/** The right column: a live preview of whichever command is active. */
export function Preview({ store }: { store: CommandStore }) {
  const item = useCommandSelector(
    store,
    (state) => state.list().find((entry) => entry.id === state.activeId()) ?? null,
  );
  const actionsOpen = useCommandSelector(store, (state) => state.actionsOpen());
  // While the actions panel is open `activeId()` is one of its rows, so the command it
  // belongs to is no longer in the store's active slot. Remember the last one.
  const remembered = useRef<CommandItem | null>(null);
  if (item != null) remembered.current = item;
  else if (!actionsOpen) remembered.current = null;
  const shown = item ?? remembered.current;
  const detail = shown ? DETAILS[shown.id] : undefined;

  if (shown == null) {
    return (
      <aside
        aria-label="Preview"
        className="hidden min-h-0 place-content-center md:grid bg-linear-to-br from-violet-50/60 to-transparent p-10 text-center text-slate-400"
      >
        <span className="text-5xl">✨</span>
        <p className="mt-4 font-medium text-slate-500">Nothing to preview</p>
        <p className="mt-1 text-sm">Pick a command to see what it does.</p>
      </aside>
    );
  }

  return (
    <aside
      aria-label="Preview"
      className="hidden min-h-0 min-w-0 overflow-y-auto md:block bg-linear-to-br from-violet-50/70 via-white to-rose-50/50 p-8"
      data-testid="preview"
      key={shown.id}
    >
      <Tile id={shown.id} size="lg" />
      <p className="mt-5 font-semibold text-[11px] text-violet-600 uppercase tracking-[0.14em]">
        {shown.section}
      </p>
      <h2 className="mt-1 text-balance font-semibold text-4xl text-slate-900 tracking-tight">
        {shown.title}
      </h2>
      <p className="mt-1 text-lg text-slate-500">{shown.subtitle}</p>
      {detail ? <p className="mt-4 max-w-sm text-pretty text-slate-600">{detail.blurb}</p> : null}

      <dl className="mt-6 divide-y divide-slate-100 rounded-2xl bg-white/80 text-sm ring-1 ring-slate-900/5">
        <div className="flex items-center justify-between gap-4 px-4 py-2.5">
          <dt className="text-slate-500">Shortcut</dt>
          <dd>
            {shown.shortcut ? (
              <Shortcut value={shown.shortcut} />
            ) : (
              <span className="text-slate-400">None</span>
            )}
          </dd>
        </div>
        {detail?.lines.map(([label, value]) => (
          <div className="flex items-center justify-between gap-4 px-4 py-2.5" key={label}>
            <dt className="text-slate-500">{label}</dt>
            <dd className="truncate font-medium text-slate-800">{value}</dd>
          </div>
        ))}
      </dl>
    </aside>
  );
}

const CHIP =
  "inline-flex h-9 items-center gap-2 rounded-full px-3.5 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-100 disabled:opacity-50";

/** The footer, built from `useCommandFooter`'s prop getters through the children function. */
export function SpotlightFooter() {
  return (
    <Palette.Footer className="flex items-center gap-2 border-slate-100 border-t bg-slate-50/70 px-4 py-3">
      {(footer) => {
        const primary = footer.actions.find((action) => action.role === "primary");
        const others = footer.actions.filter((action) => action.role !== "primary");
        return (
          <>
            <p className="hidden items-center gap-3 px-2 text-slate-400 text-xs lg:flex">
              <span>
                <kbd className="font-sans">↑↓</kbd> move
              </span>
              <span>
                <kbd className="font-sans">esc</kbd> clear
              </span>
            </p>
            <div className="ml-auto flex items-center gap-1">
              {others.map((action) => (
                <button
                  className={CHIP}
                  key={action.id}
                  {...keepFocus}
                  {...footer.getActionProps(action)}
                >
                  {action.title}
                  <Shortcut value={action.shortcut} />
                </button>
              ))}
              {footer.more ? (
                <button className={CHIP} {...keepFocus} {...footer.getMoreProps()}>
                  Actions
                  <Shortcut value="mod+k" />
                </button>
              ) : null}
              {primary ? (
                <button
                  className="inline-flex h-9 items-center gap-2 rounded-full bg-violet-600 px-4 font-semibold text-sm text-white shadow-md shadow-violet-600/30 transition-colors hover:bg-violet-700"
                  key={primary.id}
                  {...keepFocus}
                  {...footer.getActionProps(primary)}
                >
                  Run
                  <Shortcut tone="onAccent" value={undefined} />
                </button>
              ) : null}
            </div>
          </>
        );
      }}
    </Palette.Footer>
  );
}

/** The contextual actions panel, floating over the card's lower right corner. */
export function SpotlightActions() {
  return (
    <Palette.Actions className="absolute right-5 bottom-[4.5rem] z-20 w-80 rounded-3xl bg-white p-2 shadow-2xl ring-1 ring-slate-900/10">
      {(actions) => (
        <>
          <input
            // biome-ignore lint/a11y/noAutofocus: opening the panel is a request to type in it.
            autoFocus
            aria-label="Search actions"
            className="w-full rounded-2xl bg-slate-100 px-4 py-2.5 text-sm outline-none placeholder:text-slate-400 focus:ring-2 focus:ring-violet-400"
            placeholder="Search actions"
            {...actions.getSearchProps()}
          />
          {/* biome-ignore lint/a11y/useAriaPropsSupportedByRole: the listbox role comes from getListProps. */}
          <div
            aria-label="Actions"
            className="mt-2 max-h-60 overflow-y-auto"
            ref={actions.listRef}
            {...actions.getListProps()}
          >
            {actions.items.map((item) => (
              <Palette.ActionItem
                className="flex cursor-default items-center justify-between gap-3 rounded-xl px-3 py-2 text-sm data-active:bg-violet-600 data-active:text-white not-data-active:hover:bg-violet-50"
                item={item}
                key={item.id}
                {...keepFocus}
              />
            ))}
            {actions.items.length === 0 ? (
              <p className="px-3 py-6 text-center text-slate-400 text-sm">No actions match</p>
            ) : null}
          </div>
        </>
      )}
    </Palette.Actions>
  );
}

/**
 * Puts focus back on the search field when the actions panel closes. The panel's own
 * input unmounts with it, and an inline palette has no dialog to catch the focus.
 */
export function useRefocusSearch(store: CommandStore, search: HTMLElement | null) {
  const open = useCommandSelector(store, (state) => state.actionsOpen());
  const wasOpen = useRef(false);
  useEffect(() => {
    if (wasOpen.current && !open) search?.focus();
    wasOpen.current = open;
  }, [open, search]);
}
