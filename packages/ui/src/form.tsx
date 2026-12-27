"use client";

import { Checkbox } from "@base-ui/react/checkbox";
import { Field } from "@base-ui/react/field";
import { Select } from "@base-ui/react/select";
import { useCommandSelector } from "@cmdkey/react";
import type { CommandStore, FieldValue, FormField } from "@cmdkey/react/store";
import { useEffect, useId, useRef, useState } from "react";

import { usePalette } from "./context.js";

interface ControlProps {
  readonly store: CommandStore;
  readonly field: FormField;
  readonly value: FieldValue | undefined;
  readonly error: string | undefined;
  readonly disabled: boolean;
  /** A node inside the dialog, so a select opening here does not count as an outside press. */
  readonly portal: HTMLElement | null;
}

function FieldControl({ store, field, value, error, disabled, portal }: ControlProps) {
  const { classNames } = usePalette();
  const common = {
    className: classNames.field,
    "data-slot": "field",
    disabled,
    invalid: error != null,
    name: field.id,
  };

  if (field.type === "checkbox") {
    return (
      <Field.Root {...common}>
        <Field.Label className={classNames.fieldLabel}>
          <Checkbox.Root
            checked={value === true}
            className={classNames.checkbox}
            onCheckedChange={(checked) => store.setField(field.id, checked)}
          >
            <Checkbox.Indicator className={classNames.checkboxIndicator} />
          </Checkbox.Root>
          {field.label}
        </Field.Label>
        <Field.Error className={classNames.fieldError} match={error != null}>
          {error}
        </Field.Error>
      </Field.Root>
    );
  }

  if (field.type === "select" || field.type === "multi-select") {
    const multiple = field.type === "multi-select";
    const options = field.options ?? [];
    return (
      <Field.Root {...common}>
        <Field.Label className={classNames.fieldLabel}>{field.label}</Field.Label>
        <Select.Root
          items={options}
          modal={false}
          multiple={multiple}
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
            store.setField(field.id, multiple ? (next ?? []) : (next ?? ""));
          }}
        >
          <Select.Trigger className={classNames.selectTrigger}>
            <Select.Value />
            <Select.Icon className={classNames.selectIcon}>▾</Select.Icon>
          </Select.Trigger>
          {portal ? (
            <Select.Portal container={portal}>
              <Select.Positioner alignItemWithTrigger={false} sideOffset={4}>
                <Select.Popup className={classNames.selectPopup} data-slot="select-popup">
                  {options.map((option) => (
                    <Select.Item
                      className={classNames.selectItem}
                      key={option.value}
                      value={option.value}
                    >
                      <Select.ItemText>{option.label}</Select.ItemText>
                    </Select.Item>
                  ))}
                </Select.Popup>
              </Select.Positioner>
            </Select.Portal>
          ) : null}
        </Select.Root>
        <Field.Error className={classNames.fieldError} match={error != null}>
          {error}
        </Field.Error>
      </Field.Root>
    );
  }

  const control =
    field.type === "textarea" ? (
      <Field.Control
        className={classNames.fieldControl}
        render={<textarea />}
        required={field.required}
        value={typeof value === "string" ? value : ""}
        onValueChange={(next) => store.setField(field.id, next)}
      />
    ) : (
      <Field.Control
        className={classNames.fieldControl}
        required={field.required}
        type={field.type === "text" ? "text" : field.type}
        value={value == null ? "" : String(value)}
        onValueChange={(next) =>
          store.setField(field.id, field.type === "number" ? Number(next) : next)
        }
      />
    );

  return (
    <Field.Root {...common}>
      <Field.Label className={classNames.fieldLabel}>{field.label}</Field.Label>
      {control}
      <Field.Error className={classNames.fieldError} match={error != null}>
        {error}
      </Field.Error>
    </Field.Root>
  );
}

export function FormPage() {
  const { store, classNames, labels } = usePalette();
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
      {page.canGoBack ? (
        <div className={classNames.header} data-page="form" data-slot="header">
          <button
            aria-label={labels.back}
            className={classNames.back}
            data-slot="back"
            type="button"
            onClick={() => store.pop()}
          >
            <span aria-hidden="true">←</span>
          </button>
        </div>
      ) : null}
      <form
        aria-labelledby={titleId}
        className={classNames.form}
        data-slot="form"
        noValidate
        ref={formRef}
        style={{ overflowY: "auto", overscrollBehavior: "contain" }}
        onSubmit={(event) => {
          event.preventDefault();
          void store.submit();
        }}
      >
        <header className={classNames.formHeader}>
          <h2 className={classNames.formTitle} id={titleId}>
            {page.title}
          </h2>
          {page.description ? (
            <p className={classNames.formDescription}>{page.description}</p>
          ) : null}
        </header>
        {draft.fields.map((field) => (
          <FieldControl
            disabled={draft.submitting}
            error={draft.errors[field.id]}
            field={field}
            key={field.id}
            portal={portal}
            store={store}
            value={draft.values[field.id]}
          />
        ))}
      </form>
      <div ref={setPortal} />
    </>
  );
}
