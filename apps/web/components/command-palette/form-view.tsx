"use client";

import { useCommandSelector } from "@cmdkey/react";
import type { CommandStore, FieldValue, FormField } from "@cmdkey/react/store";
import { type ReactElement, useEffect, useId, useRef, useState } from "react";

import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectItem,
  SelectPopup,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { quietButton } from "./styles";

function FieldControl({
  store,
  field,
  value,
  error,
  disabled,
  portal,
}: {
  readonly store: CommandStore;
  readonly field: FormField;
  readonly value: FieldValue | undefined;
  readonly error: string | undefined;
  readonly disabled: boolean;
  readonly portal: HTMLDivElement | null;
}) {
  const inputId = `cmdkey-field-${field.id}`;
  const errorId = error ? `${inputId}-error` : undefined;

  if (field.type === "checkbox") {
    return (
      <div className="space-y-1.5">
        <div className="flex min-h-10 touch-manipulation items-center gap-2.5 [@media(pointer:coarse)]:min-h-11">
          <Checkbox
            aria-describedby={errorId}
            aria-invalid={error ? true : undefined}
            checked={value === true}
            disabled={disabled}
            id={inputId}
            name={field.id}
            onCheckedChange={(checked) => store.setField(field.id, checked === true)}
          />
          <Label htmlFor={inputId}>{field.label}</Label>
        </div>
        {error ? (
          <p className="font-medium text-xs leading-5 text-foreground" id={errorId}>
            {error}
          </p>
        ) : null}
      </div>
    );
  }

  let input: ReactElement;
  if (field.type === "textarea") {
    input = (
      <Textarea
        aria-describedby={errorId}
        aria-invalid={error ? true : undefined}
        disabled={disabled}
        id={inputId}
        name={field.id}
        value={typeof value === "string" ? value : ""}
        onChange={(event) => store.setField(field.id, event.target.value)}
      />
    );
  } else if (field.type === "select" || field.type === "multi-select") {
    const multiple = field.type === "multi-select";
    const options = field.options ?? [];
    input = (
      <Select
        disabled={disabled}
        id={inputId}
        items={options}
        modal={false}
        multiple={multiple}
        name={field.id}
        required={field.required}
        value={
          multiple
            ? Array.isArray(value)
              ? [...value]
              : []
            : typeof value === "string"
              ? value
              : ""
        }
        onValueChange={(next) => {
          if (multiple) store.setField(field.id, next ?? []);
          else store.setField(field.id, next ?? "");
        }}
      >
        <SelectTrigger aria-describedby={errorId} aria-invalid={error ? true : undefined}>
          <SelectValue />
        </SelectTrigger>
        {portal ? (
          <SelectPopup portalProps={{ container: portal }}>
            {options.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {option.label}
              </SelectItem>
            ))}
          </SelectPopup>
        ) : null}
      </Select>
    );
  } else {
    input = (
      <Input
        aria-describedby={errorId}
        aria-invalid={error ? true : undefined}
        disabled={disabled}
        id={inputId}
        name={field.id}
        required={field.required}
        type={field.type === "password" || field.type === "email" ? field.type : "text"}
        value={value == null ? "" : String(value)}
        onChange={(event) => store.setField(field.id, event.target.value)}
      />
    );
  }

  return (
    <div className="space-y-1.5">
      <Label htmlFor={inputId}>{field.label}</Label>
      {input}
      {error ? (
        <p className="font-medium text-xs leading-5 text-foreground" id={errorId}>
          {error}
        </p>
      ) : null}
    </div>
  );
}

export function FormView({ store }: { readonly store: CommandStore }) {
  const page = useCommandSelector(store, (state) => state.mainPage());
  const draft = useCommandSelector(store, (state) => state.draft());
  const [portal, setPortal] = useState<HTMLDivElement | null>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const titleId = useId();
  const invalid = Object.keys(draft.errors).join();

  // Opening a form puts the cursor in its first control.
  // biome-ignore lint/correctness/useExhaustiveDependencies: runs once per form page.
  useEffect(() => {
    formRef.current
      ?.querySelector<HTMLElement>(
        "input:not([disabled]), textarea:not([disabled]), [role=combobox]",
      )
      ?.focus();
  }, [page.renderKey, page.title]);

  // A failed submit moves focus to the first field that needs attention.
  useEffect(() => {
    if (invalid.length === 0) return;
    formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  }, [invalid]);

  return (
    <>
      <div className="flex items-center px-4 pt-4 sm:px-5">
        {page.canGoBack ? (
          <button
            className={`${quietButton} border-transparent bg-transparent px-2`}
            type="button"
            onClick={() => store.pop()}
          >
            <span aria-hidden="true">←</span>
            <span className="sr-only">Back</span>
          </button>
        ) : null}
      </div>
      <form
        aria-labelledby={titleId}
        noValidate
        ref={formRef}
        className="max-h-[min(65dvh,38rem)] space-y-4 overflow-y-auto overscroll-contain px-4 pb-4 sm:px-5"
        onSubmit={(event) => {
          event.preventDefault();
          void store.submit();
        }}
      >
        <header className="space-y-1.5">
          <h2
            id={titleId}
            className="text-pretty text-xl font-semibold tracking-tight text-foreground"
          >
            {page.title}
          </h2>
          {page.description ? (
            <p className="text-pretty text-xs leading-5 text-muted-foreground">
              {page.description}
            </p>
          ) : null}
        </header>
        {draft.fields.map((field) => (
          <FieldControl
            key={field.id}
            store={store}
            field={field}
            value={draft.values[field.id]}
            error={draft.errors[field.id]}
            disabled={draft.submitting}
            portal={portal}
          />
        ))}
      </form>
      <div ref={setPortal} />
    </>
  );
}
