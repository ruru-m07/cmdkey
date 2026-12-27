import type { FieldValue, FormDraft } from "./types.js";

export async function validateForm(draft: FormDraft): Promise<Record<string, string>> {
  const errors: Record<string, string> = {};
  for (const field of draft.fields) {
    const value = draft.values[field.id];
    if (field.required === true && isEmpty(field.type, value)) {
      errors[field.id] = `${field.label} is required`;
      continue;
    }
    if (field.validate == null || value === undefined) continue;
    const message = await field.validate(value);
    if (message != null && message.length > 0) errors[field.id] = message;
  }
  return errors;
}

function isEmpty(
  type: FormDraft["fields"][number]["type"],
  value: FieldValue | undefined,
): boolean {
  if (value == null) return true;
  if (type === "checkbox") return value === false;
  if (type === "multi-select") return Array.isArray(value) && value.length === 0;
  if (type === "number") return false;
  return value === "";
}
