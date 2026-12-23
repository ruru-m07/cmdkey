import type {
  RankExplanation,
  RankingQueryPolicy,
  RankingResetSelector,
  RankingScope,
  RankingStore,
} from "../ranking-types.js";
import type {
  CmdKeyCommandDefinition,
  CmdKeyExtensionDefinition,
  CmdKeyFieldValue,
  CmdKeyResultSource,
  CmdKeyViewDefinition,
} from "./definitions.js";
import type {
  CandidateId,
  CmdKeyClock,
  CmdKeyContextStore,
  CmdKeySurface,
  CmdKeySurfaceAddress,
} from "./primitives.js";
import type { CmdKeyFrameSnapshot, CmdKeySnapshot } from "./snapshots.js";

export interface CmdKeyDomEffect {
  readonly id: number;
  readonly revision: number;
  readonly type: "focus" | "scroll" | "announce" | "restore";
  readonly frameId?: string;
  readonly target?: "input" | "form" | "confirmation";
  readonly fieldId?: string;
  readonly message?: string;
}

export interface CmdKeyDiagnosticEvent {
  readonly type: string;
  readonly id?: string;
  readonly message?: string;
  readonly time: number;
}

export interface CmdKeyInvokeOptions {
  /** Required for UI navigation outcomes. Omission invokes application work only. */
  readonly address?: CmdKeySurfaceAddress;
  readonly candidateId?: CandidateId;
  readonly actionId?: string;
}

export interface CmdKeyExecutionResult {
  readonly id: string;
  readonly status: "success" | "error" | "aborted" | "disabled" | "confirmation";
  readonly error?: string;
}

export type CmdKeyEvent =
  | { readonly type: "OPEN" }
  | { readonly type: "CLOSE" }
  | {
      readonly type: "INPUT_CHANGED";
      readonly value: string;
      readonly phase?: "composing" | "committed";
      readonly address?: CmdKeySurfaceAddress;
    }
  | {
      readonly type: "MOVE_ACTIVE";
      readonly direction: "next" | "previous" | "first" | "last";
      readonly address?: CmdKeySurfaceAddress;
    }
  | {
      readonly type: "SET_ACTIVE";
      readonly candidateId: CandidateId;
      readonly address?: CmdKeySurfaceAddress;
    }
  | {
      readonly type: "OPEN_ACTIONS";
      readonly candidateId?: CandidateId;
      readonly address?: CmdKeySurfaceAddress;
    }
  | { readonly type: "CLOSE_ACTIONS" }
  | { readonly type: "POP_VIEW"; readonly surface?: CmdKeySurface }
  | { readonly type: "INVOKE"; readonly options?: CmdKeyInvokeOptions };

export interface CmdKeyOptions<TContext = Record<string, never>, TData = unknown> {
  readonly id?: string;
  readonly context?: TContext | CmdKeyContextStore<TContext>;
  /** Initial state used during construction without firing change callbacks. */
  readonly initialOpen?: boolean;
  /** Initial query for the root frame, including the server snapshot. */
  readonly initialQuery?: string;
  readonly root?: CmdKeyViewDefinition<TContext, TData>;
  readonly commands?: readonly CmdKeyCommandDefinition<TContext, TData>[];
  readonly sources?: readonly CmdKeyResultSource<TContext, TData>[];
  readonly clock?: CmdKeyClock;
  readonly ranking?: {
    readonly store?: RankingStore;
    readonly scope: RankingScope;
    readonly queryPolicy?:
      | RankingQueryPolicy
      | ((scope: RankingScope) => Promise<RankingQueryPolicy>);
  };
  readonly onDiagnostic?: (event: CmdKeyDiagnosticEvent) => void;
  readonly onOpenChange?: (open: boolean) => void;
  readonly controlledOpen?: boolean;
  readonly onQueryChange?: (query: string, address: CmdKeySurfaceAddress) => void;
  readonly controlledQuery?: boolean;
}

export interface CmdKey<TContext = unknown, TData = unknown> {
  readonly id: string;
  getSnapshot(): CmdKeySnapshot<TData>;
  getServerSnapshot(): CmdKeySnapshot<TData>;
  subscribe(listener: () => void): () => void;
  onEvent(listener: (event: CmdKeyDiagnosticEvent) => void): () => void;
  getContext(): TContext;
  setContext(context: TContext): void;
  registerExtension(extension: CmdKeyExtensionDefinition<TContext, TData>): () => void;
  registerCommand(command: CmdKeyCommandDefinition<TContext, TData>): () => void;
  registerSource(source: CmdKeyResultSource<TContext, TData>): () => void;
  open(): void;
  close(): void;
  setOpen(open: boolean): void;
  setQuery(query: string, address?: CmdKeySurfaceAddress, composing?: boolean): void;
  syncQuery(query: string, address?: CmdKeySurfaceAddress): void;
  moveActive(
    direction: "next" | "previous" | "first" | "last",
    address?: CmdKeySurfaceAddress,
  ): void;
  setActive(id: CandidateId, address?: CmdKeySurfaceAddress): void;
  toggleSelected(id: CandidateId, address?: CmdKeySurfaceAddress): void;
  openActions(id?: CandidateId, address?: CmdKeySurfaceAddress): void;
  closeActions(): void;
  push(view: CmdKeyViewDefinition<TContext, TData>, surface?: CmdKeySurface): void;
  replace(view: CmdKeyViewDefinition<TContext, TData>, surface?: CmdKeySurface): void;
  pop(surface?: CmdKeySurface): void;
  resetToRoot(): void;
  escape(): void;
  invoke(options?: CmdKeyInvokeOptions): Promise<CmdKeyExecutionResult>;
  /** Resolves with the confirmed execution, or undefined when no confirmation is pending. */
  confirm(): Promise<CmdKeyExecutionResult | undefined>;
  cancelConfirmation(): void;
  loadMore(sourceId: string, address?: CmdKeySurfaceAddress): Promise<void>;
  refresh(address?: CmdKeySurfaceAddress): void;
  setScrollAnchor(
    anchor: CmdKeyFrameSnapshot<TData>["scrollAnchor"],
    address?: CmdKeySurfaceAddress,
  ): void;
  setField(fieldId: string, value: CmdKeyFieldValue, address?: CmdKeySurfaceAddress): void;
  submitForm(address?: CmdKeySurfaceAddress): Promise<CmdKeyExecutionResult>;
  getSafeDraft(address?: CmdKeySurfaceAddress): Readonly<Record<string, CmdKeyFieldValue>>;
  restoreDraft(
    values: Readonly<Record<string, CmdKeyFieldValue>>,
    address?: CmdKeySurfaceAddress,
  ): void;
  explainRanking(address?: CmdKeySurfaceAddress): readonly RankExplanation[];
  resetRanking(selector?: RankingResetSelector): Promise<void>;
  getDomEffects(): readonly CmdKeyDomEffect[];
  acknowledgeDomEffects(ids: readonly number[]): void;
  send(event: CmdKeyEvent): void;
  destroy(): void;
}

/** @deprecated Use {@link CmdKeyDomEffect}. */
export type DomEffect = CmdKeyDomEffect;
/** @deprecated Use {@link CmdKeyDiagnosticEvent}. */
export type DiagnosticEvent = CmdKeyDiagnosticEvent;
/** @deprecated Use {@link CmdKeyInvokeOptions}. */
export type InvokeOptions = CmdKeyInvokeOptions;
/** @deprecated Use {@link CmdKeyExecutionResult}. */
export type ExecutionResult = CmdKeyExecutionResult;
