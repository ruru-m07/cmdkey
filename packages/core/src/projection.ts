import type { PageSpec } from "./session.js";
import type { Command, CommandItem, CommandPage, Footer, FooterAction } from "./types.js";

/** Read models. Each returns the same reference while its content is unchanged. */

export interface PageCache {
  readonly id: string;
  readonly kind: CommandPage["kind"];
  readonly title: string;
  readonly description?: string;
  readonly renderKey?: string;
  readonly query: string;
  readonly canGoBack: boolean;
  readonly page: CommandPage;
}

export function readPage(
  cache: PageCache | null,
  spec: PageSpec,
  query: string,
  canGoBack: boolean,
): PageCache {
  if (
    cache != null &&
    cache.id === spec.id &&
    cache.kind === spec.kind &&
    cache.title === spec.title &&
    cache.description === spec.description &&
    cache.renderKey === spec.renderKey &&
    cache.query === query &&
    cache.canGoBack === canGoBack
  ) {
    return cache;
  }
  const page: CommandPage = {
    kind: spec.kind,
    title: spec.title,
    query,
    canGoBack,
    ...(spec.description != null ? { description: spec.description } : {}),
    ...(spec.renderKey != null ? { renderKey: spec.renderKey } : {}),
  };
  return {
    id: spec.id,
    kind: spec.kind,
    title: spec.title,
    description: spec.description,
    renderKey: spec.renderKey,
    query,
    canGoBack,
    page,
  };
}

export function sameFooter(left: Footer, right: Footer): boolean {
  if (left.more !== right.more || left.actions.length !== right.actions.length) return false;
  for (let index = 0; index < left.actions.length; index += 1) {
    const current = left.actions[index];
    const next = right.actions[index];
    if (current == null || next == null) return false;
    if (
      current.id !== next.id ||
      current.title !== next.title ||
      current.shortcut !== next.shortcut ||
      current.role !== next.role
    ) {
      return false;
    }
  }
  return true;
}

export function footerAction(
  id: string,
  title: string,
  shortcut: string | undefined,
  role: FooterAction["role"],
): FooterAction {
  return shortcut == null ? { id, title, role } : { id, title, shortcut, role };
}

export function project(
  commands: readonly Command[],
  cache: Map<string, CommandItem>,
): readonly CommandItem[] {
  const items: CommandItem[] = [];
  const seen = new Set<string>();
  for (const command of commands) {
    seen.add(command.id);
    const current = cache.get(command.id);
    const item = current != null && sameItem(current, command) ? current : toItem(command);
    cache.set(command.id, item);
    items.push(item);
  }
  for (const id of cache.keys()) {
    if (!seen.has(id)) cache.delete(id);
  }
  return items;
}

function toItem(command: Command): CommandItem {
  return {
    id: command.id,
    title: command.title,
    subtitle: command.subtitle,
    section: command.section,
    shortcut: command.shortcut,
    disabled: command.disabled === true,
  };
}

function sameItem(item: CommandItem, command: Command): boolean {
  return (
    item.title === command.title &&
    item.subtitle === command.subtitle &&
    item.section === command.section &&
    item.shortcut === command.shortcut &&
    item.disabled === (command.disabled === true)
  );
}
