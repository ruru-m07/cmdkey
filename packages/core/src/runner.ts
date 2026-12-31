import type { CommandRun, Confirmation, Notice, Outcome, RunReport } from "./types.js";

const STAY: Outcome = { type: "stay" };

interface DestructiveConfirm {
  readonly kind: "destructive";
  readonly title: string;
  readonly run: CommandRun;
}

interface DiscardConfirm {
  readonly kind: "discard";
  readonly title: string;
  readonly accept: () => void;
}

type PendingConfirmation = DestructiveConfirm | DiscardConfirm;

export interface InvokeOptions {
  readonly title: string;
  readonly destructive?: boolean;
  readonly disabled?: boolean;
  /** Set when `confirm()` is continuing a destructive run. */
  readonly confirmed?: boolean;
}

/**
 * One invocation at a time, plus the confirmation sitting in front of it.
 *
 * A second `invoke` while a run is awaiting, or while a confirmation is open,
 * does not call the next body. Discard confirmation is a navigation callback,
 * not a command run.
 */
export class Runner {
  #pending = false;
  #confirmation: PendingConfirmation | null = null;
  #notice: Notice | null = null;

  get busy(): boolean {
    return this.#pending || this.#confirmation != null;
  }

  confirmation(): Confirmation | null {
    const pending = this.#confirmation;
    if (pending == null) return null;
    return { title: pending.title, kind: pending.kind };
  }

  notice(): Notice | null {
    return this.#notice;
  }

  clearNotice(): void {
    this.#notice = null;
  }

  async invoke(body: CommandRun | undefined, options: InvokeOptions): Promise<RunReport> {
    if (options.disabled === true || body == null) return report("disabled");
    if (this.#pending) return report("pending");
    if (this.#confirmation != null && options.confirmed !== true) return report("confirmation");
    if (options.destructive === true && options.confirmed !== true) {
      this.#confirmation = {
        kind: "destructive",
        title: `${options.title}?`,
        run: body,
      };
      return report("confirmation");
    }
    this.#notice = null;
    this.#pending = true;
    try {
      return { status: "success", outcome: normalizeOutcome(await body()) };
    } catch (error) {
      const message =
        error instanceof Error && error.message.length > 0 ? error.message : "The command failed";
      this.#notice = { message };
      return report("error");
    } finally {
      this.#pending = false;
    }
  }

  /** Returns whether the confirmation is now showing. */
  requestDiscard(accept: () => void): boolean {
    if (this.busy) return false;
    this.#confirmation = { kind: "discard", title: "Discard changes?", accept };
    return true;
  }

  /**
   * Continues the pending confirmation. Destructive work returns the outcome
   * the store still has to apply. Discard runs its navigation callback.
   */
  async confirm(): Promise<RunReport | null> {
    const pending = this.#confirmation;
    if (pending == null) return null;
    this.#confirmation = null;
    if (pending.kind === "discard") {
      pending.accept();
      return report("success");
    }
    return this.invoke(pending.run, { title: pending.title, confirmed: true });
  }

  /** Returns whether a confirmation was cleared. */
  cancel(): boolean {
    if (this.#confirmation == null) return false;
    this.#confirmation = null;
    return true;
  }

  destroy(): void {
    this.#pending = false;
    this.#confirmation = null;
    this.#notice = null;
  }
}

function report(status: RunReport["status"]): RunReport {
  return { status, outcome: STAY };
}

// biome-ignore lint/suspicious/noConfusingVoidType: callbacks may return nothing.
function normalizeOutcome(value: void | Outcome): Outcome {
  if (value == null) return STAY;
  if (
    value.type === "stay" ||
    value.type === "close" ||
    value.type === "pop" ||
    value.type === "push" ||
    value.type === "replace"
  ) {
    return value;
  }
  throw new TypeError("CommandStore.run: outcome is not valid");
}
