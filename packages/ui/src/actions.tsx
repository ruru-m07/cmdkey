"use client";

import { useCommandActions, useCommandItem } from "@cmdkey/react";
import type { CommandItem } from "@cmdkey/react/store";
import { memo, type ReactNode, type RefObject, useRef } from "react";
import { ItemContext, type ItemState, useEntry, usePalette } from "./context.js";
import { Kbd } from "./footer.js";
import { type PartProps, useSlot } from "./part.js";

export interface ActionItemProps extends Omit<PartProps<"div", ItemState>, "children"> {
  /** Defaults to the row of the surrounding `ActionItems` template. */
  readonly item?: CommandItem;
  /** Row content. Defaults to the title and its shortcut. */
  readonly children?: ReactNode | ((item: CommandItem, state: ItemState) => ReactNode);
}

/** One row of the actions panel. */
export const ActionItem = memo(function ActionItem({
  item: explicit,
  render,
  ref,
  children,
  ...rest
}: ActionItemProps) {
  const item = useEntry(ItemContext, explicit, "ActionItem", "ActionItems");
  const { store, id } = usePalette();
  const row = useCommandItem(store, item, { id, actions: true });
  const state = { active: row.active };
  const content =
    typeof children === "function"
      ? children(item, state)
      : (children ?? (
          <>
            <span data-slot="action-title">{item.title}</span>
            {item.shortcut ? <Kbd shortcut={item.shortcut} /> : null}
          </>
        ));
  return useSlot({
    tag: "div",
    slot: "action-item",
    render,
    ref: ref as never,
    state,
    props: { ...row.getItemProps(), children: content },
    rest,
  });
});

/** Renders its children once per action. With no children, a plain `ActionItem`. */
export function ActionItems({ children }: { readonly children?: ReactNode }) {
  const { store, id } = usePalette();
  const actions = useCommandActions(store, { id });
  return actions.items.map((item) => (
    <ItemContext key={item.id} value={item}>
      {children ?? <ActionItem />}
    </ItemContext>
  ));
}

/** The search field of the actions panel. It takes focus when the panel opens. */
export function ActionsSearch({ render, ref, ...rest }: PartProps<"input">) {
  const { store, labels, id } = usePalette();
  const actions = useCommandActions(store, { id });
  return useSlot({
    tag: "input",
    slot: "action-search",
    render,
    ref: ref as never,
    props: {
      ...actions.getSearchProps(),
      "aria-label": labels.actionsSearch,
      placeholder: labels.actionsSearch,
    },
    rest,
  });
}

/** The listbox of the actions panel. It keeps the active row visible. */
export function ActionsList({ render, ref, children, ...rest }: PartProps<"div">) {
  const { store, labels, id } = usePalette();
  const listRef = useRef<HTMLDivElement>(null);
  const actions = useCommandActions(store, { id, scrollRef: listRef });
  return useSlot({
    tag: "div",
    slot: "action-list",
    render,
    ref: [ref as never, listRef as never],
    props: {
      ...actions.getListProps(),
      "aria-label": labels.actionsPanel,
      style: { overflowY: "auto", overscrollBehavior: "contain" },
      children: children ?? <ActionItems />,
    },
    rest,
  });
}

/** Shown when no action matches the search. */
export function ActionsEmpty({ render, ref, children, ...rest }: PartProps<"div">) {
  const { store, labels, id } = usePalette();
  const actions = useCommandActions(store, { id });
  const element = useSlot({
    tag: "div",
    slot: "action-empty",
    render,
    ref: ref as never,
    props: { children: children ?? labels.actionsEmpty },
    rest,
  });
  return actions.items.length === 0 ? element : null;
}

export interface ActionsProps extends Omit<PartProps<"section">, "children"> {
  /**
   * Defaults to `ActionsSearch`, `ActionsList` and `ActionsEmpty`. A function gets the hook
   * state plus a `listRef` to put on the element that scrolls.
   */
  readonly children?:
    | ReactNode
    | ((
        actions: ReturnType<typeof useCommandActions> & {
          readonly listRef: RefObject<HTMLDivElement | null>;
        },
      ) => ReactNode);
}

/**
 * The second stack: a search field and list over the active command's actions.
 * It floats over the list and never replaces it. Renders nothing while closed.
 */
export function Actions({ render, ref, children, ...rest }: ActionsProps) {
  const { store, labels, id } = usePalette();
  const listRef = useRef<HTMLDivElement>(null);
  const actions = useCommandActions(store, { id, scrollRef: listRef });
  const body =
    typeof children === "function"
      ? children({ ...actions, listRef })
      : (children ?? (
          <>
            <ActionsSearch />
            <ActionsList />
            <ActionsEmpty />
          </>
        ));
  const element = useSlot({
    tag: "section",
    slot: "action-panel",
    render,
    ref: ref as never,
    props: { "aria-label": labels.actionsPanel, children: body },
    rest,
  });
  return actions.open ? element : null;
}
