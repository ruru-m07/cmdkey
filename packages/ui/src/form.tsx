"use client";

import { Checkbox } from "@base-ui/react/checkbox";
import { Field as BaseField } from "@base-ui/react/field";
import { Select } from "@base-ui/react/select";
import { useCommandForm, useCommandSelector } from "@cmdkey/react";
import type { FormField } from "@cmdkey/react/store";
import { memo, type ReactNode, useContext, useId, useState } from "react";

import { FieldContext, PortalContext, useEntry, usePalette } from "./context.js";
import { type PartProps, useSlot } from "./part.js";
import { Back, Header } from "./search.js";

/** The form's title, from the page. */
export function FormTitle({ render, ref, children, ...rest }: PartProps<"h2">) {
  const { store } = usePalette();
  const title = useCommandSelector(store, (state) => state.mainPage().title);
  return useSlot({
    tag: "h2",
    slot: "form-title",
    render,
    ref: ref as never,
    props: { children: children ?? title },
    rest,
  });
}

/** The form's description, from the page. Renders nothing without one. */
export function FormDescription({ render, ref, children, ...rest }: PartProps<"p">) {
  const { store } = usePalette();
  const description = useCommandSelector(store, (state) => state.mainPage().description);
  const element = useSlot({
    tag: "p",
    slot: "form-description",
    render,
    ref: ref as never,
    props: { children: children ?? description },
    rest,
  });
  return description || children ? element : null;
}

/** Groups the title and description. */
export function FormHeader({ render, ref, children, ...rest }: PartProps<"header">) {
  return useSlot({
    tag: "header",
    slot: "form-header",
    render,
    ref: ref as never,
    props: {
      children: children ?? (
        <>
          <FormTitle />
          <FormDescription />
        </>
      ),
    },
    rest,
  });
}

/** The label of the current field. For a checkbox the control goes inside it. */
export function FieldLabel({
  field: explicit,
  render,
  ref,
  children,
  ...rest
}: PartProps<"label"> & { readonly field?: FormField }) {
  const field = useEntry(FieldContext, explicit, "FieldLabel", "Field");
  return (
    <BaseField.Label
      data-slot="field-label"
      ref={ref as never}
      render={render as never}
      {...(rest as object)}
    >
      {children ?? field.label}
    </BaseField.Label>
  );
}

/** The validation message of the current field. Renders only when there is one. */
export function FieldError({
  field: explicit,
  render,
  ref,
  children,
  ...rest
}: PartProps<"div"> & { readonly field?: FormField }) {
  const field = useEntry(FieldContext, explicit, "FieldError", "Field");
  const { store } = usePalette();
  const error = useCommandSelector(store, (state) => state.draft().errors[field.id]);
  return (
    <BaseField.Error
      data-slot="field-error"
      match={error != null}
      ref={ref as never}
      render={render as never}
      {...(rest as object)}
    >
      {children ?? error}
    </BaseField.Error>
  );
}

export interface FieldControlProps {
  readonly field?: FormField;
  /** The input, textarea, checkbox box or select trigger. */
  readonly className?: string;
  /** A checkbox's check mark. */
  readonly indicatorClassName?: string;
  /** A select's arrow. */
  readonly iconClassName?: string;
  /** A select's popup, and its rows. */
  readonly popupClassName?: string;
  readonly itemClassName?: string;
}

/**
 * The control for the current field: a text input, textarea, number input,
 * Base UI Checkbox or Base UI Select, by the field's type. A select opens into
 * the surrounding dialog, so using it is not an outside press.
 */
export function FieldControl({
  field: explicit,
  className,
  indicatorClassName,
  iconClassName,
  popupClassName,
  itemClassName,
}: FieldControlProps) {
  const field = useEntry(FieldContext, explicit, "FieldControl", "Field");
  const { store } = usePalette();
  const portal = useContext(PortalContext);
  const value = useCommandSelector(store, (state) => state.draft().values[field.id]);

  if (field.type === "checkbox") {
    return (
      <Checkbox.Root
        checked={value === true}
        className={className}
        data-slot="field-control"
        onCheckedChange={(checked) => store.setField(field.id, checked)}
      >
        <Checkbox.Indicator className={indicatorClassName} data-slot="field-indicator" />
      </Checkbox.Root>
    );
  }

  if (field.type === "select" || field.type === "multi-select") {
    const multiple = field.type === "multi-select";
    const options = field.options ?? [];
    return (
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
        <Select.Trigger className={className} data-slot="field-control">
          <Select.Value />
          <Select.Icon className={iconClassName}>▾</Select.Icon>
        </Select.Trigger>
        <Select.Portal container={portal ?? undefined}>
          <Select.Positioner alignItemWithTrigger={false} sideOffset={4}>
            <Select.Popup className={popupClassName} data-slot="select-popup">
              {options.map((option) => (
                <Select.Item className={itemClassName} key={option.value} value={option.value}>
                  <Select.ItemText>{option.label}</Select.ItemText>
                </Select.Item>
              ))}
            </Select.Popup>
          </Select.Positioner>
        </Select.Portal>
      </Select.Root>
    );
  }

  if (field.type === "textarea") {
    return (
      <BaseField.Control
        className={className}
        data-slot="field-control"
        render={<textarea />}
        required={field.required}
        value={typeof value === "string" ? value : ""}
        onValueChange={(next) => store.setField(field.id, next)}
      />
    );
  }

  return (
    <BaseField.Control
      className={className}
      data-slot="field-control"
      required={field.required}
      type={field.type === "text" ? "text" : field.type}
      value={value == null ? "" : String(value)}
      onValueChange={(next) => {
        if (field.type !== "number") return store.setField(field.id, next);
        const parsed = Number(next);
        store.setField(field.id, next.trim() === "" || !Number.isFinite(parsed) ? "" : parsed);
      }}
    />
  );
}

export interface FieldProps extends Omit<PartProps<"div">, "children"> {
  /** Defaults to the field of the surrounding `Fields` template. */
  readonly field?: FormField;
  /** Defaults to a label, the control and the error. */
  readonly children?: ReactNode;
}

/** One field: Base UI Field.Root with its validity, disabled and name wired to the draft. */
export const Field = memo(function Field({
  field: explicit,
  render,
  ref,
  children,
  ...rest
}: FieldProps) {
  const field = useEntry(FieldContext, explicit, "Field", "Fields");
  const { store } = usePalette();
  const error = useCommandSelector(store, (state) => state.draft().errors[field.id]);
  const disabled = useCommandSelector(store, (state) => state.draft().submitting);
  const body =
    children ??
    (field.type === "checkbox" ? (
      <>
        <FieldLabel>
          <FieldControl />
          {field.label}
        </FieldLabel>
        <FieldError />
      </>
    ) : (
      <>
        <FieldLabel />
        <FieldControl />
        <FieldError />
      </>
    ));
  return (
    <FieldContext value={field}>
      <BaseField.Root
        data-slot="field"
        disabled={disabled}
        invalid={error != null}
        name={field.id}
        ref={ref as never}
        render={render as never}
        {...(rest as object)}
      >
        {body}
      </BaseField.Root>
    </FieldContext>
  );
});

/** Renders its children once per form field. With no children, a plain `Field`. */
export function Fields({ children }: { readonly children?: ReactNode }) {
  const { store } = usePalette();
  const fields = useCommandSelector(store, (state) => state.draft().fields);
  return fields.map((field) => (
    <FieldContext key={field.id} value={field}>
      {children ?? <Field />}
    </FieldContext>
  ));
}

/** The form element, wired to submit and to focus. Children default to a header and the fields. */
export function Form({ render, ref, children, ...rest }: PartProps<"form">) {
  const { store } = usePalette();
  const form = useCommandForm(store);
  const titleId = useId();
  return useSlot({
    tag: "form",
    slot: "form",
    render,
    ref: ref as never,
    props: {
      ...form.getFormProps(),
      "aria-labelledby": titleId,
      style: { overflowY: "auto", overscrollBehavior: "contain" },
      children: children ?? (
        <>
          <FormHeader>
            <FormTitle id={titleId} />
            <FormDescription />
          </FormHeader>
          <Fields />
        </>
      ),
    },
    rest,
  });
}

/**
 * A form page: a node for popups to open into, around your children. With no children it
 * is a Back button and the form.
 */
export function FormPage({ children }: { readonly children?: ReactNode }) {
  const [portal, setPortal] = useState<HTMLDivElement | null>(null);
  return (
    <PortalContext value={portal}>
      {children ?? (
        <>
          <Header>
            <Back />
          </Header>
          <Form />
        </>
      )}
      <div ref={setPortal} />
    </PortalContext>
  );
}
