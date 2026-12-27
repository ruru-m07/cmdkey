import type { Command, CommandKey, MoveDirection } from "./types.js";

export function nextActive(
  visible: readonly Command[],
  activeId: string | null,
  direction: MoveDirection,
): string | null | undefined {
  const enabled = visible.filter((command) => command.disabled !== true);
  if (enabled.length === 0) return undefined;
  if (direction === "first") return enabled[0]?.id ?? null;
  if (direction === "last") return enabled.at(-1)?.id ?? null;
  const delta = direction === "next" ? 1 : -1;
  const start = visible.findIndex((command) => command.id === activeId);
  if (start === -1) return (delta === 1 ? enabled[0] : enabled.at(-1))?.id ?? null;
  for (let step = 1; step <= visible.length; step += 1) {
    const command = visible[(start + delta * step + visible.length) % visible.length];
    if (command != null && command.disabled !== true) return command.id;
  }
  return undefined;
}

export function matchShortcut(shortcut: string, event: CommandKey): boolean {
  const parts = shortcut
    .toLowerCase()
    .split("+")
    .filter((part) => part.length > 0);
  const key = parts.at(-1);
  if (key == null) return false;
  let mod = false;
  let alt = false;
  let shift = false;
  for (const part of parts.slice(0, -1)) {
    if (part === "mod" || part === "meta" || part === "ctrl") mod = true;
    else if (part === "alt" || part === "opt") alt = true;
    else if (part === "shift") shift = true;
    else return false;
  }
  if (event.key.toLowerCase() !== key) return false;
  if (mod !== (event.metaKey === true || event.ctrlKey === true)) return false;
  if (alt !== (event.altKey === true)) return false;
  if (shift !== (event.shiftKey === true)) return false;
  return true;
}
