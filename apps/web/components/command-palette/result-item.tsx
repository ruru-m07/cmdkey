"use client";

import type { CommandItem, CommandStore } from "@cmdkey/react/store";
import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

interface ResultItemProps {
  readonly store: CommandStore;
  readonly item: CommandItem;
  readonly active: boolean;
  readonly first: boolean;
  readonly renderIcon?: (item: CommandItem) => ReactNode;
  readonly renderAccessory?: (item: CommandItem) => ReactNode;
}

export function ResultItem({
  store,
  item,
  active,
  first,
  renderIcon,
  renderAccessory,
}: ResultItemProps) {
  return (
    <div
      className={cn(
        "group flex min-h-10 touch-manipulation select-none items-center gap-2.5 rounded-md px-2.5 py-1.5 text-foreground",
        "data-disabled:cursor-not-allowed data-disabled:opacity-50 data-active:bg-input/70",
        "forced-colors:data-active:outline forced-colors:data-active:outline-1 [@media(pointer:coarse)]:min-h-11",
        first ? "scroll-mt-8" : "",
      )}
      data-active={active ? "" : undefined}
      data-disabled={item.disabled ? "" : undefined}
      data-item-id={item.id}
      id={`cmdkey-item-${item.id}`}
      onClick={() => {
        if (item.disabled) return;
        store.setActive(item.id);
        void store.run(item.id);
      }}
      onMouseMove={() => {
        if (item.disabled || active) return;
        store.setActive(item.id);
      }}
      onKeyDown={() => undefined}
      role="option"
      aria-selected={active}
      tabIndex={-1}
    >
      <span
        className={cn(
          "grid shrink-0 text-sm text-muted-foreground",
          "group-data-active:text-foreground",
        )}
        aria-hidden="true"
      >
        {renderIcon?.(item) ?? "⌘"}
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="truncate text-sm">{item.title}</span>
        {item.subtitle ? (
          <span className="truncate text-xs text-muted-foreground">{item.subtitle}</span>
        ) : null}
      </span>
      {renderAccessory?.(item)}
    </div>
  );
}
