"use client";

import { formatShortcut, useCommandFooter } from "@cmdkey/react";
import { Fragment, type ReactNode } from "react";

import { usePalette } from "./context.js";
import { type PartProps, useSlot } from "./part.js";

export interface FooterProps extends Omit<PartProps<"footer">, "children"> {
  /**
   * Defaults to the primary action, shortcut actions, the form submit and the way into the
   * actions panel. A function is always called, with `footer.hidden` telling it there is nothing to show.
   */
  readonly children?: ReactNode | ((footer: ReturnType<typeof useCommandFooter>) => ReactNode);
}

export function Footer({ className, render, ref, children, ...rest }: FooterProps) {
  const { store, classNames, labels, hotkey } = usePalette();
  const footer = useCommandFooter(store);

  const body =
    typeof children === "function"
      ? children(footer)
      : (children ?? (
          <>
            {footer.actions.map((action, index) => {
              const submitting = action.role === "submit" && footer.submitting;
              return (
                <Fragment key={`${action.role}:${action.id}`}>
                  {index > 0 ? (
                    <span aria-hidden="true" className={classNames.footerSeparator} />
                  ) : null}
                  <button
                    className={classNames.footerAction}
                    data-slot="footer-action"
                    {...footer.getActionProps(action)}
                  >
                    <span className={classNames.footerTitle}>
                      {submitting ? labels.submitting : action.title}
                    </span>
                    <kbd className={classNames.kbd}>
                      {formatShortcut(
                        action.shortcut ??
                          (action.role === "primary" || action.role === "submit"
                            ? "enter"
                            : undefined),
                      )}
                    </kbd>
                  </button>
                </Fragment>
              );
            })}
            {footer.more ? (
              <>
                {footer.actions.length > 0 ? (
                  <span aria-hidden="true" className={classNames.footerSeparator} />
                ) : null}
                <button
                  className={classNames.footerAction}
                  data-slot="footer-action"
                  {...footer.getMoreProps()}
                >
                  <span className={classNames.footerTitle}>{labels.actions}</span>
                  {hotkey !== false ? (
                    <kbd className={classNames.kbd}>{formatShortcut(hotkey)}</kbd>
                  ) : null}
                </button>
              </>
            ) : null}
          </>
        ));

  const element = useSlot({
    tag: "footer",
    slot: "footer",
    className,
    fallback: classNames.footer,
    render,
    ref: ref as never,
    props: { children: body },
    rest,
  });
  // A children function decides for itself what an empty footer looks like.
  return footer.hidden && typeof children !== "function" ? null : element;
}
