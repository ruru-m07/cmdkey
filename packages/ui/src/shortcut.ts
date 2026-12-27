function isApple(): boolean {
  return typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform);
}

/** `mod+k` is Command on Apple platforms and Control elsewhere. */
export function formatShortcut(shortcut: string | undefined): string {
  if (shortcut == null || shortcut.length === 0) return "↵";
  const apple = isApple();
  return shortcut
    .split("+")
    .filter((part) => part.length > 0)
    .map((part) => {
      const name = part.toLowerCase();
      if (name === "mod") return apple ? "⌘" : "Ctrl";
      if (name === "meta") return "⌘";
      if (name === "ctrl") return apple ? "⌃" : "Ctrl";
      if (name === "alt" || name === "opt") return apple ? "⌥" : "Alt";
      if (name === "shift") return "⇧";
      if (name === "enter") return "↵";
      if (name === "space") return "Space";
      return part.length === 1 ? part.toUpperCase() : part;
    })
    .join(apple ? " " : "+");
}

/** Matches `mod+k` style bindings against a keyboard event. */
export function matchesHotkey(event: KeyboardEvent, hotkey: string): boolean {
  const apple = isApple();
  const parts = hotkey.toLowerCase().split("+");
  const key = parts.at(-1);
  if (key == null || event.key.toLowerCase() !== key) return false;
  const wants = new Set(parts.slice(0, -1));
  const mod = wants.has("mod");
  const meta = wants.has("meta") || (mod && apple);
  const ctrl = wants.has("ctrl") || (mod && !apple);
  return (
    event.metaKey === meta &&
    event.ctrlKey === ctrl &&
    event.altKey === (wants.has("alt") || wants.has("opt")) &&
    event.shiftKey === wants.has("shift")
  );
}
