"use client";

import { ScrollArea } from "@base-ui/react/scroll-area";
import {
  commandIds,
  useCommandItem,
  useCommandList,
  useCommandSelector,
  useRevealActive,
} from "@cmdkey/react";
import type { CommandItem, CommandSection } from "@cmdkey/react/store";
import { memo, type ReactNode, useContext, useRef } from "react";

import {
  ItemContext,
  type ItemState,
  RowContext,
  type RowPlacement,
  ScrollContext,
  SectionContext,
  useEntry,
  usePalette,
} from "./context.js";
import { type PartProps, useSlot } from "./part.js";

export interface ScrollProps {
  /** The scroll area. Set the max height here. */
  readonly className?: string;
  /** The scrolling viewport. Padding goes here. */
  readonly viewportClassName?: string;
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
  viewportClassName,
  scrollbarClassName,
  thumbClassName,
  children,
}: ScrollProps) {
  const viewport = useRef<HTMLDivElement>(null);
  return (
    <ScrollContext value={viewport}>
      <ScrollArea.Root className={className} data-slot="scroll-area">
        <ScrollArea.Viewport
          className={viewportClassName}
          data-slot="list"
          ref={viewport}
          style={{ overscrollBehavior: "contain", maxHeight: "inherit" }}
          tabIndex={-1}
        >
          <ScrollArea.Content style={{ minWidth: 0 }}>{children}</ScrollArea.Content>
        </ScrollArea.Viewport>
        <ScrollArea.Scrollbar
          className={scrollbarClassName}
          data-slot="scrollbar"
          orientation="vertical"
        >
          <ScrollArea.Thumb className={thumbClassName} data-slot="scroll-thumb" />
        </ScrollArea.Scrollbar>
      </ScrollArea.Root>
    </ScrollContext>
  );
}

export interface ItemProps extends Omit<PartProps<"div", ItemState>, "children"> {
  /** Defaults to the row of the surrounding `Items` template. */
  readonly item?: CommandItem;
  /** Row content. Defaults to the title and subtitle. */
  readonly children?: ReactNode | ((item: CommandItem, state: ItemState) => ReactNode);
}

/**
 * One row: the option element with its role, ids and state attributes. It
 * re-renders only when it gains or loses the active state.
 */
export const Item = memo(function Item({
  item: explicit,
  render,
  ref,
  children,
  ...rest
}: ItemProps) {
  const item = useEntry(ItemContext, explicit, "Item", "Items");
  const { store, id } = usePalette();
  const row = useCommandItem(store, item, { id });
  const placement = useContext(RowContext);
  const state = { active: row.active };
  const content =
    typeof children === "function"
      ? children(item, state)
      : (children ?? (
          <>
            <span data-slot="item-title">{item.title}</span>
            {item.subtitle ? <span data-slot="item-subtitle">{item.subtitle}</span> : null}
          </>
        ));
  return useSlot({
    tag: "div",
    slot: "item",
    render,
    ref: ref as never,
    state,
    props: { ...row.getItemProps(), ...placementProps(placement), children: content },
    rest,
  });
});

/** What a windowed row adds: its fixed size, and its place among all options. */
function placementProps(placement: RowPlacement | null): Record<string, unknown> {
  if (placement == null) return {};
  return {
    style: placement.style,
    "aria-posinset": placement.posinset,
    "aria-setsize": placement.setsize,
  };
}

/**
 * Renders its children once per row of the current section. With no children, a plain `Item`.
 * Give it `className` or `render` and it wraps the rows in an element; without, it adds none.
 */
export const Items = memo(function Items({ children, ...rest }: TemplateProps) {
  const section = useEntry(SectionContext, undefined, "Items", "Group");
  const rows = section.items.map((item) => (
    <ItemContext key={item.id} value={item}>
      {children ?? <Item />}
    </ItemContext>
  ));
  return (
    <Wrapper slot="items" rest={rest}>
      {rows}
    </Wrapper>
  );
});

export interface GroupProps extends PartProps<"div"> {
  /** Defaults to the section of the surrounding `Groups` template. */
  readonly section?: CommandSection;
}

/** A named section of options. Children default to its label and rows. */
export const Group = memo(function Group({
  section: explicit,
  render,
  ref,
  children,
  ...rest
}: GroupProps) {
  const section = useEntry(SectionContext, explicit, "Group", "Groups");
  const { store } = usePalette();
  const title = useCommandSelector(store, (state) => state.mainPage().title);
  return (
    <SectionContext value={section}>
      <GroupBody
        {...rest}
        label={section.label.length > 0 ? section.label : title}
        ref={ref}
        render={render}
      >
        {children}
      </GroupBody>
    </SectionContext>
  );
});

function GroupBody({
  label,
  render,
  ref,
  children,
  ...rest
}: PartProps<"div"> & { readonly label: string }) {
  return useSlot({
    tag: "div",
    slot: "group",
    render,
    ref: ref as never,
    props: {
      role: "group",
      "aria-label": label,
      children: children ?? (
        <>
          <GroupLabel />
          <Items />
        </>
      ),
    },
    rest,
  });
}

/** The visible heading of a section. Hidden from assistive tech: the group is already labelled. */
export function GroupLabel({
  section: explicit,
  render,
  ref,
  children,
  ...rest
}: PartProps<"div"> & { readonly section?: CommandSection }) {
  const section = useEntry(SectionContext, explicit, "GroupLabel", "Group");
  const { store } = usePalette();
  const title = useCommandSelector(store, (state) => state.mainPage().title);
  const placement = useContext(RowContext);
  return useSlot({
    tag: "div",
    slot: "group-label",
    render,
    ref: ref as never,
    props: {
      "aria-hidden": true,
      style: placement?.style,
      children: children ?? (section.label.length > 0 ? section.label : title),
    },
    rest,
  });
}

/**
 * Renders its children once per section. With no children, a plain `Group`.
 * Give it `className` or `render` and it wraps the groups in an element; without, it adds none.
 */
export const Groups = memo(function Groups({ children, ...rest }: TemplateProps) {
  const { store } = usePalette();
  const sections = useCommandSelector(store, (state) => state.sections());
  const groups = sections.map((section) => (
    <SectionContext key={section.label} value={section}>
      {children ?? <Group />}
    </SectionContext>
  ));
  return (
    <Wrapper slot="groups" rest={rest}>
      {groups}
    </Wrapper>
  );
});

type TemplateProps = Omit<PartProps<"div">, "children"> & { readonly children?: ReactNode };

/** The optional element around a template's output. Absent unless asked for. */
function Wrapper({
  slot,
  rest,
  children,
}: {
  readonly slot: string;
  readonly rest: Omit<PartProps<"div">, "children">;
  readonly children: ReactNode;
}) {
  const { ref, render, ...props } = rest;
  const wanted = render != null || Object.keys(props).length > 0;
  const element = useSlot({
    tag: "div",
    slot,
    render,
    ref: ref as never,
    props: { children },
    rest: props,
  });
  return wanted ? element : children;
}

/** Keeps the active row visible. A component of its own so a move re-renders only this. */
function RevealActive() {
  const scrollRef = useContext(ScrollContext) ?? undefined;
  const { store } = usePalette();
  const activeId = useCommandSelector(store, (state) => state.activeId());
  const actionsOpen = useCommandSelector(store, (state) => state.actionsOpen());
  useRevealActive(scrollRef, activeId, !actionsOpen);
  return null;
}

export interface ListboxProps extends Omit<PartProps<"div">, "children"> {
  /** Defaults to every section as a `Group`. A function gets the list state to render your own. */
  readonly children?: ReactNode | ((list: ReturnType<typeof useCommandList>) => ReactNode);
}

/**
 * The listbox the search field controls. Inside a `Scroll` it keeps the active
 * row visible.
 */
export function Listbox({ children, ...props }: ListboxProps) {
  return typeof children === "function" ? (
    <StatefulListbox {...props}>{children}</StatefulListbox>
  ) : (
    <PlainListbox {...props}>{children}</PlainListbox>
  );
}

function PlainListbox({
  render,
  ref,
  children,
  ...rest
}: Omit<ListboxProps, "children"> & { readonly children?: ReactNode }) {
  const { store, id } = usePalette();
  const title = useCommandSelector(store, (state) => state.mainPage().title);
  const actionsOpen = useCommandSelector(store, (state) => state.actionsOpen());
  return useSlot({
    tag: "div",
    slot: "listbox",
    render,
    ref: ref as never,
    props: {
      id: commandIds(store, id).list,
      role: "listbox",
      "aria-label": title,
      // The actions panel floats above the list; clicks must not reach rows below it.
      style: actionsOpen ? { pointerEvents: "none" } : undefined,
      children: (
        <>
          <RevealActive />
          {children ?? <Groups />}
        </>
      ),
    },
    rest,
  });
}

function StatefulListbox({
  render,
  ref,
  children,
  ...rest
}: Omit<ListboxProps, "children"> & {
  readonly children: (list: ReturnType<typeof useCommandList>) => ReactNode;
}) {
  const { store, id } = usePalette();
  const scrollRef = useContext(ScrollContext) ?? undefined;
  const list = useCommandList(store, { id, scrollRef });
  return useSlot({
    tag: "div",
    slot: "listbox",
    render,
    ref: ref as never,
    props: { ...list.getListProps(), "aria-label": list.page.title, children: children(list) },
    rest,
  });
}

export interface ListProps extends Omit<ScrollProps, "children"> {
  /** Props for the `Listbox`: `className`, `render`, handlers. */
  readonly listbox?: Omit<ListboxProps, "children">;
  /** Defaults to every section and row. Compose `Groups`, `Group`, `GroupLabel`, `Items` and `Item`. */
  readonly children?: ListboxProps["children"];
}

/** Scroll area plus listbox. Renders nothing when there are no results. */
export function List({ children, listbox, ...scroll }: ListProps) {
  const { store } = usePalette();
  const count = useCommandSelector(store, (state) => state.list().length);
  if (count === 0) return null;
  return (
    <Scroll {...scroll}>
      <Listbox {...listbox}>{children}</Listbox>
    </Scroll>
  );
}

/** Shown when the list is empty and not loading. Children default to the labels. */
export function Empty({ render, ref, children, ...rest }: PartProps<"div">) {
  const { store, labels } = usePalette();
  const state = useCommandSelector(store, (current) => current.listState());
  const element = useSlot({
    tag: "div",
    slot: "empty",
    render,
    ref: ref as never,
    props: {
      children: children ?? (
        <>
          <strong data-slot="empty-title">{labels.emptyTitle}</strong>
          <span data-slot="empty-hint">{labels.emptyHint}</span>
        </>
      ),
    },
    rest,
  });
  return state === "empty" ? element : null;
}

/** Shown while a source loads and there is nothing to show yet. */
export function Loading({ render, ref, children, ...rest }: PartProps<"div">) {
  const { store, labels } = usePalette();
  const state = useCommandSelector(store, (current) => current.listState());
  const count = useCommandSelector(store, (current) => current.list().length);
  const element = useSlot({
    tag: "div",
    slot: "loading",
    render,
    ref: ref as never,
    props: { children: children ?? labels.loading },
    rest,
  });
  return state === "loading" && count === 0 ? element : null;
}

/** Shown when a source failed. */
export function ErrorState({ render, ref, children, ...rest }: PartProps<"div">) {
  const { store, labels } = usePalette();
  const state = useCommandSelector(store, (current) => current.listState());
  const element = useSlot({
    tag: "div",
    slot: "error",
    render,
    ref: ref as never,
    props: { role: "alert", children: children ?? labels.error },
    rest,
  });
  return state === "error" ? element : null;
}

/** Requests the next page when a source has more. */
export function LoadMore({ render, ref, children, ...rest }: PartProps<"button">) {
  const { store, labels } = usePalette();
  const hasMore = useCommandSelector(store, (state) => state.hasMore());
  const element = useSlot({
    tag: "button",
    slot: "load-more",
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
