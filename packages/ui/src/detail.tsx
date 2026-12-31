"use client";

import { useCommandSelector } from "@cmdkey/react";
import type { CommandPage, CommandStore } from "@cmdkey/react/store";
import type { ReactNode } from "react";

import { usePalette } from "./context.js";
import { type PartProps, useSlot } from "./part.js";
import { Back } from "./search.js";

/** The page title. */
export function DetailTitle({ render, ref, children, ...rest }: PartProps<"h2">) {
  const { store } = usePalette();
  const title = useCommandSelector(store, (state) => state.mainPage().title);
  return useSlot({
    tag: "h2",
    slot: "detail-title",
    render,
    ref: ref as never,
    props: { children: children ?? title },
    rest,
  });
}

/** The page description. Renders nothing without one. */
export function DetailDescription({ render, ref, children, ...rest }: PartProps<"p">) {
  const { store } = usePalette();
  const description = useCommandSelector(store, (state) => state.mainPage().description);
  const element = useSlot({
    tag: "p",
    slot: "detail-description",
    render,
    ref: ref as never,
    props: { children: children ?? description },
    rest,
  });
  return description || children ? element : null;
}

export interface DetailPageProps extends Omit<PartProps<"article">, "children"> {
  /**
   * Replaces the content. Defaults to `Back`, `DetailTitle` and `DetailDescription`; add your
   * own body after them. A function gets the page and the store.
   */
  readonly children?: ReactNode | ((page: CommandPage, store: CommandStore) => ReactNode);
}

/** Detail and custom pages. */
export function DetailPage({ render, ref, children, ...rest }: DetailPageProps) {
  const { store } = usePalette();
  const page = useCommandSelector(store, (state) => state.mainPage());
  const body =
    typeof children === "function"
      ? children(page, store)
      : (children ?? (
          <>
            <Back />
            <DetailTitle />
            <DetailDescription />
          </>
        ));
  return useSlot({
    tag: "article",
    slot: "detail",
    render,
    ref: ref as never,
    props: { "data-page": page.kind, children: body },
    rest,
  });
}
