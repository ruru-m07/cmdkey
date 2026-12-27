"use client";

import { useSyncExternalStore } from "react";

/** A tiny log the fake app shows, so a command that "does something" is visible on the page. */
export interface ActivityEntry {
  readonly id: number;
  readonly source: string;
  readonly message: string;
}

const EMPTY: readonly ActivityEntry[] = [];
const listeners = new Set<() => void>();
let entries: readonly ActivityEntry[] = EMPTY;
let nextId = 1;

export function logActivity(source: string, message: string): void {
  entries = [{ id: nextId, source, message }, ...entries].slice(0, 8);
  nextId += 1;
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useActivity(): readonly ActivityEntry[] {
  return useSyncExternalStore(
    subscribe,
    () => entries,
    () => EMPTY,
  );
}
