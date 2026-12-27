"use client";

import { useCommandSelector } from "@cmdkey/react";
import { Fragment } from "react";

import { usePalette } from "./context.js";
import { formatShortcut } from "./shortcut.js";

/** Primary action, shortcut actions, the form submit and the way into the actions panel. */
export function Footer() {
  const { store, classNames, labels } = usePalette();
  const footer = useCommandSelector(store, (state) => state.footer());
  const draft = useCommandSelector(store, (state) => state.draft());
  const page = useCommandSelector(store, (state) => state.mainPage());
  if (page.kind === "detail" || page.kind === "custom") return null;
  if (footer.actions.length === 0 && !footer.more) return null;

  return (
    <footer className={classNames.footer} data-slot="footer">
      {footer.actions.map((action, index) => {
        const submitting = action.role === "submit" && draft.submitting;
        return (
          <Fragment key={`${action.role}:${action.id}`}>
            {index > 0 ? <span aria-hidden="true" className={classNames.footerSeparator} /> : null}
            <button
              className={classNames.footerAction}
              data-role={action.role}
              data-slot="footer-action"
              disabled={submitting}
              type="button"
              onClick={() => {
                if (action.role === "submit") void store.submit();
                else void store.run(action.id);
              }}
            >
              <span className={classNames.footerTitle}>
                {submitting ? labels.submitting : action.title}
              </span>
              <kbd className={classNames.kbd}>
                {formatShortcut(
                  action.shortcut ??
                    (action.role === "primary" || action.role === "submit" ? "enter" : undefined),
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
            data-role="more"
            data-slot="footer-action"
            type="button"
            onClick={() => store.openActions()}
          >
            <span className={classNames.footerTitle}>{labels.actions}</span>
            <kbd className={classNames.kbd}>{formatShortcut("mod+k")}</kbd>
          </button>
        </>
      ) : null}
    </footer>
  );
}
