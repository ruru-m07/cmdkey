"use client";

import type {
  CommandItem,
  CommandSection,
  CommandStore,
  FooterAction,
  FormField,
} from "@cmdkey/react/store";
import { createContext, type KeyboardEvent, type RefObject, useContext } from "react";

import type { CommandPaletteLabels } from "./labels.js";

export interface ItemState {
  readonly active: boolean;
}

export interface PaletteContext {
  readonly store: CommandStore;
  readonly labels: CommandPaletteLabels;
  /** Prefix for the ids that link the search field and the listbox. */
  readonly id: string;
  /** The window hotkey that opens the palette and toggles actions, or `false`. */
  readonly hotkey: string | false;
  /** The keydown handler for the palette's surface. */
  readonly handleKeyDown: (
    event: KeyboardEvent<HTMLElement>,
    options?: { readonly escape?: boolean },
  ) => void;
}

const Context = createContext<PaletteContext | null>(null);

export const PaletteProvider = Context.Provider;

/** The store, labels, ids and key handler from `Palette.Root`, for your own parts. */
export function usePalette(): PaletteContext {
  const value = useContext(Context);
  if (value == null) throw new Error("Palette parts must render inside <Palette.Root>.");
  return value;
}

/** The nearest scroll viewport, so the listbox can keep the active row visible. */
export const ScrollContext = createContext<RefObject<HTMLElement | null> | null>(null);

/** The scrolling viewport of the nearest `Scroll` or `List`, for windowing the rows yourself. */
export function useScrollViewport(): RefObject<HTMLElement | null> | null {
  return useContext(ScrollContext);
}

/** A node inside the dialog for popups (the select) to render into. */
export const PortalContext = createContext<HTMLElement | null>(null);

/**
 * Templates (`Groups`, `Items`, `FooterActions`, `Fields`) render their children
 * once per entry inside one of these, so the child parts need no props.
 */
export const SectionContext = createContext<CommandSection | null>(null);
export const ItemContext = createContext<CommandItem | null>(null);
/** What a windowed row needs from its surroundings: its place in the list and its fixed size. */
export interface RowPlacement {
  /** For an option: its 1-based place among all options, for `aria-posinset`. */
  readonly posinset?: number;
  readonly setsize?: number;
  readonly style: {
    readonly height: number;
    readonly minHeight: number;
    readonly flexShrink: 0;
    readonly marginBottom?: number;
  };
}
export const RowContext = createContext<RowPlacement | null>(null);

export const FooterActionContext = createContext<FooterAction | null>(null);
export const FieldContext = createContext<FormField | null>(null);

/** Reads a template's current entry, or says which template is missing. */
export function useEntry<Entry>(
  context: React.Context<Entry | null>,
  explicit: Entry | undefined,
  part: string,
  template: string,
): Entry {
  const inherited = useContext(context);
  const value = explicit ?? inherited;
  if (value == null) {
    throw new Error(
      `Palette.${part} needs a \`${part.toLowerCase()}\` prop or to render inside <Palette.${template}>.`,
    );
  }
  return value;
}
