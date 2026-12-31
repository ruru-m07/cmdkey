import { assertPageShape, copyAction, copyCommand, copyField } from "./copy.js";
import type {
  Command,
  CommandAction,
  FieldValue,
  FormDraft,
  FormField,
  PageInput,
} from "./types.js";

export interface PageSpec {
  readonly id: string;
  readonly kind: PageInput["kind"];
  readonly title: string;
  readonly description?: string;
  readonly renderKey?: string;
  /** `null` on the root list: the registry supplies the commands. */
  readonly commands: readonly Command[] | null;
  /** `null` searches every registered source. A list page defaults to none. */
  readonly sourceIds: readonly string[] | null;
  readonly actions: readonly CommandAction[];
  readonly fields: readonly FormField[];
  readonly submit: Extract<CommandAction, { type: "run" }> | null;
}

interface Frame {
  readonly spec: PageSpec;
  /** Main-list command that owns this action page. */
  readonly originId: string | null;
  query: string;
  activeId: string | null;
  values: Record<string, FieldValue>;
  errors: Record<string, string>;
  dirty: boolean;
  submitting: boolean;
  version: number;
  draft: FormDraft | null;
}

const EMPTY_DRAFT: FormDraft = Object.freeze({
  fields: Object.freeze([]),
  values: Object.freeze({}),
  errors: Object.freeze({}),
  dirty: false,
  submitting: false,
});

export function preparePage(page: PageInput, method: string): PageSpec {
  assertPageShape(page, method);
  const submit = page.submit == null ? null : copyAction(page.submit);
  return {
    id: page.id,
    kind: page.kind,
    title: page.title,
    description: page.description,
    renderKey: page.renderKey,
    commands: page.kind === "list" ? (page.commands ?? []).map(copyCommand) : null,
    sourceIds: page.kind === "list" ? [...(page.sourceIds ?? [])] : null,
    actions: (page.actions ?? []).map(copyAction),
    fields: page.kind === "form" ? (page.fields ?? []).map(copyField) : [],
    submit: submit != null && submit.type === "run" ? submit : null,
  };
}

function rootSpec(title: string): PageSpec {
  return {
    id: "root",
    kind: "list",
    title,
    commands: null,
    sourceIds: null,
    actions: [],
    fields: [],
    submit: null,
  };
}

function makeFrame(spec: PageSpec, originId: string | null): Frame {
  const values: Record<string, FieldValue> = {};
  for (const field of spec.fields) {
    if (field.defaultValue !== undefined) values[field.id] = field.defaultValue;
  }
  return {
    spec,
    originId,
    query: "",
    activeId: null,
    values,
    errors: {},
    dirty: false,
    submitting: false,
    version: 0,
    draft: null,
  };
}

/**
 * Open flag, both stacks, and the form draft on each page.
 *
 * The action stack has its own query and active id. Closing it reveals the
 * main page with the query and active id that page already had. Each frame
 * keeps its draft, so a push does not throw away the page underneath.
 */
export class Session {
  readonly #rootTitle: string;
  #open = false;
  #main: Frame[];
  #actions: Frame[] = [];

  constructor(title: string) {
    this.#rootTitle = title;
    this.#main = [makeFrame(rootSpec(title), null)];
  }

  get open(): boolean {
    return this.#open;
  }

  /** Returns whether the flag changed. */
  setOpen(open: boolean): boolean {
    if (this.#open === open) return false;
    this.#open = open;
    return true;
  }

  get actionsOpen(): boolean {
    return this.#actions.length > 0;
  }

  get query(): string {
    return this.#focus().query;
  }

  /** Returns whether the query changed. The raw string is kept for the input. */
  setQuery(query: string): boolean {
    const current = this.#focus();
    if (current.query === query) return false;
    current.query = query;
    return true;
  }

  get activeId(): string | null {
    return this.#focus().activeId;
  }

  /** Returns whether the active id changed. */
  setActive(id: string | null): boolean {
    const current = this.#focus();
    if (current.activeId === id) return false;
    current.activeId = id;
    return true;
  }

  mainSpec(): PageSpec {
    return this.#mainFrame().spec;
  }

  mainQuery(): string {
    return this.#mainFrame().query;
  }

  mainActiveId(): string | null {
    return this.#mainFrame().activeId;
  }

  /** Returns whether the main page's active id changed. */
  setMainActive(id: string | null): boolean {
    const current = this.#mainFrame();
    if (current.activeId === id) return false;
    current.activeId = id;
    return true;
  }

  focusSpec(): PageSpec {
    return this.#focus().spec;
  }

  /** Commands baked into the focused page. `null` means the root registry. */
  focusCommands(): readonly Command[] | null {
    return this.#focus().spec.commands;
  }

  originId(): string | null {
    return this.#focus().originId;
  }

  canGoBack(): boolean {
    return this.#actions.length > 0 || this.#main.length > 1;
  }

  /** The main stack, ignoring an open action list. */
  mainCanGoBack(): boolean {
    return this.#main.length > 1;
  }

  /** The frame `pop` would remove, when it is a dirty form. */
  popDiscardsDraft(): boolean {
    return this.#popTarget()?.dirty === true;
  }

  resetDiscardsDraft(): boolean {
    return this.#main.some((entry) => entry.dirty) || this.#actions.some((entry) => entry.dirty);
  }

  pushMain(spec: PageSpec): void {
    this.#actions = [];
    this.#main.push(makeFrame(spec, null));
  }

  replaceFocus(spec: PageSpec): void {
    const next = makeFrame(spec, this.#focus().originId);
    if (this.#actions.length > 0) {
      this.#actions[this.#actions.length - 1] = next;
      return;
    }
    this.#main[this.#main.length - 1] = next;
  }

  pushActions(spec: PageSpec, originId: string | null): void {
    const inherited = this.#actions.at(-1)?.originId ?? originId;
    this.#actions.push(makeFrame(spec, inherited));
  }

  /** Returns whether a page was removed. */
  pop(): boolean {
    if (this.#actions.length > 0) {
      this.#actions.pop();
      return true;
    }
    if (this.#main.length <= 1) return false;
    this.#main.pop();
    return true;
  }

  /** Returns whether an action stack was closed. */
  closeActions(): boolean {
    if (this.#actions.length === 0) return false;
    this.#actions = [];
    return true;
  }

  reset(): void {
    this.#actions = [];
    this.#main = [makeFrame(rootSpec(this.#rootTitle), null)];
  }

  formVersion(): number {
    return this.#focus().version;
  }

  isForm(): boolean {
    return this.#focus().spec.kind === "form" && this.#focus().spec.submit != null;
  }

  submitAction(): Extract<CommandAction, { type: "run" }> | null {
    return this.#focus().spec.submit;
  }

  values(): Readonly<Record<string, FieldValue>> {
    return { ...this.#focus().values };
  }

  /**
   * Returns `missing` when this page has no such field, and `type` when the
   * value does not match the field. A change drops that field's error.
   */
  setField(id: string, value: FieldValue): "missing" | "type" | "ok" {
    const current = this.#focus();
    const field = current.spec.fields.find((entry) => entry.id === id);
    if (current.spec.kind !== "form" || field == null) return "missing";
    if (!matchesField(field, value)) return "type";
    const errors = { ...current.errors };
    delete errors[id];
    current.values = { ...current.values, [id]: value };
    current.errors = errors;
    current.dirty = true;
    current.submitting = false;
    current.version += 1;
    current.draft = null;
    return "ok";
  }

  setSubmitting(submitting: boolean): void {
    const current = this.#focus();
    if (current.submitting === submitting) return;
    current.submitting = submitting;
    current.draft = null;
  }

  setErrors(errors: Readonly<Record<string, string>>): void {
    const current = this.#focus();
    current.errors = { ...errors };
    current.submitting = false;
    current.draft = null;
  }

  markClean(): void {
    const current = this.#focus();
    if (!current.dirty) return;
    current.dirty = false;
    current.draft = null;
  }

  draft(): FormDraft {
    const current = this.#focus();
    if (current.spec.kind !== "form") return EMPTY_DRAFT;
    if (current.draft != null) return current.draft;
    const draft: FormDraft = {
      fields: current.spec.fields,
      values: { ...current.values },
      errors: { ...current.errors },
      dirty: current.dirty,
      submitting: current.submitting,
    };
    current.draft = draft;
    return draft;
  }

  #mainFrame(): Frame {
    const current = this.#main.at(-1);
    if (current == null) throw new Error("Session.mainFrame: the stack is empty");
    return current;
  }

  #focus(): Frame {
    return this.#actions.at(-1) ?? this.#mainFrame();
  }

  #popTarget(): Frame | undefined {
    if (this.#actions.length > 0) return this.#actions.at(-1);
    if (this.#main.length > 1) return this.#main.at(-1);
    return undefined;
  }
}

function matchesField(field: FormField, value: FieldValue): boolean {
  // An empty string is a cleared number field.
  if (field.type === "number")
    return value === "" || (typeof value === "number" && Number.isFinite(value));
  if (field.type === "checkbox") return typeof value === "boolean";
  if (field.type === "multi-select") {
    return Array.isArray(value) && value.every((entry) => typeof entry === "string");
  }
  return typeof value === "string";
}
