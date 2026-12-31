import type { Command, CommandAction, CommandSource, FormField, PageInput } from "./types.js";

const FIELD_TYPES = new Set([
  "text",
  "password",
  "email",
  "textarea",
  "number",
  "checkbox",
  "select",
  "multi-select",
]);

export function assertCommand(command: Command, method: string): void {
  if (command == null || typeof command !== "object") {
    throw new TypeError(`CommandStore.${method}: command must be an object`);
  }
  if (typeof command.id !== "string" || command.id.trim().length === 0) {
    throw new TypeError(`CommandStore.${method}: id must be a non-empty string`);
  }
  if (typeof command.title !== "string" || command.title.trim().length === 0) {
    throw new TypeError(`CommandStore.${method}: title must be a non-empty string`);
  }
  for (const action of command.actions ?? []) assertAction(action, method);
}

function assertAction(action: CommandAction, method: string): void {
  if (action == null || typeof action !== "object") {
    throw new TypeError(`CommandStore.${method}: action must be an object`);
  }
  if (typeof action.id !== "string" || action.id.trim().length === 0) {
    throw new TypeError(`CommandStore.${method}: action id must be a non-empty string`);
  }
  if (typeof action.title !== "string" || action.title.trim().length === 0) {
    throw new TypeError(`CommandStore.${method}: action title must be a non-empty string`);
  }
  const id = action.id;
  if (action.type === "run") {
    if (typeof action.run !== "function") {
      throw new TypeError(`CommandStore.${method}: action "${id}" must have a run function`);
    }
    return;
  }
  if (action.type === "submenu") {
    if (!Array.isArray(action.actions)) {
      throw new TypeError(`CommandStore.${method}: submenu "${id}" must have actions`);
    }
    for (const child of action.actions) assertAction(child, method);
    return;
  }
  if (action.type === "view") {
    assertPageShape(action.page, method);
    return;
  }
  throw new TypeError(`CommandStore.${method}: action "${id}" has an unknown type`);
}

export function assertPageShape(page: PageInput, method: string): void {
  if (page == null || typeof page !== "object") {
    throw new TypeError(`CommandStore.${method}: page must be an object`);
  }
  if (typeof page.id !== "string" || page.id.trim().length === 0) {
    throw new TypeError(`CommandStore.${method}: page id must be a non-empty string`);
  }
  if (typeof page.title !== "string" || page.title.trim().length === 0) {
    throw new TypeError(`CommandStore.${method}: page title must be a non-empty string`);
  }
  if (
    page.kind !== "list" &&
    page.kind !== "detail" &&
    page.kind !== "form" &&
    page.kind !== "custom"
  ) {
    throw new TypeError(`CommandStore.${method}: page kind is not valid`);
  }
  if (
    page.kind === "custom" &&
    (typeof page.renderKey !== "string" || page.renderKey.length === 0)
  ) {
    throw new TypeError(`CommandStore.${method}: a custom page needs a renderKey`);
  }
  for (const command of page.commands ?? []) assertCommand(command, method);
  for (const action of page.actions ?? []) assertAction(action, method);
  if (page.kind !== "form") return;
  if (!Array.isArray(page.fields) || page.fields.length === 0) {
    throw new TypeError(`CommandStore.${method}: a form page needs fields`);
  }
  if (page.submit == null || page.submit.type !== "run") {
    throw new TypeError(`CommandStore.${method}: a form page needs a submit action`);
  }
  assertAction(page.submit, method);
  const seen = new Set<string>();
  for (const field of page.fields) assertField(field, method, seen);
}

function assertField(field: FormField, method: string, seen: Set<string>): void {
  if (field == null || typeof field !== "object") {
    throw new TypeError(`CommandStore.${method}: field must be an object`);
  }
  if (typeof field.id !== "string" || field.id.trim().length === 0) {
    throw new TypeError(`CommandStore.${method}: field id must be a non-empty string`);
  }
  if (seen.has(field.id)) {
    throw new TypeError(`CommandStore.${method}: field "${field.id}" is duplicated`);
  }
  seen.add(field.id);
  if (typeof field.label !== "string" || field.label.trim().length === 0) {
    throw new TypeError(`CommandStore.${method}: field "${field.id}" needs a label`);
  }
  if (!FIELD_TYPES.has(field.type)) {
    throw new TypeError(`CommandStore.${method}: field "${field.id}" has an unknown type`);
  }
  if ((field.type === "select" || field.type === "multi-select") && !Array.isArray(field.options)) {
    throw new TypeError(`CommandStore.${method}: field "${field.id}" needs options`);
  }
  if (field.defaultValue !== undefined && !valueMatches(field, field.defaultValue)) {
    throw new TypeError(`CommandStore.${method}: field "${field.id}" has a mismatched default`);
  }
}

export function valueMatches(field: FormField, value: unknown): value is FormField["defaultValue"] {
  if (field.type === "number") return typeof value === "number" && Number.isFinite(value);
  if (field.type === "checkbox") return typeof value === "boolean";
  if (field.type === "multi-select")
    return Array.isArray(value) && value.every((entry) => typeof entry === "string");
  return typeof value === "string";
}

/** Copies a command tree so a later edit of the caller's object is not observed. */
export function copyCommand(command: Command): Command {
  return {
    id: command.id,
    title: command.title,
    subtitle: command.subtitle,
    keywords: command.keywords == null ? undefined : [...command.keywords],
    aliases: command.aliases == null ? undefined : [...command.aliases],
    section: command.section,
    shortcut: command.shortcut,
    run: command.run,
    actions: command.actions?.map(copyAction),
    destructive: command.destructive === true ? true : undefined,
    personalize: command.personalize === false ? false : undefined,
    disabled: command.disabled === true,
  };
}

export function copyAction(action: CommandAction): CommandAction {
  if (action.type === "submenu") {
    return {
      type: "submenu",
      id: action.id,
      title: action.title,
      shortcut: action.shortcut,
      disabled: action.disabled === true ? true : undefined,
      actions: action.actions.map(copyAction),
    };
  }
  if (action.type === "view") {
    return {
      type: "view",
      id: action.id,
      title: action.title,
      shortcut: action.shortcut,
      disabled: action.disabled === true ? true : undefined,
      page: copyPageInput(action.page),
    };
  }
  return {
    type: "run",
    id: action.id,
    title: action.title,
    shortcut: action.shortcut,
    destructive: action.destructive === true ? true : undefined,
    disabled: action.disabled === true ? true : undefined,
    run: action.run,
  };
}

function copyPageInput(page: PageInput): PageInput {
  return {
    id: page.id,
    kind: page.kind,
    title: page.title,
    description: page.description,
    renderKey: page.renderKey,
    commands: page.commands?.map(copyCommand),
    sourceIds: page.sourceIds == null ? undefined : [...page.sourceIds],
    actions: page.actions?.map(copyAction),
    fields: page.fields?.map(copyField),
    submit: page.submit == null ? undefined : copyAction(page.submit),
  };
}

export function copyField(field: FormField): FormField {
  return {
    id: field.id,
    label: field.label,
    type: field.type,
    defaultValue: Array.isArray(field.defaultValue) ? [...field.defaultValue] : field.defaultValue,
    required: field.required === true ? true : undefined,
    sensitive: field.sensitive === true ? true : undefined,
    options: field.options?.map((option) => ({ value: option.value, label: option.label })),
    validate: field.validate,
  };
}

export function assertSource(source: CommandSource): void {
  if (source == null || typeof source !== "object") {
    throw new TypeError("CommandStore.registerSource: source must be an object");
  }
  if (typeof source.id !== "string" || source.id.trim().length === 0) {
    throw new TypeError("CommandStore.registerSource: id must be a non-empty string");
  }
  if (typeof source.search !== "function") {
    throw new TypeError("CommandStore.registerSource: search must be a function");
  }
  if (source.limit != null && (!Number.isSafeInteger(source.limit) || source.limit < 0)) {
    throw new TypeError("CommandStore.registerSource: limit must be a non-negative integer");
  }
  if (
    source.minQueryLength != null &&
    (!Number.isSafeInteger(source.minQueryLength) || source.minQueryLength < 0)
  ) {
    throw new TypeError(
      "CommandStore.registerSource: minQueryLength must be a non-negative integer",
    );
  }
}
