import type { RankingScope } from "../ranking-types.js";
import type {
  CandidateId,
  CmdKeyAvailability,
  CmdKeyKeybinding,
  CmdKeySurface,
} from "./primitives.js";
import type { CmdKeyFrameSnapshot, CmdKeyResolvedItem } from "./snapshots.js";

export type CmdKeyFieldValue = string | number | boolean | readonly string[];
export type CmdKeyFormValues = Readonly<Record<string, CmdKeyFieldValue>>;

export interface CmdKeyActionEvaluation<TContext = unknown, TData = unknown> {
  readonly appContext: TContext;
  readonly frame: CmdKeyFrameSnapshot<TData>;
  readonly item: CmdKeyResolvedItem<TData> | null;
  readonly selection: readonly CandidateId[];
  readonly surface: CmdKeySurface;
}

export interface CmdKeyActionRunInput<TContext = unknown, TData = unknown>
  extends CmdKeyActionEvaluation<TContext, TData> {
  readonly signal: AbortSignal;
  readonly executionId: string;
  readonly values: CmdKeyFormValues;
}

export type CmdKeyActionOutcome<TContext = unknown, TData = unknown> =
  | { readonly type: "stay" }
  | { readonly type: "close"; readonly target?: "shell" | "actions" }
  | { readonly type: "pop-view"; readonly target?: CmdKeySurface | "origin" }
  | {
      readonly type: "push-view" | "replace-view";
      readonly target?: CmdKeySurface | "origin";
      readonly view: CmdKeyViewDefinition<TContext, TData>;
    };

export interface CmdKeyActionMetadata<TContext = unknown, TData = unknown> {
  readonly id: string;
  readonly title: string;
  /** Application-owned icon id. Core does not render it. */
  readonly icon?: string;
  readonly subtitle?: string;
  readonly keywords?: readonly string[];
  readonly shortcut?: CmdKeyKeybinding;
  readonly section?: string;
  readonly destructive?: boolean;
  readonly priority?: "primary" | "secondary" | "auxiliary";
  readonly lifecycle?: "origin-bound" | "detached";
  readonly learn?: boolean;
  readonly visible?: (input: CmdKeyActionEvaluation<TContext, TData>) => boolean;
  readonly enabled?: (input: CmdKeyActionEvaluation<TContext, TData>) => CmdKeyAvailability;
}

export interface CmdKeyRunActionDefinition<TContext = unknown, TData = unknown>
  extends CmdKeyActionMetadata<TContext, TData> {
  readonly type: "run";
  readonly run: (input: CmdKeyActionRunInput<TContext, TData>) =>
    | void
    | CmdKeyActionOutcome<TContext, TData>
    // biome-ignore lint/suspicious/noConfusingVoidType: Async action handlers intentionally support Promise<void>.
    | Promise<void | CmdKeyActionOutcome<TContext, TData>>;
}

export interface CmdKeySubmenuActionDefinition<TContext = unknown, TData = unknown>
  extends CmdKeyActionMetadata<TContext, TData> {
  readonly type: "submenu";
  readonly actions: readonly CmdKeyActionDefinition<TContext, TData>[];
}

export interface CmdKeyViewActionDefinition<TContext = unknown, TData = unknown>
  extends CmdKeyActionMetadata<TContext, TData> {
  readonly type: "view";
  readonly view: CmdKeyViewDefinition<TContext, TData>;
  readonly target?: CmdKeySurface | "origin";
}

export type CmdKeyActionDefinition<TContext = unknown, TData = unknown> =
  | CmdKeyRunActionDefinition<TContext, TData>
  | CmdKeySubmenuActionDefinition<TContext, TData>
  | CmdKeyViewActionDefinition<TContext, TData>;

export interface CmdKeyCommandDefinition<TContext = unknown, TData = unknown> {
  readonly id: string;
  readonly title: string;
  readonly subtitle?: string;
  readonly keywords?: readonly string[];
  readonly shortcut?: CmdKeyKeybinding;
  readonly section?: string;
  readonly aliases?: readonly string[];
  readonly data?: TData;
  readonly providerRank?: number;
  readonly favorite?: number;
  readonly contextTier?: number;
  readonly allowFallback?: boolean;
  readonly personalize?: boolean;
  readonly disabled?: CmdKeyAvailability;
  readonly visible?: (input: CmdKeyActionEvaluation<TContext, TData>) => boolean;
  readonly enabled?: (input: CmdKeyActionEvaluation<TContext, TData>) => CmdKeyAvailability;
  /** Default behavior used when the command is invoked directly. */
  readonly action?: CmdKeyActionDefinition<TContext, TData>;
  /** Contextual actions shown in the action surface. */
  readonly actions?: readonly CmdKeyActionDefinition<TContext, TData>[];
}

interface CmdKeyFormFieldBase<TContext, TData, TValue extends CmdKeyFieldValue> {
  readonly id: string;
  readonly label: string;
  readonly defaultValue?: TValue;
  readonly required?: boolean;
  readonly sensitive?: boolean;
  readonly validate?: (
    value: TValue,
    input: CmdKeyActionRunInput<TContext, TData>,
  ) => string | undefined | Promise<string | undefined>;
}

export interface CmdKeyTextField<TContext = unknown, TData = unknown>
  extends CmdKeyFormFieldBase<TContext, TData, string> {
  readonly type: "text" | "password" | "email" | "textarea";
  readonly options?: never;
}

export interface CmdKeyNumberField<TContext = unknown, TData = unknown>
  extends CmdKeyFormFieldBase<TContext, TData, number> {
  readonly type: "number";
  readonly options?: never;
}

export interface CmdKeyCheckboxField<TContext = unknown, TData = unknown>
  extends CmdKeyFormFieldBase<TContext, TData, boolean> {
  readonly type: "checkbox";
  readonly options?: never;
}

export interface CmdKeySelectOption {
  readonly value: string;
  readonly label: string;
}

export interface CmdKeySelectField<TContext = unknown, TData = unknown>
  extends CmdKeyFormFieldBase<TContext, TData, string> {
  readonly type: "select";
  readonly options: readonly CmdKeySelectOption[];
}

export interface CmdKeyMultiSelectField<TContext = unknown, TData = unknown>
  extends CmdKeyFormFieldBase<TContext, TData, readonly string[]> {
  readonly type: "multi-select";
  readonly options: readonly CmdKeySelectOption[];
}

export type CmdKeyFormField<TContext = unknown, TData = unknown> =
  | CmdKeyTextField<TContext, TData>
  | CmdKeyNumberField<TContext, TData>
  | CmdKeyCheckboxField<TContext, TData>
  | CmdKeySelectField<TContext, TData>
  | CmdKeyMultiSelectField<TContext, TData>;

interface CmdKeyViewBase<TContext, TData> {
  readonly id: string;
  readonly title?: string;
  readonly description?: string;
  readonly actions?: readonly CmdKeyActionDefinition<TContext, TData>[];
  readonly renderer?: CmdKeyRendererDescriptor;
}

export interface CmdKeyRendererDescriptor<TPayload = unknown> {
  readonly key: string;
  readonly payload?: TPayload;
}

export interface CmdKeyListViewDefinition<TContext = unknown, TData = unknown>
  extends CmdKeyViewBase<TContext, TData> {
  readonly type: "list";
  readonly items?: readonly CmdKeyCommandDefinition<TContext, TData>[];
  readonly sourceIds?: readonly string[];
  readonly selectionMode?: "none" | "single" | "multiple";
  readonly learnableQuery?: boolean;
  readonly rankingContextKey?: string;
  readonly fields?: never;
  readonly submit?: never;
}

export interface CmdKeyDetailViewDefinition<TContext = unknown, TData = unknown>
  extends CmdKeyViewBase<TContext, TData> {
  readonly type: "detail";
  readonly items?: never;
  readonly sourceIds?: never;
  readonly selectionMode?: never;
  readonly learnableQuery?: never;
  readonly rankingContextKey?: string;
  readonly fields?: never;
  readonly submit?: never;
}

export interface CmdKeyFormViewDefinition<TContext = unknown, TData = unknown>
  extends CmdKeyViewBase<TContext, TData> {
  readonly type: "form";
  readonly fields: readonly CmdKeyFormField<TContext, TData>[];
  readonly submit: CmdKeyRunActionDefinition<TContext, TData>;
  readonly items?: never;
  readonly sourceIds?: never;
  readonly selectionMode?: never;
  readonly learnableQuery?: never;
  readonly rankingContextKey?: string;
}

export interface CmdKeyCustomViewDefinition<TContext = unknown, TData = unknown>
  extends CmdKeyViewBase<TContext, TData> {
  readonly type: "custom";
  readonly renderer: CmdKeyRendererDescriptor;
  readonly items?: never;
  readonly sourceIds?: never;
  readonly selectionMode?: never;
  readonly learnableQuery?: never;
  readonly rankingContextKey?: string;
  readonly fields?: never;
  readonly submit?: never;
}

export type CmdKeyViewDefinition<TContext = unknown, TData = unknown> =
  | CmdKeyListViewDefinition<TContext, TData>
  | CmdKeyDetailViewDefinition<TContext, TData>
  | CmdKeyFormViewDefinition<TContext, TData>
  | CmdKeyCustomViewDefinition<TContext, TData>;

export interface CmdKeySearchRequest<TContext = unknown> {
  readonly rawQuery: string;
  readonly normalizedQuery: string;
  readonly normalizationVersion: string;
  readonly context: TContext;
  readonly scope: RankingScope;
  readonly cursor?: string;
  readonly signal: AbortSignal;
}

export type CmdKeyBatchMutation<TContext = unknown, TData = unknown> =
  | {
      readonly operation: "replace";
      readonly items: readonly CmdKeyCommandDefinition<TContext, TData>[];
    }
  | {
      readonly operation: "patch";
      readonly items: readonly CmdKeyCommandDefinition<TContext, TData>[];
      readonly remove?: readonly string[];
    };

export type CmdKeyFinalResultBatch<TContext = unknown, TData = unknown> = CmdKeyBatchMutation<
  TContext,
  TData
> & {
  readonly done: true;
  readonly nextCursor?: string;
};

export type CmdKeyResultBatch<TContext = unknown, TData = unknown> =
  | CmdKeyFinalResultBatch<TContext, TData>
  | (CmdKeyBatchMutation<TContext, TData> & {
      readonly done: false;
      readonly nextCursor?: never;
    });

export interface CmdKeyResultSource<TContext = unknown, TData = unknown> {
  readonly id: string;
  readonly sourcePriority?: number;
  readonly debounceMs?: number;
  readonly minQueryLength?: number;
  readonly limit?: number;
  readonly remoteQuery?: "raw" | "normalized" | "none";
  readonly search: (
    request: CmdKeySearchRequest<TContext>,
  ) =>
    | CmdKeyFinalResultBatch<TContext, TData>
    | Promise<CmdKeyFinalResultBatch<TContext, TData>>
    | AsyncIterable<CmdKeyResultBatch<TContext, TData>>;
}

export interface CmdKeyExtensionDefinition<TContext = unknown, TData = unknown> {
  readonly id: string;
  readonly commands?: readonly CmdKeyCommandDefinition<TContext, TData>[];
  readonly sources?: readonly CmdKeyResultSource<TContext, TData>[];
}

/** @deprecated Use {@link CmdKeyActionEvaluation}. */
export type ActionEvaluation<TContext, TData = unknown> = CmdKeyActionEvaluation<TContext, TData>;
/** @deprecated Use {@link CmdKeyActionRunInput}. */
export type ActionRunInput<TContext, TData = unknown> = CmdKeyActionRunInput<TContext, TData>;
/** @deprecated Use {@link CmdKeyActionOutcome}. */
export type ActionOutcome<TContext = unknown, TData = unknown> = CmdKeyActionOutcome<
  TContext,
  TData
>;
/** @deprecated Use {@link CmdKeyActionDefinition}. */
export type ActionDefinition<TContext = unknown, TData = unknown> = CmdKeyActionDefinition<
  TContext,
  TData
>;
/** @deprecated Use {@link CmdKeyCommandDefinition}. */
export type CommandDefinition<TContext = unknown, TData = unknown> = CmdKeyCommandDefinition<
  TContext,
  TData
>;
/** @deprecated Use {@link CmdKeyFieldValue}. */
export type FieldValue = CmdKeyFieldValue;
/** @deprecated Use {@link CmdKeyFormField}. */
export type FormField<TContext = unknown, TData = unknown> = CmdKeyFormField<TContext, TData>;
/** @deprecated Use {@link CmdKeyViewDefinition}. */
export type ViewDefinition<TContext = unknown, TData = unknown> = CmdKeyViewDefinition<
  TContext,
  TData
>;
/** @deprecated Use {@link CmdKeySearchRequest}. */
export type SearchRequest<TContext> = CmdKeySearchRequest<TContext>;
/** @deprecated Use {@link CmdKeyBatchMutation}. */
export type BatchMutation<TContext, TData = unknown> = CmdKeyBatchMutation<TContext, TData>;
/** @deprecated Use {@link CmdKeyFinalResultBatch}. */
export type FinalResultBatch<TContext, TData = unknown> = CmdKeyFinalResultBatch<TContext, TData>;
/** @deprecated Use {@link CmdKeyResultBatch}. */
export type ResultBatch<TContext, TData = unknown> = CmdKeyResultBatch<TContext, TData>;
/** @deprecated Use {@link CmdKeyResultSource}. */
export type ResultSource<TContext = unknown, TData = unknown> = CmdKeyResultSource<TContext, TData>;
/** @deprecated Use {@link CmdKeyExtensionDefinition}. */
export type ExtensionDefinition<TContext = unknown, TData = unknown> = CmdKeyExtensionDefinition<
  TContext,
  TData
>;
