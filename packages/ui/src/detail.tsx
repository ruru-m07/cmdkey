"use client";

import { useCommandSelector } from "@cmdkey/react";
import type { CommandPage, CommandStore } from "@cmdkey/react/store";
import type { ReactNode } from "react";

import { usePalette } from "./context.js";
import { type PartProps, useSlot } from "./part.js";
import { Back } from "./search.js";

export interface DetailPageProps extends Omit<PartProps<"article">, "children"> {
  /** The body under the title. Defaults to `renderPage`. */
  readonly children?: ReactNode | ((page: CommandPage, store: CommandStore) => ReactNode);
}

/** Detail and custom pages. The shell owns the title and Back; the body is yours. */
export function DetailPage({ className, render, ref, children, ...rest }: DetailPageProps) {
  const { store, classNames, renderPage } = usePalette();
  const page = useCommandSelector(store, (state) => state.mainPage());
  const body =
    typeof children === "function"
      ? children(page, store)
      : (children ?? renderPage?.(page, store));
  return useSlot({
    tag: "article",
    slot: "detail",
    className,
    fallback: classNames.detail,
    render,
    ref: ref as never,
    props: {
      "data-page": page.kind,
      children: (
        <>
          <Back />
          <h2 className={classNames.detailTitle}>{page.title}</h2>
          {page.description ? (
            <p className={classNames.detailDescription}>{page.description}</p>
          ) : null}
          {body}
        </>
      ),
    },
    rest,
  });
}
