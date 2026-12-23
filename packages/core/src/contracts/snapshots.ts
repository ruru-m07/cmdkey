import type { CmdKeyFieldValue, CmdKeyFormField, CmdKeyRendererDescriptor } from "./definitions.js";
import type { CandidateId, CmdKeyKeybinding, CmdKeySurface } from "./primitives.js";

type WithoutValidator<TField> = TField extends unknown ? Omit<TField, "validate"> : never;

export type CmdKeyFormFieldSnapshot = WithoutValidator<CmdKeyFormField>;

export interface CmdKeyFormSubmitSnapshot {
  readonly id: string;
  readonly title: string;
}

export interface CmdKeyViewSnapshot {
  readonly id: string;
  readonly type: "list" | "detail" | "form" | "custom";
  readonly title: string;
  readonly description?: string;
  readonly renderer?: CmdKeyRendererDescriptor;
  readonly selectionMode: "none" | "single" | "multiple";
  readonly fields: readonly CmdKeyFormFieldSnapshot[];
  readonly submit?: CmdKeyFormSubmitSnapshot;
}

export interface CmdKeyActionSnapshot {
  readonly id: string;
  readonly title: string;
  readonly icon?: string;
  readonly subtitle?: string;
  readonly shortcut?: CmdKeyKeybinding;
  readonly section?: string;
  readonly destructive: boolean;
  readonly disabled: boolean;
  readonly disabledReason?: string;
  readonly priority: "primary" | "secondary" | "auxiliary";
  readonly hasChildren: boolean;
}

export interface CmdKeyResolvedItem<TData = unknown> {
  readonly candidateId: CandidateId;
  readonly id: string;
  readonly sourceId: string;
  readonly title: string;
  readonly subtitle?: string;
  readonly keywords?: readonly string[];
  readonly aliases?: readonly string[];
  readonly section?: string;
  readonly data?: TData;
  readonly providerRank?: number;
  readonly favorite?: number;
  readonly contextTier?: number;
  readonly allowFallback?: boolean;
  readonly personalize?: boolean;
  readonly sourcePriority: number;
  readonly disabled: boolean;
  readonly disabledReason?: string;
  readonly actions: readonly CmdKeyActionSnapshot[];
}

export interface CmdKeySourceSnapshot {
  readonly id: string;
  readonly status: "idle" | "loading" | "success" | "error";
  readonly error?: string;
  readonly nextCursor?: string;
  readonly searchEpoch: number;
}

export interface CmdKeyFormSnapshot {
  readonly values: Readonly<Record<string, CmdKeyFieldValue>>;
  readonly errors: Readonly<Record<string, string>>;
  readonly dirty: boolean;
  readonly submitting: boolean;
}

export interface CmdKeyFrameSnapshot<TData = unknown> {
  readonly id: string;
  readonly surface: CmdKeySurface;
  readonly view: CmdKeyViewSnapshot;
  readonly query: string;
  readonly composing: boolean;
  readonly activeId: CandidateId | null;
  readonly selectedIds: readonly CandidateId[];
  readonly items: readonly CmdKeyResolvedItem<TData>[];
  readonly sources: readonly CmdKeySourceSnapshot[];
  readonly actions: readonly CmdKeyActionSnapshot[];
  readonly scrollAnchor: {
    readonly candidateId: CandidateId;
    readonly offset: number;
  } | null;
  readonly form: CmdKeyFormSnapshot;
}

export interface CmdKeyExecutionSnapshot {
  readonly id: string;
  readonly actionId: string;
  readonly frameId: string | null;
  readonly status: "pending" | "success" | "error" | "aborted";
  readonly error?: string;
}

export interface CmdKeyConfirmationSnapshot {
  readonly id: string;
  readonly title: string;
  readonly kind: "destructive" | "discard";
}

export interface CmdKeySnapshot<TData = unknown> {
  readonly revision: number;
  readonly open: boolean;
  readonly sessionId: number;
  readonly mainFrames: readonly CmdKeyFrameSnapshot<TData>[];
  readonly actionFrames: readonly CmdKeyFrameSnapshot<TData>[];
  readonly mainFrame: CmdKeyFrameSnapshot<TData>;
  readonly actionFrame: CmdKeyFrameSnapshot<TData> | null;
  readonly activeFrame: CmdKeyFrameSnapshot<TData>;
  readonly executions: readonly CmdKeyExecutionSnapshot[];
  readonly confirmation: CmdKeyConfirmationSnapshot | null;
  readonly rankingReady: boolean;
  readonly destroyed: boolean;
}

/** @deprecated Use {@link CmdKeyViewSnapshot}. */
export type ViewSnapshot = CmdKeyViewSnapshot;
/** @deprecated Use {@link CmdKeyActionSnapshot}. */
export type ActionSnapshot = CmdKeyActionSnapshot;
/** @deprecated Use {@link CmdKeyResolvedItem}. */
export type ResolvedItem<TData = unknown> = CmdKeyResolvedItem<TData>;
/** @deprecated Use {@link CmdKeySourceSnapshot}. */
export type SourceSnapshot = CmdKeySourceSnapshot;
/** @deprecated Use {@link CmdKeyFormSnapshot}. */
export type FormSnapshot = CmdKeyFormSnapshot;
/** @deprecated Use {@link CmdKeyFrameSnapshot}. */
export type FrameSnapshot<TData = unknown> = CmdKeyFrameSnapshot<TData>;
/** @deprecated Use {@link CmdKeyExecutionSnapshot}. */
export type ExecutionSnapshot = CmdKeyExecutionSnapshot;
/** @deprecated Use {@link CmdKeyConfirmationSnapshot}. */
export type ConfirmationSnapshot = CmdKeyConfirmationSnapshot;
