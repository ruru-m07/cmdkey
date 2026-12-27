"use client";

import { useCommandSearch, useCommandSelector } from "@cmdkey/react";

import { usePalette } from "./context.js";
import { type PartProps, SR_ONLY, useSlot } from "./part.js";

/** Holds the Back button and the search field. */
export function Header({ className, render, ref, ...rest }: PartProps<"div">) {
  const { store, classNames } = usePalette();
  const kind = useCommandSelector(store, (state) => state.mainPage().kind);
  return useSlot({
    tag: "div",
    slot: "header",
    className,
    fallback: classNames.header,
    render,
    ref: ref as never,
    props: { "data-page": kind },
    rest,
  });
}

/** Pops the page. Renders nothing on the root page. */
export function Back({ className, render, ref, children, ...rest }: PartProps<"button">) {
  const { store, classNames, labels } = usePalette();
  const canGoBack = useCommandSelector(store, (state) => state.mainPage().canGoBack);
  const element = useSlot({
    tag: "button",
    slot: "back",
    className,
    fallback: classNames.back,
    render,
    ref: ref as never,
    props: {
      type: "button",
      "aria-label": labels.back,
      children: children ?? <span aria-hidden="true">←</span>,
      onClick: () => store.pop(),
    },
    rest,
  });
  return canGoBack ? element : null;
}

/** The search field: a combobox over the main list that takes focus when it mounts. */
export function Search({ className, render, ref, ...rest }: PartProps<"input">) {
  const { store, classNames, labels, id } = usePalette();
  const search = useCommandSearch(store, { id });
  const { page } = search;
  return useSlot({
    tag: "input",
    slot: "search",
    className,
    fallback: classNames.search,
    render,
    ref: ref as never,
    props: {
      ...search.getInputProps(),
      "aria-label": labels.searchPage(page.title),
      placeholder: page.canGoBack
        ? labels.searchPagePlaceholder(page.title)
        : labels.searchPlaceholder,
      autoFocus: true,
    },
    rest,
  });
}

/** A polite live region that announces the result count. */
export function Status({ className, render, ref, ...rest }: PartProps<"p">) {
  const { store, labels } = usePalette();
  const state = useCommandSelector(store, (current) => current.listState());
  const count = useCommandSelector(store, (current) => current.list().length);
  const text =
    state === "loading"
      ? labels.statusLoading
      : count === 0
        ? labels.statusEmpty
        : labels.statusResults(count);
  return useSlot({
    tag: "p",
    slot: "status",
    className,
    fallback: undefined,
    render,
    ref: ref as never,
    props: { "aria-live": "polite", role: "status", style: SR_ONLY, children: text },
    rest,
  });
}
