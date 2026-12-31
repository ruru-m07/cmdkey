import type { Dispose } from "./types.js";

/**
 * Listener set with batching. Edits inside `batch` notify once, after the
 * outermost batch returns, and only if something called `touch`.
 */
export class Emitter {
  readonly #listeners = new Set<() => void>();
  #depth = 0;
  #dirty = false;

  subscribe(listener: () => void): Dispose {
    this.#listeners.add(listener);
    return () => {
      this.#listeners.delete(listener);
    };
  }

  /** A thrown `fn` still notifies, then the error propagates, so listeners see edits that landed. */
  batch(fn: () => void): void {
    this.#depth += 1;
    try {
      fn();
    } finally {
      this.#depth -= 1;
      this.#flush();
    }
  }

  touch(): void {
    this.#dirty = true;
    this.#flush();
  }

  clear(): void {
    this.#listeners.clear();
  }

  #flush(): void {
    if (this.#depth !== 0 || !this.#dirty) return;
    this.#dirty = false;
    const listeners = [...this.#listeners];
    let error: unknown;
    for (const listener of listeners) {
      try {
        listener();
      } catch (caught) {
        error ??= caught;
      }
    }
    if (error != null) throw error;
  }
}
