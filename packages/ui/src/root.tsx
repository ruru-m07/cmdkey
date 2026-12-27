"use client";

import { useCommandKeys } from "@cmdkey/react";
import type { CommandStore } from "@cmdkey/react/store";
import { type ReactNode, useId, useMemo } from "react";

import type { CommandPaletteClassNames } from "./class-names.js";
import { PaletteProvider, type PaletteSlots, usePalette } from "./context.js";
import { type CommandPaletteLabels, defaultLabels } from "./labels.js";
import { type PartProps, useSlot } from "./part.js";

const NO_CLASS_NAMES: CommandPaletteClassNames = {};

export interface RootProps extends PaletteSlots {
  readonly store: CommandStore;
  /** A theme: one class name per region. Parts fall back to it when they get no `className`. */
  readonly classNames?: CommandPaletteClassNames;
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
 * Context for every part: the store, the theme, the labels, the slots, the
 * window hotkey and the key handler. It renders no element.
 */
export function Root({
  store,
  classNames = NO_CLASS_NAMES,
  labels,
  hotkey = "mod+k",
  id,
  renderItem,
  renderActionItem,
  renderAnnotation,
  renderPage,
  children,
}: RootProps) {
  const generated = useId();
  const keys = useCommandKeys(store, { hotkey });
  const value = useMemo(
    () => ({
      store,
      classNames,
      labels: { ...defaultLabels, ...labels },
      id: id ?? generated,
      hotkey,
      handleKeyDown: keys.handleKeyDown,
      renderItem,
      renderActionItem,
      renderAnnotation,
      renderPage,
    }),
    [
      store,
      classNames,
      labels,
      id,
      generated,
      hotkey,
      keys.handleKeyDown,
      renderItem,
      renderActionItem,
      renderAnnotation,
      renderPage,
    ],
  );
  return <PaletteProvider value={value}>{children}</PaletteProvider>;
}

/**
 * The element an inline palette lives in. It forwards keys to the store: arrows,
 * Enter, Escape layering, shortcuts, and typing anywhere to start searching.
 * `Palette.Dialog` does the same on its popup.
 */
export function Surface({ className, render, ref, ...rest }: PartProps<"div">) {
  const { classNames, handleKeyDown } = usePalette();
  return useSlot({
    tag: "div",
    slot: "surface",
    className,
    fallback: classNames.surface,
    render,
    ref: ref as never,
    props: {
      style: { display: "flex", flexDirection: "column", position: "relative" },
      onKeyDown: (event: React.KeyboardEvent<HTMLElement>) => handleKeyDown(event),
    },
    rest,
  });
}
