"use client";

import { useCommandSelector } from "@cmdkey/react";

import { usePalette } from "./context.js";
import { type PartProps, useSlot } from "./part.js";

/** The message from the last run, such as a failure. Renders nothing without one. */
export function Notice({ className, render, ref, children, ...rest }: PartProps<"div">) {
  const { store, classNames } = usePalette();
  const notice = useCommandSelector(store, (state) => state.notice());
  const element = useSlot({
    tag: "div",
    slot: "notice",
    className,
    fallback: classNames.notice,
    render,
    ref: ref as never,
    props: { role: "alert", children: children ?? notice?.message },
    rest,
  });
  return notice ? element : null;
}
