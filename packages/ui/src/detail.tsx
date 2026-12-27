"use client";

import { useCommandSelector } from "@cmdkey/react";

import { usePalette } from "./context.js";

/** Detail and custom pages. The shell owns the title and Back; `renderPage` owns the rest. */
export function DetailPage() {
  const { store, classNames, labels, renderPage } = usePalette();
  const page = useCommandSelector(store, (state) => state.mainPage());

  return (
    <article className={classNames.detail} data-page={page.kind} data-slot="detail">
      {page.canGoBack ? (
        <button
          aria-label={labels.back}
          className={classNames.back}
          data-slot="back"
          type="button"
          onClick={() => store.pop()}
        >
          <span aria-hidden="true">←</span>
        </button>
      ) : null}
      <h2 className={classNames.detailTitle}>{page.title}</h2>
      {page.description ? <p className={classNames.detailDescription}>{page.description}</p> : null}
      {renderPage?.(page, store)}
    </article>
  );
}
