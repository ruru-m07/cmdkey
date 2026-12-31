"use client";

import {
  createRowLayout,
  MAX_LIST_HEIGHT,
  useCommandSelector,
  useVirtualWindow,
} from "@cmdkey/react";
import type { CommandItem, CommandSection } from "@cmdkey/react/store";
import { type ReactNode, useContext, useEffect, useMemo, useRef } from "react";

import {
  ItemContext,
  RowContext,
  type RowPlacement,
  ScrollContext,
  SectionContext,
  usePalette,
} from "./context.js";
import { Item } from "./list.js";

export interface VirtualItemsProps {
  /** The height of every option row in px. Rows must be exactly this tall. */
  readonly rowHeight: number;
  /**
   * The group label for each section, shown as its own row. Give `labelHeight` with it.
   * Leave both out for a flat list.
   */
  readonly label?: ReactNode;
  readonly labelHeight?: number;
  /**
   * Space after every row and label in px, like `gap` on a flex column. Windowed rows are
   * sized by arithmetic, so a CSS `gap` cannot do this; the layout has to know about it.
   */
  readonly gap?: number;
  /** Rows mounted beyond the viewport on each side. Default 10. */
  readonly overscan?: number;
  /** The row template. Defaults to a plain `Item`. */
  readonly children?: ReactNode;
}

function placement(height: number, gap: number, posinset?: number, setsize?: number): RowPlacement {
  return {
    posinset,
    setsize,
    style:
      gap > 0
        ? { height, minHeight: height, flexShrink: 0, marginBottom: gap }
        : { height, minHeight: height, flexShrink: 0 },
  };
}

/**
 * The flat run of rows as three typed arrays and no per-row objects, so a query that
 * matches fifty thousand commands costs a few array writes each, not an allocation each.
 * Objects are made only for the rows that are mounted.
 */
interface RowModel {
  readonly count: number;
  /** 1 for an option row, 0 for a label row. */
  readonly isItem: Uint8Array;
  /** For an option row, its index in `items`. For a label row, its index in `sections`. */
  readonly source: Int32Array;
  /** The row of each item. */
  readonly rowOfItem: Int32Array;
}

function buildRows(
  sections: readonly CommandSection[],
  itemCount: number,
  withLabels: boolean,
): RowModel {
  let labels = 0;
  if (withLabels) for (const section of sections) if (section.items.length > 0) labels += 1;
  const count = itemCount + labels;
  const isItem = new Uint8Array(count);
  const source = new Int32Array(count);
  const rowOfItem = new Int32Array(itemCount);
  let row = 0;
  let item = 0;
  for (let at = 0; at < sections.length; at += 1) {
    const section = sections[at] as CommandSection;
    if (withLabels && section.items.length > 0) {
      source[row] = at;
      row += 1;
    }
    for (let index = 0; index < section.items.length; index += 1) {
      isItem[row] = 1;
      source[row] = item;
      rowOfItem[item] = row;
      row += 1;
      item += 1;
    }
  }
  return { count, isItem, source, rowOfItem };
}

/**
 * Mounts only the rows in view, so a list of any length costs the same to scroll and to
 * update. Scrolling stays native. The mounted window is pinned to the viewport with
 * `position: sticky` and a negative inset on both edges, so when a fast scroll outruns
 * React the browser keeps showing the old window instead of a blank, and React swaps in the
 * right rows a frame or two later. The idea is Pierre's "inverse sticky".
 *
 * Sections become one flat run of fixed-height rows. Each option carries `aria-posinset` and
 * `aria-setsize`, so a screen reader still hears "3 of 10,000". The active row is scrolled
 * into view by arithmetic, mounted or not.
 *
 * Put it inside `Palette.List`:
 *
 * ```tsx
 * <Palette.List>
 *   <Palette.VirtualItems rowHeight={40} label={<Palette.GroupLabel />} labelHeight={32}>
 *     <Palette.Item className="…" />
 *   </Palette.VirtualItems>
 * </Palette.List>
 * ```
 */
export function VirtualItems({
  rowHeight,
  label,
  labelHeight = rowHeight,
  gap = 0,
  overscan,
  children,
}: VirtualItemsProps) {
  const { store } = usePalette();
  const sections = useCommandSelector(store, (state) => state.sections());
  const items = useCommandSelector(store, (state) => state.list());
  const withLabels = label != null;

  const model = useMemo(
    () => buildRows(sections, items.length, withLabels),
    [sections, items, withLabels],
  );

  const layout = useMemo(
    () =>
      createRowLayout(
        model.count,
        (index) => (model.isItem[index] === 1 ? rowHeight : labelHeight) + gap,
      ),
    [model, rowHeight, labelHeight, gap],
  );

  useEffect(() => {
    if (layout.total > MAX_LIST_HEIGHT) {
      console.warn(
        `Palette.VirtualItems: ${layout.total}px of rows is past what browsers can lay out (${MAX_LIST_HEIGHT}px). Use fewer or shorter rows.`,
      );
    }
  }, [layout.total]);

  const scrollRef = useContext(ScrollContext);
  const listRef = useRef<HTMLDivElement>(null);
  const { window, inset, scrollToIndex } = useVirtualWindow({
    scrollRef,
    listRef,
    layout,
    overscan,
  });

  // Keep the active row in view, mounted or not. Also runs when the list changes, so a
  // query that moves the active row off screen brings it back.
  const activeId = useCommandSelector(store, (state) => state.activeId());
  const actionsOpen = useCommandSelector(store, (state) => state.actionsOpen());
  const mainActiveId = useCommandSelector(store, (state) => state.mainActiveId());
  const revealed = actionsOpen ? mainActiveId : activeId;
  // biome-ignore lint/correctness/useExhaustiveDependencies: `layout` re-reveals when the list changes.
  useEffect(() => {
    if (actionsOpen || revealed == null) return;
    const at = items.findIndex((item) => item.id === revealed);
    if (at < 0) return;
    const row = model.rowOfItem[at] as number;
    // The row must be fully visible. The first option of a section brings its label along when it fits.
    scrollToIndex(row, row > 0 && model.isItem[row - 1] === 0 ? row - 1 : row);
  }, [revealed, actionsOpen, layout, items, model, scrollToIndex]);

  // One placement per option, kept while the list is, so a row that is still mounted after
  // the window moves gets the same object and skips re-rendering.
  const cache = useRef<{
    items: readonly CommandItem[];
    rowHeight: number;
    gap: number;
    byOption: Map<number, RowPlacement>;
  } | null>(null);
  if (
    cache.current?.items !== items ||
    cache.current.rowHeight !== rowHeight ||
    cache.current.gap !== gap
  ) {
    cache.current = { items, rowHeight, gap, byOption: new Map() };
  }
  const placements = cache.current.byOption;
  const labelPlacement = useMemo(() => placement(labelHeight, gap), [labelHeight, gap]);

  const template = children ?? <Item />;
  const mounted: ReactNode[] = [];
  for (let index = window.start; index < window.end; index += 1) {
    const at = model.source[index] as number;
    if (model.isItem[index] === 1) {
      const item = items[at] as CommandItem;
      let place = placements.get(at);
      if (place == null) {
        place = placement(rowHeight, gap, at + 1, items.length);
        placements.set(at, place);
      }
      mounted.push(
        <RowContext key={item.id} value={place}>
          <ItemContext value={item}>{template}</ItemContext>
        </RowContext>,
      );
    } else {
      const section = sections[at] as CommandSection;
      mounted.push(
        <RowContext key={`label:${section.label}`} value={labelPlacement}>
          <SectionContext value={section}>{label}</SectionContext>
        </RowContext>,
      );
    }
  }

  return (
    <div
      data-slot="virtual"
      ref={listRef}
      role="presentation"
      style={{ position: "relative", height: layout.total, overflowAnchor: "none" }}
    >
      <div
        aria-hidden="true"
        role="presentation"
        style={{ height: window.offsetTop, contain: "layout size" }}
      />
      <div
        data-slot="virtual-window"
        role="presentation"
        style={{
          position: "sticky",
          top: inset,
          bottom: inset,
          height: window.height,
          display: "flex",
          flexDirection: "column",
          isolation: "isolate",
          willChange: "transform",
        }}
      >
        {mounted}
      </div>
    </div>
  );
}
