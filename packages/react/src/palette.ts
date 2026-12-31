"use client";

import type {
  CommandItem,
  CommandPage,
  CommandSection,
  CommandStore,
  FieldValue,
  FooterAction,
  FormDraft,
  ListState,
} from "@cmdkey/core";
import {
  type FormEvent,
  type HTMLAttributes,
  type InputHTMLAttributes,
  type MouseEvent,
  type KeyboardEvent as ReactKeyboardEvent,
  type RefObject,
  useCallback,
  useEffect,
  useRef,
} from "react";

import { useCommandSelector } from "./hooks.js";
import { revealItem } from "./reveal.js";
import { matchesHotkey } from "./shortcut.js";

/**
 * Headless palette behavior.
 *
 * Each hook subscribes to what its region shows and returns prop getters that
 * carry the ARIA wiring, ids, key handling and data attributes. Spread them on
 * any element. Strings (labels, placeholders) and markup are the caller's.
 */

export type DataAttributes = { readonly [name: `data-${string}`]: string | undefined };

export interface PaletteHookOptions {
  /**
   * Prefix for the element ids that link the search field to its listbox.
   * Pass a `useId()` value when the palette renders on the server. Without one,
   * each store gets a counter-based prefix.
   */
  readonly id?: string;
  /** A scroll container. The active row is kept visible inside it. */
  readonly scrollRef?: RefObject<HTMLElement | null>;
}

const prefixes = new WeakMap<CommandStore, string>();
let counter = 0;

function prefixFor(store: CommandStore, id: string | undefined): string {
  if (id != null) return `cmdkey${id}`;
  let prefix = prefixes.get(store);
  if (prefix == null) {
    counter += 1;
    prefix = `cmdkey-${counter}`;
    prefixes.set(store, prefix);
  }
  return prefix;
}

/** HTML ids cannot hold whitespace. `%` is escaped too, so two command ids never share a DOM id. */
function safe(id: string): string {
  return id.replace(/[%\s]/g, (char) => `%${char.charCodeAt(0).toString(16)}`);
}

function idsFor(prefix: string) {
  return {
    search: `${prefix}-search`,
    list: `${prefix}-list`,
    item: (id: string) => `${prefix}-item-${safe(id)}`,
    actions: `${prefix}-actions`,
    action: (id: string) => `${prefix}-action-${safe(id)}`,
  };
}

/** The DOM ids the hooks emit for this store and `id` option, so you can point your own markup at them. */
export function commandIds(store: CommandStore, id?: string) {
  return idsFor(prefixFor(store, id));
}

export type OptionProps = HTMLAttributes<HTMLElement> & DataAttributes;

function optionProps(
  store: CommandStore,
  domId: string,
  item: CommandItem,
  active: boolean,
  /** A main-list row ignores clicks while the actions panel floats over it. */
  main: boolean,
): OptionProps {
  return {
    id: domId,
    role: "option",
    "aria-selected": active,
    "aria-disabled": item.disabled ? true : undefined,
    "data-active": active ? "" : undefined,
    "data-disabled": item.disabled ? "" : undefined,
    "data-item-id": item.id,
    // Options never take focus: the search field keeps it, so keys keep working after a click.
    onMouseDown: (event) => event.preventDefault(),
    onClick: () => {
      if (item.disabled || (main && store.actionsOpen())) return;
      store.setActive(item.id);
      void store.run(item.id);
    },
  };
}

/** Keeps the active row inside `container`, flush at the ends of the list. */
export function useRevealActive(
  container: RefObject<HTMLElement | null> | undefined,
  activeId: string | null,
  enabled = true,
): void {
  useEffect(() => {
    const element = container?.current;
    if (!enabled || activeId == null || element == null) return;
    const node =
      typeof CSS !== "undefined" && typeof CSS.escape === "function"
        ? element.querySelector(`[data-item-id="${CSS.escape(activeId)}"]`)
        : [...element.querySelectorAll("[data-item-id]")].find(
            (candidate) => (candidate as HTMLElement).dataset.itemId === activeId,
          );
    if (node instanceof HTMLElement) revealItem(node, element);
  }, [container, activeId, enabled]);
}

export type SearchInputProps = InputHTMLAttributes<HTMLInputElement> & DataAttributes;

export interface CommandSearch {
  readonly page: CommandPage;
  readonly query: string;
  /** The active row. While the actions panel is open this is the panel's row. */
  readonly activeId: string | null;
  /** The command the main list has active, even while the actions panel is open. */
  readonly mainActiveId: string | null;
  readonly actionsOpen: boolean;
  /** Visible results on the main list. */
  readonly count: number;
  /** A combobox that controls the list. Add `aria-label` and `placeholder` yourself. */
  getInputProps(): SearchInputProps;
}

export function useCommandSearch(
  store: CommandStore,
  options: PaletteHookOptions = {},
): CommandSearch {
  const ids = idsFor(prefixFor(store, options.id));
  const page = useCommandSelector(store, (state) => state.mainPage());
  const activeId = useCommandSelector(store, (state) => state.activeId());
  const mainActiveId = useCommandSelector(store, (state) => state.mainActiveId());
  const actionsOpen = useCommandSelector(store, (state) => state.actionsOpen());
  const count = useCommandSelector(store, (state) => state.list().length);

  return {
    page,
    query: page.query,
    activeId,
    mainActiveId,
    actionsOpen,
    count,
    getInputProps: () => ({
      "aria-activedescendant": activeId != null && !actionsOpen ? ids.item(activeId) : undefined,
      "aria-autocomplete": "list",
      "aria-controls": ids.list,
      "aria-expanded": count > 0,
      autoComplete: "off",
      "data-cmdkey-search": "list",
      id: ids.search,
      name: "cmdkey-search",
      readOnly: actionsOpen,
      role: "combobox",
      spellCheck: false,
      value: page.query,
      onChange: (event) => {
        if (!actionsOpen) store.setQuery(event.target.value);
      },
    }),
  };
}

export interface CommandList {
  readonly page: CommandPage;
  readonly sections: readonly CommandSection[];
  readonly count: number;
  readonly state: ListState;
  readonly activeId: string | null;
  /** The command the main list has active, even while the actions panel is open. */
  readonly mainActiveId: string | null;
  /** Position of the active row in the flat list, or -1. For virtualizers. */
  readonly activeIndex: number;
  readonly actionsOpen: boolean;
  readonly hasMore: boolean;
  loadMore(): void;
  getListProps(): OptionProps;
  getItemProps(item: CommandItem): OptionProps;
}

export function useCommandList(store: CommandStore, options: PaletteHookOptions = {}): CommandList {
  const ids = idsFor(prefixFor(store, options.id));
  const page = useCommandSelector(store, (state) => state.mainPage());
  const sections = useCommandSelector(store, (state) => state.sections());
  const state = useCommandSelector(store, (state) => state.listState());
  const activeId = useCommandSelector(store, (state) => state.activeId());
  const mainActiveId = useCommandSelector(store, (state) => state.mainActiveId());
  const activeIndex = useCommandSelector(store, (state) =>
    state.list().findIndex((item) => item.id === state.activeId()),
  );
  const actionsOpen = useCommandSelector(store, (state) => state.actionsOpen());
  const hasMore = useCommandSelector(store, (state) => state.hasMore());
  const count = sections.reduce((total, section) => total + section.items.length, 0);
  useRevealActive(options.scrollRef, activeId, !actionsOpen);

  return {
    page,
    sections,
    count,
    state,
    activeId,
    mainActiveId,
    activeIndex,
    actionsOpen,
    hasMore,
    loadMore: () => store.loadMore(),
    getListProps: () => ({
      id: ids.list,
      role: "listbox",
      // The actions panel floats above the list; clicks must not reach rows below it.
      style: actionsOpen ? { pointerEvents: "none" } : undefined,
    }),
    getItemProps: (item) =>
      optionProps(store, ids.item(item.id), item, !actionsOpen && item.id === activeId, true),
  };
}

export interface CommandItemState {
  readonly active: boolean;
  getItemProps(): OptionProps;
}

/**
 * One row. Re-renders only when this row gains or loses the active state, which
 * keeps long lists cheap. Use it for rows you render yourself.
 */
export function useCommandItem(
  store: CommandStore,
  item: CommandItem,
  options: Pick<PaletteHookOptions, "id"> & {
    /** A row of the actions panel, not of the main list. */
    readonly actions?: boolean;
  } = {},
): CommandItemState {
  const ids = idsFor(prefixFor(store, options.id));
  const inActions = options.actions === true;
  const active = useCommandSelector(
    store,
    (state) => state.actionsOpen() === inActions && state.activeId() === item.id,
  );
  const domId = inActions ? ids.action(item.id) : ids.item(item.id);
  return { active, getItemProps: () => optionProps(store, domId, item, active, !inActions) };
}

export interface CommandActions {
  readonly open: boolean;
  readonly items: readonly CommandItem[];
  readonly query: string;
  readonly activeId: string | null;
  close(): void;
  getSearchProps(): SearchInputProps;
  getListProps(): OptionProps;
  getItemProps(item: CommandItem): OptionProps;
}

/** The contextual actions panel: a second search field and list over the same store. */
export function useCommandActions(
  store: CommandStore,
  options: PaletteHookOptions = {},
): CommandActions {
  const ids = idsFor(prefixFor(store, options.id));
  const open = useCommandSelector(store, (state) => state.actionsOpen());
  const items = useCommandSelector(store, (state) => state.actions());
  const query = useCommandSelector(store, (state) => state.query());
  const activeId = useCommandSelector(store, (state) => state.activeId());
  useRevealActive(options.scrollRef, activeId, open);

  // The panel's field unmounts when it closes. Hand focus back to the search field,
  // or typing and arrow keys go nowhere until the user clicks.
  const wasOpen = useRef(false);
  const searchId = ids.search;
  useEffect(() => {
    if (wasOpen.current && !open) {
      const active = document.activeElement;
      if (active == null || active === document.body || !active.isConnected) {
        document.getElementById(searchId)?.focus();
      }
    }
    wasOpen.current = open;
  }, [open, searchId]);

  return {
    open,
    items,
    query,
    activeId,
    close: () => store.closeActions(),
    getSearchProps: () => ({
      "aria-activedescendant": activeId != null ? ids.action(activeId) : undefined,
      "aria-autocomplete": "list",
      "aria-controls": ids.actions,
      "aria-expanded": items.length > 0,
      autoComplete: "off",
      autoFocus: true,
      "data-cmdkey-search": "actions",
      role: "combobox",
      spellCheck: false,
      value: query,
      onChange: (event) => store.setQuery(event.target.value),
    }),
    getListProps: () => ({ id: ids.actions, role: "listbox" }),
    getItemProps: (item) =>
      optionProps(store, ids.action(item.id), item, item.id === activeId, false),
  };
}

export interface FooterActionProps extends DataAttributes {
  readonly type: "button";
  readonly disabled: boolean;
  readonly onMouseDown: (event: MouseEvent<HTMLElement>) => void;
  readonly onClick: () => void;
}

export interface CommandFooter {
  readonly actions: readonly FooterAction[];
  /** Whether the active command has contextual actions. */
  readonly more: boolean;
  readonly submitting: boolean;
  /** True when there is nothing to show: no actions, or a detail or custom page. */
  readonly hidden: boolean;
  getActionProps(action: FooterAction): FooterActionProps;
  getMoreProps(): FooterActionProps;
}

export function useCommandFooter(store: CommandStore): CommandFooter {
  const footer = useCommandSelector(store, (state) => state.footer());
  const submitting = useCommandSelector(store, (state) => state.draft().submitting);
  const kind = useCommandSelector(store, (state) => state.mainPage().kind);
  const hidden =
    kind === "detail" || kind === "custom" || (footer.actions.length === 0 && !footer.more);

  return {
    actions: footer.actions,
    more: footer.more,
    submitting,
    hidden,
    getActionProps: (action) => ({
      type: "button",
      "data-role": action.role,
      disabled: action.role === "submit" && submitting,
      onMouseDown: (event) => event.preventDefault(),
      onClick: () => {
        if (action.role === "submit") void store.submit();
        else void store.run(action.id);
      },
    }),
    getMoreProps: () => ({
      type: "button",
      "data-role": "more",
      disabled: false,
      onMouseDown: (event) => event.preventDefault(),
      onClick: () => store.openActions(),
    }),
  };
}

export interface FormProps extends DataAttributes {
  readonly ref: RefObject<HTMLFormElement | null>;
  readonly noValidate: true;
  readonly onSubmit: (event: FormEvent<HTMLFormElement>) => void;
}

export interface CommandForm {
  readonly page: CommandPage;
  readonly draft: FormDraft;
  setField(id: string, value: FieldValue): void;
  submit(): void;
  getFormProps(): FormProps;
}

/**
 * A form page. The form's first control takes focus when the page opens, and a
 * failed submit moves focus to the first invalid control.
 */
export function useCommandForm(store: CommandStore): CommandForm {
  const page = useCommandSelector(store, (state) => state.mainPage());
  const draft = useCommandSelector(store, (state) => state.draft());
  const ref = useRef<HTMLFormElement>(null);
  const invalid = Object.keys(draft.errors).join();

  // biome-ignore lint/correctness/useExhaustiveDependencies: runs once per form page.
  useEffect(() => {
    ref.current
      ?.querySelector<HTMLElement>(
        "input:not([disabled]), textarea:not([disabled]), [role=combobox]",
      )
      ?.focus();
  }, [page.renderKey, page.title]);

  useEffect(() => {
    if (invalid.length === 0) return;
    ref.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  }, [invalid]);

  return {
    page,
    draft,
    setField: (id, value) => store.setField(id, value),
    submit: () => void store.submit(),
    getFormProps: () => ({
      ref,
      noValidate: true,
      onSubmit: (event) => {
        event.preventDefault();
        void store.submit();
      },
    }),
  };
}

export interface CommandKeysOptions {
  /** Opens the palette, and inside it toggles the actions panel. Default `mod+k`. `false` binds nothing. */
  readonly hotkey?: string | false;
}

export interface KeyHandlerOptions {
  /**
   * Whether Escape peels a layer. Turn it off when a dialog already handles
   * Escape and calls `store.handleKey` itself.
   */
  readonly escape?: boolean;
}

export interface CommandKeys {
  /** Forward a keydown from the palette's surface to the store. Also moves focus to search when typing. */
  handleKeyDown(event: ReactKeyboardEvent<HTMLElement>, options?: KeyHandlerOptions): void;
}

/**
 * The window hotkey, and the keydown handler to put on the palette's surface:
 * arrows, Enter, Escape layering, Backspace to go back, command shortcuts, and
 * typing anywhere to start searching.
 */
export function useCommandKeys(store: CommandStore, options: CommandKeysOptions = {}): CommandKeys {
  const hotkey = options.hotkey ?? "mod+k";

  useEffect(() => {
    if (hotkey === false) return;
    function onKeyDown(event: KeyboardEvent) {
      // Another palette on the page may already have taken this press.
      if (event.defaultPrevented || !matchesHotkey(event, hotkey as string)) return;
      event.preventDefault();
      if (store.openState() !== "open") {
        store.open();
        return;
      }
      if (store.actionsOpen()) store.closeActions();
      else if (store.footer().more) store.openActions();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [store, hotkey]);

  const handleKeyDown = useCallback(
    (
      event: ReactKeyboardEvent<HTMLElement>,
      { escape: peelEscape = true }: KeyHandlerOptions = {},
    ) => {
      // An IME candidate is being chosen; Enter and arrows belong to it.
      if (event.nativeEvent.isComposing) return;
      // Keys inside a popup (a select's list) belong to that popup.
      if (event.target instanceof HTMLElement && event.target.closest("[role=listbox]")) return;
      if (focusSearchForTyping(event)) return;
      if (event.key === "Escape" && !peelEscape) return;
      if (
        event.key === "Enter" &&
        event.target instanceof HTMLTextAreaElement &&
        !(event.metaKey || event.ctrlKey)
      ) {
        return;
      }
      if (event.key === "Enter" && event.target instanceof HTMLButtonElement) return;
      if (
        (event.key === "ArrowDown" || event.key === "ArrowUp" || event.key === "Backspace") &&
        !isSearchInput(event.target) &&
        event.target !== event.currentTarget &&
        usesArrowKeys(event.target)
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
    },
    [store],
  );

  return { handleKeyDown };
}

/**
 * Controls that use arrows and Backspace themselves: text fields, selects, editable regions.
 * Anything else, such as the list's scroll viewport after a click on its padding, should
 * move the active row instead of letting the browser scroll under a frozen highlight.
 */
function usesArrowKeys(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLElement &&
    target.closest("input, textarea, select, [contenteditable]:not([contenteditable=false])") !=
      null
  );
}

function isSearchInput(target: EventTarget | null): boolean {
  return target instanceof HTMLInputElement && target.dataset.cmdkeySearch != null;
}

/** Focus the nearest search field for a printable key pressed elsewhere. Returns true when it did. */
function focusSearchForTyping(event: ReactKeyboardEvent<HTMLElement>): boolean {
  const target = event.target;
  if (!(target instanceof HTMLElement) || !event.currentTarget.contains(target)) return false;
  if (event.metaKey || event.ctrlKey || event.altKey || event.nativeEvent.isComposing) return false;
  if (event.key.length !== 1) return false;
  if (event.key === " " && target instanceof HTMLButtonElement) return false;
  // A read-only search field (the main one, under the actions panel) still redirects.
  const editable = target.closest("input, textarea, select, [contenteditable]");
  if (editable != null && !(editable instanceof HTMLInputElement && editable.readOnly))
    return false;
  if (target.closest("[role=alertdialog]")) return false;
  const search =
    event.currentTarget.querySelector<HTMLElement>('[data-cmdkey-search="actions"]') ??
    event.currentTarget.querySelector<HTMLElement>('[data-cmdkey-search="list"]');
  if (search == null) return false;
  search.focus();
  return true;
}
