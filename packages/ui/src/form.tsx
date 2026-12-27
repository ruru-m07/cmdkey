"use client";

import { Checkbox } from "@base-ui/react/checkbox";
import { Field as BaseField } from "@base-ui/react/field";
import { Select } from "@base-ui/react/select";
import { useCommandForm, useCommandSelector } from "@cmdkey/react";
import type { FormField } from "@cmdkey/react/store";
import { useContext, useId, useState } from "react";

import { PortalContext, usePalette } from "./context.js";
import { type PartProps, useSlot } from "./part.js";
import { Back, Header } from "./search.js";

/**
 * One control of a form page, on Base UI Field, Checkbox or Select. It reads its
 * own value and error, so typing in one field does not re-render the others.
 * A select opens into the nearest `FormPage`, so it does not count as an outside press.
 */
export function Field({ field }: { readonly field: FormField }) {
  const { store, classNames } = usePalette();
  const portal = useContext(PortalContext);
  const value = useCommandSelector(store, (state) => state.draft().values[field.id]);
  const error = useCommandSelector(store, (state) => state.draft().errors[field.id]);
  const disabled = useCommandSelector(store, (state) => state.draft().submitting);
  const common = {
    className: classNames.field,
    "data-slot": "field",
    disabled,
    invalid: error != null,
    name: field.id,
  };

  if (field.type === "checkbox") {
    return (
      <BaseField.Root {...common}>
        <BaseField.Label className={classNames.fieldLabel}>
          <Checkbox.Root
            checked={value === true}
            className={classNames.checkbox}
            onCheckedChange={(checked) => store.setField(field.id, checked)}
          >
            <Checkbox.Indicator className={classNames.checkboxIndicator} />
          </Checkbox.Root>
          {field.label}
        </BaseField.Label>
        <BaseField.Error className={classNames.fieldError} match={error != null}>
          {error}
        </BaseField.Error>
      </BaseField.Root>
    );
  }

  if (field.type === "select" || field.type === "multi-select") {
    const multiple = field.type === "multi-select";
    const options = field.options ?? [];
    return (
      <BaseField.Root {...common}>
        <BaseField.Label className={classNames.fieldLabel}>{field.label}</BaseField.Label>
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
          {
            <Select.Portal container={portal ?? undefined}>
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
          }
        </Select.Root>
        <BaseField.Error className={classNames.fieldError} match={error != null}>
          {error}
        </BaseField.Error>
      </BaseField.Root>
    );
  }

  const control =
    field.type === "textarea" ? (
      <BaseField.Control
        className={classNames.fieldControl}
        render={<textarea />}
        required={field.required}
        value={typeof value === "string" ? value : ""}
        onValueChange={(next) => store.setField(field.id, next)}
      />
    ) : (
      <BaseField.Control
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
    <BaseField.Root {...common}>
      <BaseField.Label className={classNames.fieldLabel}>{field.label}</BaseField.Label>
      {control}
      <BaseField.Error className={classNames.fieldError} match={error != null}>
        {error}
      </BaseField.Error>
    </BaseField.Root>
  );
}

export interface FormProps extends Omit<PartProps<"form">, "children"> {
  /** Defaults to one `Field` per form field. */
  readonly children?: React.ReactNode;
}

/** The form element: title, description and fields, wired to submit and to focus. */
export function Form({ className, render, ref, children, ...rest }: FormProps) {
  const { store, classNames } = usePalette();
  const form = useCommandForm(store);
  const titleId = useId();
  return useSlot({
    tag: "form",
    slot: "form",
    className,
    fallback: classNames.form,
    render,
    ref: ref as never,
    props: {
      ...form.getFormProps(),
      "aria-labelledby": titleId,
      style: { overflowY: "auto", overscrollBehavior: "contain" },
      children: (
        <>
          <header className={classNames.formHeader}>
            <h2 className={classNames.formTitle} id={titleId}>
              {form.page.title}
            </h2>
            {form.page.description ? (
              <p className={classNames.formDescription}>{form.page.description}</p>
            ) : null}
          </header>
          {children ?? form.draft.fields.map((field) => <Field field={field} key={field.id} />)}
        </>
      ),
    },
    rest,
  });
}

/** A form page: Back when there is somewhere to go, the form, and a node for popups to open into. */
export function FormPage() {
  const { store } = usePalette();
  const canGoBack = useCommandSelector(store, (state) => state.mainPage().canGoBack);
  const [portal, setPortal] = useState<HTMLDivElement | null>(null);
  return (
    <PortalContext value={portal}>
      {canGoBack ? (
        <Header>
          <Back />
        </Header>
      ) : null}
      <Form />
      <div ref={setPortal} />
    </PortalContext>
  );
}
