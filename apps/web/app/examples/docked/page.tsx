"use client";

import { useActivity } from "./activity";
import { DockedPalette } from "./docked-palette";
import { QuickSwitcher } from "./quick-switcher";

export default function DockedExamplePage() {
  const activity = useActivity();
  return (
    <div className="flex h-dvh bg-muted/30 text-foreground">
      <aside
        aria-label="Sidebar"
        className="flex w-[360px] shrink-0 flex-col border-r bg-card"
        data-testid="sidebar"
      >
        <div className="flex h-12 shrink-0 items-center gap-2.5 border-b px-4">
          <span className="grid size-6 place-items-center rounded-md bg-foreground text-xs font-bold text-background">
            A
          </span>
          <span className="text-sm font-medium">Acme workspace</span>
        </div>
        <div className="min-h-0 flex-1">
          <DockedPalette />
        </div>
      </aside>

      <main className="min-w-0 flex-1 overflow-y-auto p-8">
        <div className="mx-auto max-w-2xl space-y-8">
          <header className="space-y-1">
            <p className="text-xs font-medium tracking-wider text-muted-foreground uppercase">
              Docked example
            </p>
            <h1 className="text-2xl font-semibold tracking-tight">Quarterly roadmap</h1>
            <p className="text-sm leading-6 text-muted-foreground">
              The sidebar is a command palette, always open, with its search field under the list.
              Press <kbd className="rounded border bg-background px-1 font-mono text-xs">⌘K</kbd>{" "}
              for the actions of the highlighted row. A second palette with its own store sits
              below.
            </p>
          </header>

          <section aria-labelledby="activity-title" className="space-y-2">
            <h2 className="text-sm font-medium" id="activity-title">
              Activity
            </h2>
            <ol
              aria-live="polite"
              className="min-h-24 space-y-1 rounded-xl border bg-card p-3 text-sm"
              data-testid="activity"
            >
              {activity.length === 0 ? (
                <li className="text-muted-foreground">Run a command to see it here.</li>
              ) : (
                activity.map((entry) => (
                  <li className="flex gap-2" key={entry.id}>
                    <span className="w-28 shrink-0 truncate text-muted-foreground">
                      {entry.source}
                    </span>
                    <span>{entry.message}</span>
                  </li>
                ))
              )}
            </ol>
          </section>

          <section aria-labelledby="quick-title" className="max-w-sm space-y-2">
            <h2 className="text-sm font-medium" id="quick-title">
              Quick switcher
              <span className="ml-2 font-normal text-muted-foreground">second store, ⌘J</span>
            </h2>
            <QuickSwitcher />
          </section>
        </div>
      </main>
    </div>
  );
}
