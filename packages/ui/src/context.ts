"use client";

import type { CommandItem, CommandPage, CommandStore } from "@cmdkey/react/store";
import { createContext, type ReactNode, useContext } from "react";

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
}

const Context = createContext<PaletteContext | null>(null);

export const PaletteProvider = Context.Provider;

export function usePalette(): PaletteContext {
  const value = useContext(Context);
  if (value == null) throw new Error("CommandPalette parts must render inside <CommandPalette>.");
  return value;
}
