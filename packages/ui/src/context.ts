"use client";

import type { CommandItem, CommandPage, CommandStore } from "@cmdkey/react/store";
import type { KeyboardEvent } from "react";
import { createContext, type ReactNode, type RefObject, useContext } from "react";

import type { CommandPaletteClassNames } from "./class-names.js";
import type { CommandPaletteLabels } from "./labels.js";

export interface ItemState {
  readonly active: boolean;
}

export interface PaletteSlots {
  /** Content of a list row. The row element, its role and its state attributes stay the shell's. */
  readonly renderItem?: (item: CommandItem, state: ItemState) => ReactNode;
  /** Content of a row in the contextual actions panel. */
  readonly renderActionItem?: (item: CommandItem, state: ItemState) => ReactNode;
  /** Rendered between the search field and the list. */
  readonly renderAnnotation?: (query: string) => ReactNode;
  /** Body of a detail or custom page. The shell has no markup for those beyond a title. */
  readonly renderPage?: (page: CommandPage, store: CommandStore) => ReactNode;
}

export interface PaletteContext extends PaletteSlots {
  readonly store: CommandStore;
  readonly classNames: CommandPaletteClassNames;
  readonly labels: CommandPaletteLabels;
  /** Prefix for the ids that link the search field and the listbox. */
  readonly id: string;
  /** The keydown handler for the palette's surface. */
  /** The window hotkey that opens the palette and toggles actions, or `false`. */
  readonly hotkey: string | false;
  readonly handleKeyDown: (
    event: KeyboardEvent<HTMLElement>,
    options?: { readonly escape?: boolean },
  ) => void;
}

const Context = createContext<PaletteContext | null>(null);

export const PaletteProvider = Context.Provider;

export function usePalette(): PaletteContext {
  const value = useContext(Context);
  if (value == null) throw new Error("Palette parts must render inside <Palette.Root>.");
  return value;
}

/** The nearest scroll viewport, so the listbox can keep the active row visible. */
export const ScrollContext = createContext<RefObject<HTMLElement | null> | null>(null);

/** A node inside the dialog for popups (the select) to render into. */
export const PortalContext = createContext<HTMLElement | null>(null);
