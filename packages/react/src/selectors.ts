"use client";

import type {
  CandidateId,
  CmdKey,
  CmdKeyFrameSnapshot,
  CmdKeyResolvedItem,
  CmdKeySnapshot,
  CmdKeySurface,
} from "@cmdkey/core";
import { useCallback, useContext, useMemo, useRef, useSyncExternalStore } from "react";

import { CommandContext, type CommandContextValue, SurfaceContext } from "./context.js";

export function useCommandContext(): CommandContextValue {
  const context = useContext(CommandContext);
  if (!context) throw new Error("CmdKey primitives must be inside Command.Root.");
  return context;
}

export function useCmdKey<TContext = unknown, TData = unknown>(): CmdKey<TContext, TData> {
  return useCommandContext().flow as CmdKey<TContext, TData>;
}

interface LegacyCmdkeySnapshot<TData> extends CmdKeySnapshot<TData> {
  readonly current: CmdKeyFrameSnapshot<TData>;
  readonly main: readonly CmdKeyFrameSnapshot<TData>[];
}

interface LegacyCmdkeyBinding<TContext, TData> {
  readonly store: CmdKey<TContext, TData>;
  readonly snapshot: LegacyCmdkeySnapshot<TData>;
}

/** @deprecated Use `useCmdKey()` and `useCmdKeySelector()` instead. */
export function useCmdkey<TContext = unknown, TData = unknown>(): LegacyCmdkeyBinding<
  TContext,
  TData
> {
  const store = useCmdKey<TContext, TData>();
  const snapshot = useCmdKeySelector<CmdKeySnapshot<TData>, TContext, TData>((value) => value);
  return useMemo(
    () => ({
      store,
      snapshot: Object.freeze({
        ...snapshot,
        current: snapshot.mainFrame,
        main: snapshot.mainFrames,
      }),
    }),
    [snapshot, store],
  );
}

export function useCmdKeySelector<Selected, TContext = unknown, TData = unknown>(
  selector: (snapshot: CmdKeySnapshot<TData>) => Selected,
  suppliedFlow?: CmdKey<TContext, TData>,
  equal: (left: Selected, right: Selected) => boolean = Object.is,
): Selected {
  const context = useContext(CommandContext);
  const flow = suppliedFlow ?? (context?.flow as CmdKey<TContext, TData> | undefined);
  if (!flow) throw new Error("Supply a CmdKey instance or render inside Command.Root.");

  const selectorRef = useRef(selector);
  const equalRef = useRef(equal);
  selectorRef.current = selector;
  equalRef.current = equal;

  const cache = useMemo(() => {
    let initialized = false;
    let previousSnapshot: CmdKeySnapshot<TData>;
    let previousSelector: typeof selector;
    let previous: Selected;
    const select = (snapshot: CmdKeySnapshot<TData>): Selected => {
      const currentSelector = selectorRef.current;
      if (initialized && previousSnapshot === snapshot && previousSelector === currentSelector)
        return previous;
      const next = currentSelector(snapshot);
      previousSnapshot = snapshot;
      previousSelector = currentSelector;
      if (!initialized || !equalRef.current(previous, next)) previous = next;
      initialized = true;
      return previous;
    };
    return {
      client: () => select(flow.getSnapshot()),
      server: () => select(flow.getServerSnapshot()),
    };
  }, [flow]);
  const subscribe = useCallback((listener: () => void) => flow.subscribe(listener), [flow]);
  return useSyncExternalStore(subscribe, cache.client, cache.server);
}

export function frameFor<TData>(
  snapshot: CmdKeySnapshot<TData>,
  surface: CmdKeySurface,
): CmdKeyFrameSnapshot<TData> | null {
  return surface === "actions" ? snapshot.actionFrame : snapshot.mainFrame;
}

export function useSurface(surface?: CmdKeySurface): CmdKeySurface {
  const inheritedSurface = useContext(SurfaceContext);
  return surface ?? inheritedSurface;
}

export function useCommandFrame<TData = unknown>(
  surface?: CmdKeySurface,
): CmdKeyFrameSnapshot<TData> | null {
  const resolvedSurface = useSurface(surface);
  return useCmdKeySelector<CmdKeyFrameSnapshot<TData> | null, unknown, TData>((snapshot) =>
    frameFor(snapshot, resolvedSurface),
  );
}

/** Returns the active result for a surface, or `null` when the frame has no active row. */
export function useActiveItem<TData = unknown>(
  surface?: CmdKeySurface,
): CmdKeyResolvedItem<TData> | null {
  const resolvedSurface = useSurface(surface);
  return useCmdKeySelector<CmdKeyResolvedItem<TData> | null, unknown, TData>((snapshot) => {
    const frame = frameFor(snapshot, resolvedSurface);
    if (!frame?.activeId) return null;
    return frame.items.find((item) => item.candidateId === frame.activeId) ?? null;
  });
}

export interface ItemLookup<TData = unknown> {
  readonly item: CmdKeyResolvedItem<TData>;
  readonly index: number;
}

const itemIndexes = new WeakMap<object, ReadonlyMap<CandidateId, ItemLookup<unknown>>>();

export function indexItems<TData>(
  items: readonly CmdKeyResolvedItem<TData>[],
): ReadonlyMap<CandidateId, ItemLookup<TData>> {
  const cached = itemIndexes.get(items);
  if (cached) return cached as ReadonlyMap<CandidateId, ItemLookup<TData>>;
  const index = new Map<CandidateId, ItemLookup<TData>>();
  for (const [position, item] of items.entries())
    index.set(item.candidateId, { item, index: position });
  itemIndexes.set(items, index as ReadonlyMap<CandidateId, ItemLookup<unknown>>);
  return index;
}
