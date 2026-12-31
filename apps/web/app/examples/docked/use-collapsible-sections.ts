"use client";

import { useCommandSelector } from "@cmdkey/react";
import type { Command, CommandStore } from "@cmdkey/react/store";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

const NONE: ReadonlySet<string> = new Set();

/**
 * Collapsible sections for a palette whose store has no such concept.
 *
 * Hiding rows in the markup is not enough. `store.move()` walks every row of
 * `list()`, so an arrow key would land on a row nobody can see and Enter would
 * run it. The store skips rows that are `disabled`, and `register()` on an id
 * that exists replaces the command in place (same position, same section). So a
 * collapsed section is expressed as "every command in it is disabled", and the
 * render step simply does not draw those rows.
 *
 * While the query is not empty every section is open: a search that hides its
 * own matches reads as "no results".
 */
export function useCollapsibleSections(store: CommandStore, commands: readonly Command[]) {
  const [collapsed, setCollapsed] = useState<ReadonlySet<string>>(NONE);
  const query = useCommandSelector(store, (state) => state.mainPage().query);
  const hidden = query.length > 0 ? NONE : collapsed;
  const byId = useMemo(() => new Map(commands.map((command) => [command.id, command])), [commands]);
  // Which commands are currently registered as disabled, so unchanged ones are left alone.
  const applied = useRef(new Map<string, boolean>());

  useEffect(() => {
    store.batch(() => {
      for (const command of commands) {
        const disabled =
          command.disabled === true || (command.section != null && hidden.has(command.section));
        if ((applied.current.get(command.id) ?? command.disabled === true) === disabled) continue;
        applied.current.set(command.id, disabled);
        store.register({ ...command, disabled });
      }
      // The active row has to be one the user can see. `register` does not move it.
      if (store.actionsOpen() || store.mainPage().kind !== "list") return;
      const active = store.activeId();
      const section = active == null ? undefined : byId.get(active)?.section;
      if (section == null || !hidden.has(section)) return;
      const next = store.list().find((item) => !item.disabled);
      if (next != null) store.setActive(next.id);
    });
  }, [store, commands, byId, hidden]);

  const toggle = useCallback((section: string) => {
    setCollapsed((current) => {
      const next = new Set(current);
      if (next.has(section)) next.delete(section);
      else next.add(section);
      return next;
    });
  }, []);

  return {
    /** Sections whose rows are not drawn right now. */
    hidden,
    /** The user's choice, which is not the same as `hidden` while a query is typed. */
    collapsed,
    searching: query.length > 0,
    toggle,
  };
}
