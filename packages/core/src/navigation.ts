import { type Command, type CommandKey, JUMP_STEP, type MoveDirection } from "./types.js";

export function nextActive(
  visible: readonly Command[],
  activeId: string | null,
  direction: MoveDirection,
): string | null | undefined {
  const enabled = visible.filter((command) => command.disabled !== true);
  if (enabled.length === 0) return undefined;
  if (direction === "first") return enabled[0]?.id ?? null;
  if (direction === "last") return enabled.at(-1)?.id ?? null;
  if (direction !== "next" && direction !== "previous") {
    return jump(visible, enabled, activeId, direction);
  }
  const delta = direction === "next" ? 1 : -1;
  const start = visible.findIndex((command) => command.id === activeId);
  if (start === -1) return (delta === 1 ? enabled[0] : enabled.at(-1))?.id ?? null;
  for (let step = 1; step <= visible.length; step += 1) {
    const command = visible[(start + delta * step + visible.length) % visible.length];
    if (command != null && command.disabled !== true) return command.id;
  }
  return undefined;
}

/** The clamped moves: by a fixed step, or to the start of a neighboring section. */
function jump(
  visible: readonly Command[],
  enabled: readonly Command[],
  activeId: string | null,
  direction: "forward" | "backward" | "nextSection" | "previousSection",
): string | null {
  const at = enabled.findIndex((command) => command.id === activeId);
  // Nothing active yet: forward starts at the top, backward at the bottom.
  if (at === -1) {
    const forward = direction === "forward" || direction === "nextSection";
    return (forward ? enabled[0] : enabled.at(-1))?.id ?? null;
  }
  if (direction === "forward")
    return enabled[Math.min(at + JUMP_STEP, enabled.length - 1)]?.id ?? null;
  if (direction === "backward") return enabled[Math.max(at - JUMP_STEP, 0)]?.id ?? null;

  const section = (command: Command | undefined) => command?.section ?? "";
  const current = section(enabled[at]);
  if (direction === "nextSection") {
    for (let index = at + 1; index < enabled.length; index += 1) {
      if (section(enabled[index]) !== current) return enabled[index]?.id ?? null;
    }
    return enabled.at(-1)?.id ?? null;
  }
  // The first row of the section before this one.
  let start = at;
  while (start > 0 && section(enabled[start - 1]) === current) start -= 1;
  if (start === 0) return enabled[0]?.id ?? null;
  const previous = section(enabled[start - 1]);
  let first = start - 1;
  while (first > 0 && section(enabled[first - 1]) === previous) first -= 1;
  return enabled[first]?.id ?? null;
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
