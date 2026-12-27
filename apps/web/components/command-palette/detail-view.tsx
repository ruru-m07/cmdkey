"use client";

import { useCommandSelector } from "@cmdkey/react";
import type { CommandStore } from "@cmdkey/react/store";

import { primaryButton, quietButton } from "./styles";

export function DetailView({ store }: { readonly store: CommandStore }) {
  const page = useCommandSelector(store, (state) => state.mainPage());

  return (
    <article className="max-h-[min(65dvh,38rem)] overflow-y-auto overscroll-contain p-5 sm:p-6">
      {page.canGoBack ? (
        <button
          className={`${quietButton} mb-4 border-transparent bg-transparent px-2`}
          type="button"
          onClick={() => store.pop()}
        >
          <span aria-hidden="true">←</span>
          <span className="sr-only">Back</span>
        </button>
      ) : null}
      <h2 className="text-pretty text-xl font-semibold tracking-tight text-foreground">
        {page.title}
      </h2>
      {page.description ? (
        <p className="mt-2 max-w-prose text-pretty text-sm leading-6 text-muted-foreground">
          {page.description}
        </p>
      ) : null}
      {/*
        A review action opened from the action stack would pop that stack and
        leave the detail in place. This button pops the detail page directly.
      */}
      <button className={`${primaryButton} mt-6`} type="button" onClick={() => store.pop()}>
        Mark Reviewed
      </button>
    </article>
  );
}
