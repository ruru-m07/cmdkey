"use client";

import { useCommandStore } from "@cmdkey/react";
import { CommandPalette } from "@cmdkey/ui";
import "@cmdkey/ui/styles.css";

/**
 * Zero styling: one import and one component. The stylesheet is optional, uses CSS
 * variables (`--cmdkey-*`) and loses to any class you write, so this is also the
 * starting point for a palette you then restyle by composing `Palette.*` parts.
 */
export default function DefaultPaletteExample() {
  const store = useCommandStore({
    id: "default-example",
    title: "Commands",
    commands: [
      {
        id: "new-file",
        title: "New file",
        section: "File",
        shortcut: "mod+n",
        run: () => undefined,
      },
      { id: "open", title: "Open…", section: "File", shortcut: "mod+o", run: () => undefined },
      { id: "save", title: "Save", section: "File", shortcut: "mod+s", run: () => undefined },
      { id: "theme", title: "Toggle theme", section: "View", run: () => undefined },
      {
        id: "wipe",
        title: "Delete everything",
        section: "Danger",
        destructive: true,
        run: () => undefined,
      },
    ],
  });
  return (
    <main className="grid min-h-dvh place-content-center gap-4 p-8 text-center">
      <h1 className="text-xl font-semibold">Default look</h1>
      <p className="text-sm text-muted-foreground">
        <code>import "@cmdkey/ui/styles.css"</code> and <code>{"<CommandPalette store />"}</code>.
      </p>
      <button className="rounded-md border px-3 py-2" type="button" onClick={() => store.open()}>
        Open (⌘K)
      </button>
      <CommandPalette store={store} />
    </main>
  );
}
