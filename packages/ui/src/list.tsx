"use client";

import { ScrollArea } from "@base-ui/react/scroll-area";
import { useCommandItem, useCommandList, useCommandSelector } from "@cmdkey/react";
import type { CommandItem, CommandSection } from "@cmdkey/react/store";
import { memo, type ReactNode, useContext, useRef } from "react";

import { ScrollContext, usePalette } from "./context.js";
import { type PartProps, useSlot } from "./part.js";

export interface ScrollProps {
  /** The scrolling viewport. Padding goes here. */
  readonly className?: string;
  /** Wraps the viewport and the scrollbar. Set the max height here. */
  readonly rootClassName?: string;
  readonly scrollbarClassName?: string;
  readonly thumbClassName?: string;
  readonly children?: ReactNode;
}

/**
 * A scroll area with a thin overlay scrollbar. A `Listbox` inside it keeps the
 * active row visible.
 */
export function Scroll({
  className,
  rootClassName,
  scrollbarClassName,
  thumbClassName,
  children,
}: ScrollProps) {
  const { classNames } = usePalette();
  const viewport = useRef<HTMLDivElement>(null);
  return (
    <ScrollContext value={viewport}>
      <ScrollArea.Root className={rootClassName ?? classNames.scrollArea} data-slot="scroll-area">
        <ScrollArea.Viewport
          className={className ?? classNames.list}
          data-slot="list"
          ref={viewport}
          style={{ overscrollBehavior: "contain", maxHeight: "inherit" }}
          tabIndex={-1}
        >
          <ScrollArea.Content style={{ minWidth: 0 }}>{children}</ScrollArea.Content>
        </ScrollArea.Viewport>
        <ScrollArea.Scrollbar
          className={scrollbarClassName ?? classNames.scrollbar}
          data-slot="scrollbar"
          orientation="vertical"
        >
          <ScrollArea.Thumb
            className={thumbClassName ?? classNames.scrollThumb}
            data-slot="scroll-thumb"
          />
        </ScrollArea.Scrollbar>
      </ScrollArea.Root>
    </ScrollContext>
  );
}

export interface ItemProps extends Omit<PartProps<"div", { active: boolean }>, "children"> {
  readonly item: CommandItem;
  /** Row content. Defaults to `renderItem`, then the title and subtitle. */
  readonly children?: ReactNode | ((state: { readonly active: boolean }) => ReactNode);
}

/**
 * One row: the option element with its role, ids and state attributes. It
 * re-renders only when it gains or loses the active state.
 */
export const Item = memo(function Item({
  item,
  className,
  render,
  ref,
  children,
  ...rest
}: ItemProps) {
  const { store, classNames, renderItem, id } = usePalette();
  const row = useCommandItem(store, item, { id });
  const state = { active: row.active };
  const content =
    typeof children === "function"
      ? children(state)
      : (children ??
        renderItem?.(item, state) ?? (
          <>
            <span className={classNames.itemTitle}>{item.title}</span>
            {item.subtitle ? (
              <span className={classNames.itemSubtitle}>{item.subtitle}</span>
            ) : null}
          </>
        ));
  return useSlot({
    tag: "div",
    slot: "item",
    className,
    fallback: classNames.item,
    render,
    ref: ref as never,
    state,
    props: { ...row.getItemProps(), children: content },
    rest,
  });
});

export interface GroupProps extends Omit<PartProps<"div">, "children"> {
  readonly section: CommandSection;
  /** Defaults to the label and one `Item` per row. */
  readonly children?: ReactNode;
}

/** A named section of options. A section with no label shows the page title. */
export const Group = memo(function Group({
  section,
  className,
  render,
  ref,
  children,
  ...rest
}: GroupProps) {
  const { store, classNames } = usePalette();
  const title = useCommandSelector(store, (state) => state.mainPage().title);
  const label = section.label.length > 0 ? section.label : title;
  return useSlot({
    tag: "div",
    slot: "group",
    className,
    fallback: classNames.group,
    render,
    ref: ref as never,
    props: {
      role: "group",
      "aria-label": label,
      children: children ?? (
        <>
          <GroupLabel section={section} />
          {section.items.map((item) => (
            <Item item={item} key={item.id} />
          ))}
        </>
      ),
    },
    rest,
  });
});

/** The visible heading of a section. Hidden from assistive tech: the group is already labelled. */
export function GroupLabel({
  section,
  className,
  render,
  ref,
  ...rest
}: Omit<PartProps<"div">, "children"> & { readonly section: CommandSection }) {
  const { store, classNames } = usePalette();
  const title = useCommandSelector(store, (state) => state.mainPage().title);
  return useSlot({
    tag: "div",
    slot: "group-label",
    className,
    fallback: classNames.groupLabel,
    render,
    ref: ref as never,
    props: { "aria-hidden": true, children: section.label.length > 0 ? section.label : title },
    rest,
  });
}

export interface ListboxProps extends Omit<PartProps<"div">, "children"> {
  /** Defaults to every section as a `Group`. A function gets the list state to render your own. */
  readonly children?: ReactNode | ((list: ReturnType<typeof useCommandList>) => ReactNode);
}

/**
 * The listbox the search field controls. Inside a `Scroll` it keeps the active
 * row visible. Without one, give the hook your own scroll ref, or none.
 */
export function Listbox({ className, render, ref, children, ...rest }: ListboxProps) {
  const { store, id } = usePalette();
  const scrollRef = useContext(ScrollContext) ?? undefined;
  const list = useCommandList(store, { id, scrollRef });
  const body =
    typeof children === "function"
      ? children(list)
      : (children ??
        list.sections.map((section) => <Group key={section.label} section={section} />));
  return useSlot({
    tag: "div",
    slot: "listbox",
    className,
    fallback: undefined,
    render,
    ref: ref as never,
    props: { ...list.getListProps(), "aria-label": list.page.title, children: body },
    rest,
  });
}

/** Scroll area plus listbox. Renders nothing when there are no results. */
export function List({
  children,
  listbox,
  ...scroll
}: Omit<ScrollProps, "children"> & {
  readonly children?: ListboxProps["children"];
  /** Props for the `Listbox`: `className`, `render`, handlers. */
  readonly listbox?: Omit<ListboxProps, "children">;
}) {
  const { store } = usePalette();
  const count = useCommandSelector(store, (state) => state.list().length);
  if (count === 0) return null;
  return (
    <Scroll {...scroll}>
      <Listbox {...listbox}>{children}</Listbox>
    </Scroll>
  );
}

/** Shown when the list is empty and not loading. */
export function Empty({ className, render, ref, children, ...rest }: PartProps<"div">) {
  const { store, classNames, labels } = usePalette();
  const state = useCommandSelector(store, (current) => current.listState());
  const element = useSlot({
    tag: "div",
    slot: "empty",
    className,
    fallback: classNames.empty,
    render,
    ref: ref as never,
    props: {
      children: children ?? (
        <>
          <strong className={classNames.emptyTitle}>{labels.emptyTitle}</strong>
          <span className={classNames.emptyHint}>{labels.emptyHint}</span>
        </>
      ),
    },
    rest,
  });
  return state === "empty" ? element : null;
}

/** Shown while a source loads and there is nothing to show yet. */
export function Loading({ className, render, ref, children, ...rest }: PartProps<"div">) {
  const { store, classNames, labels } = usePalette();
  const state = useCommandSelector(store, (current) => current.listState());
  const count = useCommandSelector(store, (current) => current.list().length);
  const element = useSlot({
    tag: "div",
    slot: "loading",
    className,
    fallback: classNames.loading,
    render,
    ref: ref as never,
    props: { children: children ?? labels.loading },
    rest,
  });
  return state === "loading" && count === 0 ? element : null;
}

/** Shown when a source failed. */
export function ErrorState({ className, render, ref, children, ...rest }: PartProps<"div">) {
  const { store, classNames, labels } = usePalette();
  const state = useCommandSelector(store, (current) => current.listState());
  const element = useSlot({
    tag: "div",
    slot: "error",
    className,
    fallback: classNames.error,
    render,
    ref: ref as never,
    props: { role: "alert", children: children ?? labels.error },
    rest,
  });
  return state === "error" ? element : null;
}

/** Requests the next page when a source has more. */
export function LoadMore({ className, render, ref, children, ...rest }: PartProps<"button">) {
  const { store, classNames, labels } = usePalette();
  const hasMore = useCommandSelector(store, (state) => state.hasMore());
  const element = useSlot({
    tag: "button",
    slot: "load-more",
    className,
    fallback: classNames.loadMore,
    render,
    ref: ref as never,
    props: {
      type: "button",
      children: children ?? labels.loadMore,
      onClick: () => store.loadMore(),
    },
    rest,
  });
  return hasMore ? element : null;
}
