"use client";

import { formatShortcut, useCommandActions, useCommandItem } from "@cmdkey/react";
import type { CommandItem } from "@cmdkey/react/store";
import { memo, type ReactNode, type RefObject, useRef } from "react";

import { usePalette } from "./context.js";
import { type PartProps, useSlot } from "./part.js";

export interface ActionItemProps extends Omit<PartProps<"div", { active: boolean }>, "children"> {
  readonly item: CommandItem;
  readonly children?: ReactNode | ((state: { readonly active: boolean }) => ReactNode);
}

/** One row of the actions panel. */
export const ActionItem = memo(function ActionItem({
  item,
  className,
  render,
  ref,
  children,
  ...rest
}: ActionItemProps) {
  const { store, classNames, renderActionItem, id } = usePalette();
  const row = useCommandItem(store, item, { id, actions: true });
  const state = { active: row.active };
  const content =
    typeof children === "function"
      ? children(state)
      : (children ??
        renderActionItem?.(item, state) ?? (
          <>
            <span>{item.title}</span>
            {item.shortcut ? (
              <kbd className={classNames.kbd}>{formatShortcut(item.shortcut)}</kbd>
            ) : null}
          </>
        ));
  return useSlot({
    tag: "div",
    slot: "action-item",
    className,
    fallback: classNames.actionItem,
    render,
    ref: ref as never,
    state,
    props: { ...row.getItemProps(), children: content },
    rest,
  });
});

export interface ActionsProps extends Omit<PartProps<"section">, "children"> {
  /** Defaults to a search field, the rows and an empty message. */
  readonly children?:
    | ReactNode
    | ((
        actions: ReturnType<typeof useCommandActions> & {
          /** Put this on the element that scrolls so the active row stays visible. */
          readonly listRef: RefObject<HTMLDivElement | null>;
        },
      ) => ReactNode);
}

/**
 * The second stack: a search field and list over the active command's actions.
 * It floats over the list and never replaces it. Renders nothing while closed.
 */
export function Actions({ className, render, ref, children, ...rest }: ActionsProps) {
  const { store, classNames, labels, id } = usePalette();
  const listRef = useRef<HTMLDivElement>(null);
  const actions = useCommandActions(store, { id, scrollRef: listRef });

  const body =
    typeof children === "function"
      ? children({ ...actions, listRef })
      : (children ?? (
          <>
            <input
              aria-label={labels.actionsSearch}
              className={classNames.actionSearch}
              data-slot="action-search"
              // biome-ignore lint/a11y/noAutofocus: opening the panel is a request to type in it.
              autoFocus
              placeholder={labels.actionsSearch}
              {...actions.getSearchProps()}
            />
            <div
              aria-label={labels.actionsPanel}
              className={classNames.actionList}
              data-slot="action-list"
              ref={listRef}
              role="listbox"
              style={{ overflowY: "auto", overscrollBehavior: "contain" }}
              {...actions.getListProps()}
            >
              {actions.items.map((item) => (
                <ActionItem item={item} key={item.id} />
              ))}
            </div>
            {actions.items.length === 0 ? (
              <div className={classNames.actionEmpty} data-slot="action-empty">
                {labels.actionsEmpty}
              </div>
            ) : null}
          </>
        ));

  const element = useSlot({
    tag: "section",
    slot: "action-panel",
    className,
    fallback: classNames.actionPanel,
    render,
    ref: ref as never,
    props: { "aria-label": labels.actionsPanel, children: body },
    rest,
  });
  return actions.open ? element : null;
}
