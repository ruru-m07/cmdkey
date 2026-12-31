import { copyCommand } from "./copy.js";
import type { Command, CommandSource, SourceBatch, SourceItem } from "./types.js";

const EMPTY: readonly Command[] = Object.freeze([]);

interface Attempt {
  readonly source: CommandSource;
  generation: number;
  readonly items: Map<string, Command>;
  cached: readonly Command[];
  status: "idle" | "loading" | "ready" | "error";
  nextCursor?: string;
  controller?: AbortController;
  timer?: ReturnType<typeof setTimeout>;
}

/**
 * One in-flight search per source.
 *
 * A newer query bumps the generation and aborts the previous signal. A batch
 * that resolves afterwards is ignored, so it cannot replace the newer result.
 * Items already on screen stay while the next attempt is loading.
 */
export class Sources {
  readonly #onChange: () => void;
  readonly #attempts = new Map<string, Attempt>();
  #order: string[] = [];
  #cache: {
    readonly parts: readonly (readonly Command[])[];
    readonly merged: readonly Command[];
  } | null = null;

  constructor(onChange: () => void) {
    this.#onChange = onChange;
  }

  add(source: CommandSource): () => boolean {
    const previous = this.#attempts.get(source.id);
    if (previous != null) this.#stop(previous);
    const attempt = this.#create(source);
    this.#attempts.set(source.id, attempt);
    if (!this.#order.includes(source.id)) this.#order.push(source.id);
    this.#cache = null;
    return () => {
      if (this.#attempts.get(source.id) !== attempt) return false;
      this.#stop(attempt);
      this.#attempts.delete(source.id);
      this.#order = this.#order.filter((id) => id !== source.id);
      this.#cache = null;
      return true;
    };
  }

  /**
   * Restarts the sources selected by this page. `null` means every source.
   * Returns after synchronous batches have been applied.
   */
  restart(query: string, sourceIds: readonly string[] | null): void {
    let changed = false;
    const selected = new Set(sourceIds ?? this.#order);
    for (const id of this.#order) {
      const attempt = this.#attempts.get(id);
      if (attempt == null) continue;
      if (!selected.has(id)) {
        changed = this.#idle(attempt) || changed;
        continue;
      }
      changed = this.#schedule(attempt, query) || changed;
    }
    if (changed) this.#onChange();
  }

  loadMore(query: string, sourceIds: readonly string[] | null): void {
    let changed = false;
    for (const attempt of this.#selected(sourceIds)) {
      const cursor = attempt.nextCursor;
      if (cursor == null || (attempt.status !== "ready" && attempt.status !== "error")) continue;
      changed = true;
      attempt.status = "loading";
      this.#start(attempt, query, cursor);
    }
    if (changed) this.#onChange();
  }

  /** `null` selects every registered source. */
  commands(sourceIds: readonly string[] | null): readonly Command[] {
    const parts = this.#selected(sourceIds).map((attempt) => attempt.cached);
    if (parts.every((part) => part.length === 0)) return EMPTY;
    const cache = this.#cache;
    if (cache != null && sameParts(cache.parts, parts)) return cache.merged;
    const merged = parts.flat();
    this.#cache = { parts, merged };
    return merged;
  }

  /** True while a selected source reports a next page and is not mid-request. */
  hasMore(sourceIds: readonly string[] | null): boolean {
    return this.#selected(sourceIds).some(
      (attempt) => attempt.nextCursor != null && attempt.status !== "loading",
    );
  }

  /** Loading wins over error, so a retry does not keep the failed state on screen. */
  summary(sourceIds: readonly string[] | null): "idle" | "loading" | "ready" | "error" {
    const selected = this.#selected(sourceIds);
    if (selected.some((attempt) => attempt.status === "loading")) return "loading";
    if (selected.some((attempt) => attempt.status === "error")) return "error";
    if (selected.some((attempt) => attempt.status === "ready")) return "ready";
    return "idle";
  }

  destroy(): void {
    for (const attempt of this.#attempts.values()) this.#stop(attempt);
    this.#attempts.clear();
    this.#order = [];
    this.#cache = null;
  }

  #create(source: CommandSource): Attempt {
    return {
      source: {
        id: source.id,
        debounceMs: source.debounceMs,
        minQueryLength: source.minQueryLength,
        limit: source.limit,
        search: source.search,
      },
      generation: 0,
      items: new Map(),
      cached: EMPTY,
      status: "idle",
    };
  }

  #selected(sourceIds: readonly string[] | null): Attempt[] {
    const ids = sourceIds ?? this.#order;
    const selected: Attempt[] = [];
    for (const id of ids) {
      const attempt = this.#attempts.get(id);
      if (attempt != null) selected.push(attempt);
    }
    return selected;
  }

  #idle(attempt: Attempt): boolean {
    const hadItems = attempt.items.size > 0;
    const wasBusy = attempt.status !== "idle";
    this.#stop(attempt);
    attempt.generation += 1;
    attempt.items.clear();
    attempt.cached = EMPTY;
    attempt.status = "idle";
    attempt.nextCursor = undefined;
    this.#cache = null;
    return hadItems || wasBusy;
  }

  /** Returns whether the visible status or the items changed. */
  #schedule(attempt: Attempt, query: string): boolean {
    this.#stop(attempt);
    attempt.generation += 1;
    const generation = attempt.generation;
    if (query.length < (attempt.source.minQueryLength ?? 0)) return this.#idle(attempt);
    const wasLoading = attempt.status === "loading";
    attempt.status = "loading";
    attempt.nextCursor = undefined;
    const delay = Math.max(0, attempt.source.debounceMs ?? 0);
    const start = () => {
      if (attempt.generation !== generation) return;
      this.#start(attempt, query);
    };
    if (delay > 0) {
      attempt.timer = setTimeout(() => {
        attempt.timer = undefined;
        start();
      }, delay);
    } else {
      start();
    }
    return !wasLoading;
  }

  #start(attempt: Attempt, query: string, cursor?: string): void {
    const generation = attempt.generation;
    const controller = new AbortController();
    attempt.controller = controller;
    let result: ReturnType<CommandSource["search"]>;
    try {
      result = attempt.source.search({ query, signal: controller.signal, cursor });
    } catch {
      if (this.#current(attempt, generation, controller)) this.#fail(attempt);
      return;
    }
    if (isAsyncIterable(result)) {
      void this.#readIterable(attempt, generation, controller, result, cursor != null);
      return;
    }
    if (isPromise(result)) {
      void this.#readPromise(attempt, generation, controller, result, cursor != null);
      return;
    }
    this.#takeBatch(attempt, generation, controller, result, cursor != null);
  }

  async #readIterable(
    attempt: Attempt,
    generation: number,
    controller: AbortController,
    batches: AsyncIterable<SourceBatch>,
    paginated: boolean,
  ): Promise<void> {
    try {
      let finished = false;
      for await (const batch of batches) {
        if (!this.#current(attempt, generation, controller)) return;
        finished = batch.done === true;
        if (!this.#apply(attempt, batch, paginated)) return;
      }
      if (!finished && this.#current(attempt, generation, controller)) this.#complete(attempt);
    } catch {
      if (this.#current(attempt, generation, controller)) this.#fail(attempt);
    } finally {
      if (attempt.controller === controller) attempt.controller = undefined;
    }
  }

  async #readPromise(
    attempt: Attempt,
    generation: number,
    controller: AbortController,
    pending: Promise<SourceBatch>,
    paginated: boolean,
  ): Promise<void> {
    try {
      const batch = await pending;
      this.#takeBatch(attempt, generation, controller, batch, paginated);
    } catch {
      if (this.#current(attempt, generation, controller)) this.#fail(attempt);
    } finally {
      if (attempt.controller === controller) attempt.controller = undefined;
    }
  }

  #takeBatch(
    attempt: Attempt,
    generation: number,
    controller: AbortController,
    batch: SourceBatch,
    paginated: boolean,
  ): void {
    if (!this.#current(attempt, generation, controller)) return;
    if (batch.done !== true) {
      this.#fail(attempt);
      return;
    }
    this.#apply(attempt, batch, paginated);
    if (attempt.controller === controller) attempt.controller = undefined;
  }

  /** Returns whether the attempt should keep reading. */
  #apply(attempt: Attempt, batch: SourceBatch, paginated: boolean): boolean {
    if (paginated && batch.operation === "replace") {
      this.#fail(attempt);
      return false;
    }
    const next =
      batch.operation === "replace" ? new Map<string, Command>() : new Map(attempt.items);
    if (batch.operation === "patch") {
      for (const id of batch.remove ?? []) next.delete(publicId(attempt.source.id, id));
    }
    for (const item of batch.items) {
      const command = commandFromItem(attempt.source.id, item);
      next.set(command.id, command);
    }
    const limit = attempt.source.limit;
    attempt.items.clear();
    const entries = limit == null ? [...next] : [...next].slice(0, Math.max(0, limit));
    for (const [id, command] of entries) attempt.items.set(id, command);
    attempt.cached = attempt.items.size === 0 ? EMPTY : [...attempt.items.values()];
    this.#cache = null;
    if (batch.done === true) {
      attempt.status = "ready";
      attempt.nextCursor = batch.nextCursor;
    } else {
      attempt.status = "loading";
      attempt.nextCursor = undefined;
    }
    this.#onChange();
    return batch.done !== true;
  }

  #complete(attempt: Attempt): void {
    attempt.status = "ready";
    attempt.nextCursor = undefined;
    this.#onChange();
  }

  #fail(attempt: Attempt): void {
    attempt.status = "error";
    this.#onChange();
  }

  #current(attempt: Attempt, generation: number, controller: AbortController): boolean {
    return (
      attempt.generation === generation &&
      attempt.controller === controller &&
      !controller.signal.aborted
    );
  }

  #stop(attempt: Attempt): void {
    if (attempt.timer != null) clearTimeout(attempt.timer);
    attempt.timer = undefined;
    attempt.controller?.abort();
    attempt.controller = undefined;
  }
}

function publicId(sourceId: string, id: string): string {
  return `${sourceId}/${id}`;
}

function commandFromItem(sourceId: string, item: SourceItem): Command {
  return copyCommand({
    id: publicId(sourceId, item.id),
    title: item.title,
    subtitle: item.subtitle,
    keywords: item.keywords,
    section: item.section,
    shortcut: item.shortcut,
    disabled: item.disabled,
    run: item.run,
  });
}

function isPromise(value: object): value is Promise<SourceBatch> {
  return typeof (value as { then?: unknown }).then === "function";
}

function isAsyncIterable(value: object): value is AsyncIterable<SourceBatch> {
  return Symbol.asyncIterator in value;
}

function sameParts(
  left: readonly (readonly Command[])[],
  right: readonly (readonly Command[])[],
): boolean {
  if (left.length !== right.length) return false;
  return left.every((part, index) => part === right[index]);
}
