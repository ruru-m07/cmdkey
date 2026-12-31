"use client";

import { formatShortcut, useCommandFooter } from "@cmdkey/react";
import type { FooterAction as FooterActionState } from "@cmdkey/react/store";
import { Fragment, type ReactNode } from "react";

import { FooterActionContext, useEntry, usePalette } from "./context.js";
import { type PartProps, useSlot } from "./part.js";

/** A key hint. `shortcut` is formatted for the platform, such as `mod+k` as ⌘ K. */
export function Kbd({
  shortcut,
  render,
  ref,
  children,
  ...rest
}: PartProps<"kbd"> & { readonly shortcut?: string }) {
  const element = useSlot({
    tag: "kbd",
    slot: "kbd",
    render,
    ref: ref as never,
    props: { children: children ?? (shortcut == null ? null : formatShortcut(shortcut)) },
    rest,
  });
  return children == null && shortcut == null ? null : element;
}

export interface FooterProps extends Omit<PartProps<"footer">, "children"> {
  /**
   * Defaults to `FooterActions` and `FooterMore`. A function is always called, with
   * `footer.hidden` telling it there is nothing to show.
   */
  readonly children?: ReactNode | ((footer: ReturnType<typeof useCommandFooter>) => ReactNode);
}

export function Footer({ render, ref, children, ...rest }: FooterProps) {
  const { store } = usePalette();
  const footer = useCommandFooter(store);
  const body =
    typeof children === "function"
      ? children(footer)
      : (children ?? (
          <>
            <FooterActions />
            <FooterMore />
          </>
        ));
  const element = useSlot({
    tag: "footer",
    slot: "footer",
    render,
    ref: ref as never,
    props: { children: body },
    rest,
  });
  return footer.hidden && typeof children !== "function" ? null : element;
}

/** Renders its children once per footer action. With no children, a plain `FooterAction`. */
export function FooterActions({
  children,
  separator,
}: {
  readonly children?: ReactNode;
  /** Rendered between actions. */
  readonly separator?: ReactNode;
}) {
  const { store } = usePalette();
  const footer = useCommandFooter(store);
  return footer.actions.map((action, index) => (
    <Fragment key={`${action.role}:${action.id}`}>
      {index > 0 ? separator : null}
      <FooterActionContext value={action}>{children ?? <FooterAction />}</FooterActionContext>
    </Fragment>
  ));
}

export interface FooterActionProps extends Omit<PartProps<"button">, "children"> {
  /** Defaults to the action of the surrounding `FooterActions` template. */
  readonly action?: FooterActionState;
  /** Defaults to the title and its key hint. */
  readonly children?: ReactNode | ((action: FooterActionState) => ReactNode);
}

/** One footer button: the primary action, a shortcut action, or the form submit. */
export function FooterAction({
  action: explicit,
  render,
  ref,
  children,
  ...rest
}: FooterActionProps) {
  const action = useEntry(FooterActionContext, explicit, "FooterAction", "FooterActions");
  const { store, labels } = usePalette();
  const footer = useCommandFooter(store);
  const submitting = action.role === "submit" && footer.submitting;
  const body =
    typeof children === "function"
      ? children(action)
      : (children ?? (
          <>
            <span data-slot="footer-title">{submitting ? labels.submitting : action.title}</span>
            <Kbd
              shortcut={
                action.role === "primary" || action.role === "submit" ? "enter" : action.shortcut
              }
            />
          </>
        ));
  return useSlot({
    tag: "button",
    slot: "footer-action",
    render,
    ref: ref as never,
    props: { ...footer.getActionProps(action), children: body },
    rest,
  });
}

/** The way into the actions panel. Renders only when the active command has actions. */
export function FooterMore({ render, ref, children, ...rest }: PartProps<"button">) {
  const { store, labels, hotkey } = usePalette();
  const footer = useCommandFooter(store);
  const element = useSlot({
    tag: "button",
    slot: "footer-action",
    render,
    ref: ref as never,
    props: {
      ...footer.getMoreProps(),
      children: children ?? (
        <>
          <span data-slot="footer-title">{labels.actions}</span>
          {hotkey !== false ? <Kbd shortcut={hotkey} /> : null}
        </>
      ),
    },
    rest,
  });
  return footer.more ? element : null;
}
