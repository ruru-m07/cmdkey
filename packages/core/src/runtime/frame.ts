import type { CmdKeyViewDefinition } from "../contracts/definitions.js";
import type { CmdKeySurface } from "../contracts/primitives.js";
import type { CmdKeyFrameSnapshot, CmdKeyViewSnapshot } from "../contracts/snapshots.js";
import { immutable } from "../identity.js";
import { initialFieldValue } from "./form.js";
import type { Frame } from "./state.js";

export function createViewSnapshot<TContext, TData>(
  definition: CmdKeyViewDefinition<TContext, TData>,
): CmdKeyViewSnapshot {
  return immutable({
    id: definition.id,
    type: definition.type,
    title: definition.title ?? definition.id,
    description: definition.description,
    renderer: definition.renderer,
    selectionMode: definition.selectionMode ?? "none",
    fields: (definition.fields ?? []).map(({ validate: _validate, ...field }) => field),
    submit:
      definition.type === "form"
        ? { id: definition.submit.id, title: definition.submit.title }
        : undefined,
  });
}

export function createFrameState<TContext, TData>(
  frameId: string,
  definition: CmdKeyViewDefinition<TContext, TData>,
  surface: CmdKeySurface,
): Frame<TContext, TData> {
  const values = Object.fromEntries(
    (definition.fields ?? []).map((field) => [field.id, initialFieldValue(field)]),
  );
  const form = immutable({ values, errors: {}, dirty: false, submitting: false });
  const snapshot: CmdKeyFrameSnapshot<TData> = immutable({
    id: frameId,
    surface,
    view: createViewSnapshot(definition),
    query: "",
    composing: false,
    activeId: null,
    selectedIds: [],
    items: [],
    sources: [],
    actions: [],
    scrollAnchor: null,
    form,
  });
  return {
    id: frameId,
    surface,
    definition,
    query: "",
    committedQuery: "",
    composing: false,
    activeId: null,
    selectedIds: [],
    sources: new Map(),
    scrollAnchor: null,
    form,
    snapshot,
    candidates: new Map(),
    staticItems: new Map(),
    formVersion: 0,
    queryKeyGeneration: 0,
    rankExplanations: [],
    rankingLocked: false,
  };
}
