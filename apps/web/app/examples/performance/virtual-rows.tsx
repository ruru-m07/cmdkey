"use client";

import type { CommandItem } from "@cmdkey/react/store";
import { useScrollViewport } from "@cmdkey/ui";
import { type ReactNode, useCallback, useLayoutEffect, useState } from "react";

export const ROW_HEIGHT = 40;
const OVERSCAN = 6;

/** A style object that never changes, so memoized rows stay memoized. */
const ROW_STYLE = { height: ROW_HEIGHT, minHeight: ROW_HEIGHT } as const;

interface VirtualRowsProps {
  readonly items: readonly CommandItem[];
  readonly activeId: string | null;
  readonly row: (
    item: CommandItem,
    props: { "aria-posinset": number; "aria-setsize": number; style: typeof ROW_STYLE },
  ) => ReactNode;
}

/**
 * Renders only the rows in view, plus a few more each side, between two spacers that keep the
 * scroll height. Rows are a fixed height. `@cmdkey/ui` hands over the scrolling viewport
 * (`useScrollViewport`), and each row says where it sits with `aria-posinset` and
 * `aria-setsize`, so assistive tech still reads "3 of 10,000".
 */
export function VirtualRows({ items, activeId, row }: VirtualRowsProps) {
  const viewport = useScrollViewport();
  const [range, setRange] = useState({ start: 0, end: 24 });
  const total = items.length;

  const measure = useCallback(() => {
    const element = viewport?.current;
    if (element == null) return;
    const start = Math.max(0, Math.floor(element.scrollTop / ROW_HEIGHT) - OVERSCAN);
    const end = Math.min(
      total,
      Math.ceil((element.scrollTop + element.clientHeight) / ROW_HEIGHT) + OVERSCAN,
    );
    setRange((previous) =>
      previous.start === start && previous.end === end ? previous : { start, end },
    );
  }, [viewport, total]);

  useLayoutEffect(() => {
    const element = viewport?.current;
    if (element == null) return;
    measure();
    element.addEventListener("scroll", measure, { passive: true });
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => {
      element.removeEventListener("scroll", measure);
      observer.disconnect();
    };
  }, [viewport, measure]);

  // The active row may not be rendered yet. Bring its slot into view first; the window follows.
  useLayoutEffect(() => {
    const element = viewport?.current;
    const index = items.findIndex((item) => item.id === activeId);
    if (element == null || index < 0) return;
    const top = index * ROW_HEIGHT;
    if (top < element.scrollTop) element.scrollTop = top;
    else if (top + ROW_HEIGHT > element.scrollTop + element.clientHeight) {
      element.scrollTop = top + ROW_HEIGHT - element.clientHeight;
    }
    measure();
  }, [viewport, items, activeId, measure]);

  const end = Math.min(range.end, total);
  const start = Math.min(range.start, end);
  return (
    <>
      <div aria-hidden="true" role="presentation" style={{ height: start * ROW_HEIGHT }} />
      {items.slice(start, end).map((item, offset) =>
        row(item, {
          "aria-posinset": start + offset + 1,
          "aria-setsize": total,
          style: ROW_STYLE,
        }),
      )}
      <div aria-hidden="true" role="presentation" style={{ height: (total - end) * ROW_HEIGHT }} />
    </>
  );
}
