import type { RankingQueryPolicy, RankingScope, RankingStore } from "./ranking-types.js";

export type FieldValue = string | number | boolean | readonly string[];

export type Outcome =
  | { readonly type: "stay" }
  | { readonly type: "close" }
  | { readonly type: "pop" }
  | { readonly type: "push"; readonly page: PageInput; readonly target?: "main" | "actions" }
  | { readonly type: "replace"; readonly page: PageInput };

// biome-ignore lint/suspicious/noConfusingVoidType: callbacks may return nothing.
type CommandResult = void | Outcome;

/** `void` stays on the current page. Form submit receives the current values. */
export type CommandRun = (
  values?: Readonly<Record<string, FieldValue>>,
) => CommandResult | Promise<CommandResult>;

export type CommandAction =
  | {
      readonly type: "run";
      readonly id: string;
      readonly title: string;
      readonly shortcut?: string;
      readonly destructive?: boolean;
      readonly disabled?: boolean;
      readonly run: CommandRun;
    }
  | {
      readonly type: "submenu";
      readonly id: string;
      readonly title: string;
      readonly shortcut?: string;
      readonly disabled?: boolean;
      readonly actions: readonly CommandAction[];
    }
  | {
      readonly type: "view";
      readonly id: string;
      readonly title: string;
      readonly shortcut?: string;
      readonly disabled?: boolean;
      readonly page: PageInput;
    };

/** A command the app registers. Treated as immutable after `register`. */
export interface Command {
  readonly id: string;
  readonly title: string;
  readonly subtitle?: string;
  readonly keywords?: readonly string[];
  readonly aliases?: readonly string[];
  readonly section?: string;
  readonly shortcut?: string;
  readonly run?: CommandRun;
  readonly actions?: readonly CommandAction[];
  /** Asks before `run`. Confirm continues the same invocation. */
  readonly destructive?: boolean;
  /** `false` skips frecency for this command. */
  readonly personalize?: boolean;
  readonly disabled?: boolean;
}

export interface FormField {
  readonly id: string;
  readonly label: string;
  readonly type:
    | "text"
    | "password"
    | "email"
    | "textarea"
    | "number"
    | "checkbox"
    | "select"
    | "multi-select";
  readonly defaultValue?: FieldValue;
  readonly required?: boolean;
  readonly sensitive?: boolean;
  readonly options?: readonly { readonly value: string; readonly label: string }[];
  readonly validate?: (value: FieldValue) => string | undefined | Promise<string | undefined>;
}

export interface PageInput {
  readonly id: string;
  readonly kind: "list" | "detail" | "form" | "custom";
  readonly title: string;
  readonly description?: string;
  readonly renderKey?: string;
  readonly commands?: readonly Command[];
  readonly sourceIds?: readonly string[];
  readonly actions?: readonly CommandAction[];
  readonly fields?: readonly FormField[];
  /** Form submit. `type` is `"run"`. */
  readonly submit?: CommandAction;
}

/** A row of `list()` or `actions()`. Active is `activeId()`, so arrow keys can keep this object. */
export interface CommandItem {
  readonly id: string;
  readonly title: string;
  readonly subtitle?: string;
  readonly section?: string;
  readonly shortcut?: string;
  readonly disabled: boolean;
}

export interface CommandSection {
  readonly label: string;
  readonly items: readonly CommandItem[];
}

export interface CommandPage {
  readonly kind: "list" | "detail" | "form" | "custom";
  readonly title: string;
  readonly query: string;
  readonly canGoBack: boolean;
  readonly description?: string;
  readonly renderKey?: string;
}

export interface FormDraft {
  readonly fields: readonly FormField[];
  readonly values: Readonly<Record<string, FieldValue>>;
  readonly errors: Readonly<Record<string, string>>;
  readonly dirty: boolean;
  readonly submitting: boolean;
}

export interface Confirmation {
  readonly title: string;
  readonly kind: "destructive" | "discard";
}

export interface Notice {
  readonly message: string;
}

export interface FooterAction {
  readonly id: string;
  readonly title: string;
  readonly shortcut?: string;
  readonly role: "primary" | "shortcut" | "submit";
}

export interface Footer {
  readonly actions: readonly FooterAction[];
  /** The active command has a contextual action list. */
  readonly more: boolean;
}

export interface RunReport {
  readonly status: "success" | "pending" | "confirmation" | "error" | "disabled";
  readonly outcome: Outcome;
}

export interface SourceItem {
  readonly id: string;
  readonly title: string;
  readonly subtitle?: string;
  readonly keywords?: readonly string[];
  readonly section?: string;
  readonly shortcut?: string;
  readonly disabled?: boolean;
  readonly run?: CommandRun;
}

export interface SourceBatch {
  readonly operation: "replace" | "patch";
  readonly items: readonly SourceItem[];
  /** Patch only. Applied before the upserts. */
  readonly remove?: readonly string[];
  readonly done: boolean;
  readonly nextCursor?: string;
}

export interface SourceRequest {
  readonly query: string;
  readonly signal: AbortSignal;
  readonly cursor?: string;
}

export interface CommandSource {
  readonly id: string;
  readonly debounceMs?: number;
  readonly minQueryLength?: number;
  readonly limit?: number;
  readonly search: (
    request: SourceRequest,
  ) => SourceBatch | Promise<SourceBatch> | AsyncIterable<SourceBatch>;
}

export type ListState = "ready" | "loading" | "empty" | "error";

/**
 * Where the active row goes. `next` and `previous` wrap at the ends. The rest clamp:
 * `forward` and `backward` jump {@link JUMP_STEP} rows, and the section moves land on the
 * first row of the next or previous section (the first or last row when there is none).
 */
export type MoveDirection =
  | "next"
  | "previous"
  | "first"
  | "last"
  | "forward"
  | "backward"
  | "nextSection"
  | "previousSection";

/** How many rows `forward` and `backward` move. */
export const JUMP_STEP = 5;

export type OpenState = "open" | "closed";

export interface CommandKey {
  readonly key: string;
  readonly metaKey?: boolean;
  readonly ctrlKey?: boolean;
  readonly altKey?: boolean;
  readonly shiftKey?: boolean;
}

export interface CommandStoreOptions {
  /** Ranking surface. Defaults to "commands". */
  readonly id?: string;
  /** Root page title. Defaults to "Commands". */
  readonly title?: string;
  readonly commands?: readonly Command[];
  /** Learned ranking. The default is an in-memory store that shares `now`. */
  readonly ranking?: RankingStore;
  /**
   * How queries are keyed for learning. The default is `plain` for the built-in
   * memory store, the store's own `getQueryPolicy` when it has one, and `none`
   * otherwise. `none` learns overall use only.
   */
  readonly queryPolicy?:
    | RankingQueryPolicy
    | ((scope: RankingScope) => Promise<RankingQueryPolicy>);
  /** Clock for ranking. Defaults to `Date.now`. */
  readonly now?: () => number;
}

export type Dispose = () => void;
