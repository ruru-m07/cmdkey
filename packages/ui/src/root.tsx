"use client";

import { useCommandKeys } from "@cmdkey/react";
import type { CommandStore } from "@cmdkey/react/store";
import { type ReactNode, useId, useMemo } from "react";

import { PaletteProvider, usePalette } from "./context.js";
import { type CommandPaletteLabels, defaultLabels } from "./labels.js";
import { type PartProps, useSlot } from "./part.js";

export interface RootProps {
  readonly store: CommandStore;
  readonly labels?: Partial<CommandPaletteLabels>;
  /**
   * Opens the palette, and inside it toggles the actions panel.
   * Defaults to `mod+k`. Pass `false` to bind your own.
   */
  readonly hotkey?: string | false;
  /** Prefix for element ids. Defaults to a React `useId()` value, so it is safe to render on the server. */
  readonly id?: string;
  readonly children?: ReactNode;
}

/**
 * Context for every part: the store, labels, window hotkey and key handler.
 * It renders no element.
 */
export function Root({ store, labels, hotkey = "mod+k", id, children }: RootProps) {
  const generated = useId();
  const keys = useCommandKeys(store, { hotkey });
  const value = useMemo(
    () => ({
      store,
      labels: { ...defaultLabels, ...labels },
      id: id ?? generated,
      hotkey,
      handleKeyDown: keys.handleKeyDown,
    }),
    [store, labels, id, generated, hotkey, keys.handleKeyDown],
  );
  return <PaletteProvider value={value}>{children}</PaletteProvider>;
}

/**
 * The element an inline palette lives in. It forwards keys to the store: arrows,
 * Enter, Escape layering, shortcuts, and typing anywhere to start searching.
 * `Palette.Dialog` does the same on its popup.
 */
export function Surface({ render, ref, ...rest }: PartProps<"div">) {
  const { handleKeyDown } = usePalette();
  return useSlot({
    tag: "div",
    slot: "surface",
    render,
    ref: ref as never,
    props: {
      style: { display: "flex", flexDirection: "column", position: "relative" },
      onKeyDown: (event: React.KeyboardEvent<HTMLElement>) => handleKeyDown(event),
    },
    rest,
  });
}
