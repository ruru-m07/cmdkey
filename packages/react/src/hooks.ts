"use client";

"use client";

import { CommandStore, type CommandStoreOptions } from "@cmdkey/core";
import { useCallback, useEffect, useRef, useSyncExternalStore } from "react";

import { readSelection, type SelectionCache } from "./selection.js";

/**
 * Returns `store` unchanged when one is passed.
 *
 * An options object constructs one store. Cleanup waits one tick so React
 * Strict Mode's simulated unmount does not destroy the instance the remount
 * is about to reuse.
 */
export function useCommandStore(options?: CommandStore | CommandStoreOptions): CommandStore {
  const owned = useRef<boolean | null>(null);
  const store = useRef<CommandStore | null>(null);
  if (store.current == null) {
    owned.current = !(options instanceof CommandStore);
    store.current = options instanceof CommandStore ? options : new CommandStore(options);
  }
  const disposeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (disposeTimer.current != null) {
      clearTimeout(disposeTimer.current);
      disposeTimer.current = null;
    }
    const current = store.current;
    return () => {
      if (owned.current !== true || current == null) return;
      disposeTimer.current = setTimeout(() => {
        disposeTimer.current = null;
        current.destroy();
      }, 0);
    };
  }, []);

  // A store passed in is returned as given, so a changed argument is honored.
  return options instanceof CommandStore ? options : store.current;
}

export function useCommandSelector<Selected>(
  store: CommandStore,
  select: (store: CommandStore) => Selected,
  isEqual?: (left: Selected, right: Selected) => boolean,
): Selected {
  const selectRef = useRef(select);
  const equalRef = useRef(isEqual);
  selectRef.current = select;
  equalRef.current = isEqual;

  const cache = useRef<SelectionCache<Selected>>({ ready: false, value: undefined });
  const storeRef = useRef(store);
  if (storeRef.current !== store) {
    storeRef.current = store;
    cache.current = { ready: false, value: undefined };
  }

  const subscribe = useCallback((listener: () => void) => store.subscribe(listener), [store]);
  const getSnapshot = () =>
    readSelection(cache.current, selectRef.current(store), equalRef.current);

  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}
