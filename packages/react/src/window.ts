"use client";

import { type RefObject, useCallback, useEffect, useMemo, useRef, useState } from "react";

/** Browsers cap an element's height near 16M px (Firefox) and 33M (Chromium). Stay far below. */
export const MAX_LIST_HEIGHT = 8_000_000;

const DEFAULT_OVERSCAN = 10;
const FALLBACK_VIEWPORT = 480;
const MARGIN = 4;
const SCROLL_IDLE_MS = 120;

/** Where every row starts, so a scroll position maps to a row by binary search. */
export interface RowLayout {
  readonly count: number;
  readonly total: number;
  /** `offsets[i]` is the top of row `i`. `offsets[count]` is the total height. */
  readonly offsets: Float64Array;
}

/** The slice of rows to mount, and where it sits. `end` is exclusive. */
export interface RowWindow {
  readonly start: number;
  readonly end: number;
  readonly offsetTop: number;
  readonly height: number;
}

export function createRowLayout(count: number, heightAt: (index: number) => number): RowLayout {
  const offsets = new Float64Array(count + 1);
  for (let index = 0; index < count; index++) {
    offsets[index + 1] = (offsets[index] as number) + heightAt(index);
  }
  return { count, total: offsets[count] as number, offsets };
}

/** The row that contains `y`, clamped to the list. */
export function rowAtOffset(layout: RowLayout, y: number): number {
  const { offsets, count } = layout;
  if (count === 0) return -1;
  let low = 0;
  let high = count - 1;
  while (low < high) {
    const middle = (low + high + 1) >>> 1;
    if ((offsets[middle] as number) <= y) low = middle;
    else high = middle - 1;
  }
  return low;
}

/**
 * The rows to mount for a scroll position: the visible rows, and `overscan` more each side.
 * Pure, so it is the same on the server, in a test and in a scroll handler.
 */
export function computeWindow(
  layout: RowLayout,
  scrollTop: number,
  viewportHeight: number,
  overscan = DEFAULT_OVERSCAN,
): RowWindow {
  if (layout.count === 0) return { start: 0, end: 0, offsetTop: 0, height: 0 };
  const top = Math.max(0, Math.min(scrollTop, layout.total));
  const first = rowAtOffset(layout, top);
  const last = rowAtOffset(layout, Math.max(top, top + viewportHeight - 1));
  const start = Math.max(0, first - overscan);
  const end = Math.min(layout.count, last + 1 + overscan);
  const offsetTop = layout.offsets[start] as number;
  return { start, end, offsetTop, height: (layout.offsets[end] as number) - offsetTop };
}

/**
 * The sticky inset that keeps a window pinned over the viewport. The window is taller than
 * the viewport (it carries the overscan), so a negative inset lets it hang past both edges.
 * When a fast scroll outruns React, the browser pins the old window to the edge being
 * scrolled toward on the compositor, with no JavaScript. The view shows stale rows for a
 * frame or two and is never blank.
 */
export function stickyInset(windowHeight: number, viewportHeight: number): number {
  return Math.min(0, viewportHeight - windowHeight);
}

export interface VirtualWindowOptions {
  /** The scrolling element. */
  readonly scrollRef: RefObject<HTMLElement | null> | null | undefined;
  /** The element that is `layout.total` tall and holds the window. */
  readonly listRef: RefObject<HTMLElement | null>;
  readonly layout: RowLayout;
  /** Rows mounted beyond the viewport on each side. Default 10. */
  readonly overscan?: number;
}

export interface VirtualWindow {
  readonly window: RowWindow;
  readonly viewportHeight: number;
  /** The top and bottom `sticky` inset for the window element. */
  readonly inset: number;
  /**
   * Scrolls row `index` just into view, flush at either end of the list. Pass `from` to
   * bring a run of rows `from` to `index` into view, such as a row and its group label. The
   * row at `index` always wins when the run is taller than the viewport.
   */
  scrollToIndex(index: number, from?: number): void;
}

interface WindowState {
  readonly start: number;
  readonly end: number;
  readonly viewportHeight: number;
}

/**
 * Windows a list of rows in a native scroll container. Scrolling stays native, so the
 * scrollbar, momentum and accessibility are the browser's. Render `layout.total` px of height,
 * a spacer of `window.offsetTop`, then a `position: sticky` element of `window.height` with
 * `top` and `bottom` set to `inset`, holding rows `start` to `end`.
 */
export function useVirtualWindow({
  scrollRef,
  listRef,
  layout,
  overscan = DEFAULT_OVERSCAN,
}: VirtualWindowOptions): VirtualWindow {
  const [state, setState] = useState<WindowState>(() => {
    const initial = computeWindow(layout, 0, FALLBACK_VIEWPORT, overscan);
    return { start: initial.start, end: initial.end, viewportHeight: FALLBACK_VIEWPORT };
  });
  const layoutRef = useRef(layout);
  layoutRef.current = layout;

  const read = useCallback((): { scrollTop: number; viewportHeight: number } | null => {
    const scroller = scrollRef?.current;
    const list = listRef.current;
    if (scroller == null || list == null) return null;
    // The list may sit below other content in the scroller.
    const listTop =
      list.getBoundingClientRect().top - scroller.getBoundingClientRect().top + scroller.scrollTop;
    return {
      scrollTop: scroller.scrollTop - listTop,
      viewportHeight: scroller.clientHeight || FALLBACK_VIEWPORT,
    };
  }, [scrollRef, listRef]);

  const update = useCallback(() => {
    const measured = read();
    if (measured == null) return;
    const next = computeWindow(
      layoutRef.current,
      measured.scrollTop,
      measured.viewportHeight,
      overscan,
    );
    setState((previous) =>
      previous.start === next.start &&
      previous.end === next.end &&
      previous.viewportHeight === measured.viewportHeight
        ? previous
        : { start: next.start, end: next.end, viewportHeight: measured.viewportHeight },
    );
  }, [read, overscan]);

  // A new layout (the list changed) needs a fresh window at the current scroll position.
  // biome-ignore lint/correctness/useExhaustiveDependencies: `layout` is the trigger.
  useEffect(update, [layout, update]);

  useEffect(() => {
    const scroller = scrollRef?.current;
    if (scroller == null) return;
    let idle: ReturnType<typeof setTimeout> | undefined;
    const onScroll = () => {
      // Hover and clicks during a flick only cost style recalculation.
      const list = listRef.current;
      if (list != null) list.style.pointerEvents = "none";
      clearTimeout(idle);
      idle = setTimeout(() => {
        if (listRef.current != null) listRef.current.style.pointerEvents = "";
      }, SCROLL_IDLE_MS);
      update();
    };
    update();
    scroller.addEventListener("scroll", onScroll, { passive: true });
    const observer =
      typeof ResizeObserver === "undefined" ? undefined : new ResizeObserver(() => update());
    observer?.observe(scroller);
    return () => {
      clearTimeout(idle);
      scroller.removeEventListener("scroll", onScroll);
      observer?.disconnect();
    };
  }, [scrollRef, listRef, update]);

  const scrollToIndex = useCallback(
    (index: number, from: number = index) => {
      const scroller = scrollRef?.current;
      const current = layoutRef.current;
      const measured = read();
      if (scroller == null || measured == null || index < 0 || index >= current.count) return;
      const lead = from >= 0 && from < index ? from : index;
      const top = current.offsets[lead] as number;
      const bottom = current.offsets[index + 1] as number;
      const { scrollTop, viewportHeight } = measured;
      let target = scrollTop;
      if (index === 0) target = 0;
      else if (index === current.count - 1) target = current.total - viewportHeight;
      else if (bottom + MARGIN > scrollTop + viewportHeight) {
        // Moving down: the row's bottom edge decides, and the lead rides along if it fits.
        target = bottom + MARGIN - viewportHeight;
      } else if (top - MARGIN < scrollTop) target = top - MARGIN;
      if (target === scrollTop) return;
      scroller.scrollTop += target - scrollTop;
      update();
    },
    [scrollRef, read, update],
  );

  return useMemo(() => {
    // Clamp to the current layout: a stale state can outlive a shrinking list for a render.
    const end = Math.min(state.end, layout.count);
    const start = Math.min(state.start, end);
    const offsetTop = layout.offsets[start] as number;
    const height = (layout.offsets[end] as number) - offsetTop;
    return {
      window: { start, end, offsetTop, height },
      viewportHeight: state.viewportHeight,
      inset: stickyInset(height, state.viewportHeight),
      scrollToIndex,
    };
  }, [state, layout, scrollToIndex]);
}
