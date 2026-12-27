"use client";

import { useCommandStore } from "@cmdkey/react";
import { type CommandPaletteClassNames, Palette } from "@cmdkey/ui";
import { useEffect, useRef, useState } from "react";

import { createCommands, type RunEvent } from "./commands";
import {
  Preview,
  ResultCount,
  Results,
  SearchIcon,
  SpotlightActions,
  SpotlightFooter,
  useRefocusSearch,
} from "./panes";

/**
 * `Palette.Confirmation` renders in a portal and takes no `className`, so its look comes
 * from the theme object on `Palette.Root`. Every other part is styled where it is used.
 */
const THEME: CommandPaletteClassNames = {
  confirmBackdrop: "z-60 bg-violet-950/20 backdrop-blur-sm",
  confirmViewport: "z-60 p-4",
  confirmPopup:
    "w-full max-w-sm space-y-2 rounded-3xl bg-white p-6 text-slate-900 shadow-2xl ring-1 ring-slate-900/10",
  confirmTitle: "font-semibold text-xl tracking-tight",
  confirmDescription: "text-pretty text-slate-500 text-sm",
  confirmActions: "flex justify-end gap-2 pt-4",
  confirmCancel:
    "h-10 rounded-full px-4 font-medium text-slate-600 text-sm hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-violet-500",
  confirmAccept:
    "h-10 rounded-full bg-rose-600 px-4 font-semibold text-sm text-white shadow-md shadow-rose-600/25 hover:bg-rose-700",
};

/**
 * Acceptance build: a Spotlight-style launcher that shares nothing with the
 * Raycast-like preset. It renders inline (no dialog, no portal), splits the card
 * into results and a live preview, and styles every part with Tailwind classes.
 * Only the public exports of `@cmdkey/ui` and `@cmdkey/react` are used.
 */
export default function SpotlightPage() {
  const [runs, setRuns] = useState<readonly RunEvent[]>([]);
  const record = useRef((event: Omit<RunEvent, "at">) =>
    setRuns((current) => [{ ...event, at: Date.now() }, ...current].slice(0, 5)),
  );
  const store = useCommandStore({
    id: "spotlight-example",
    title: "Spotlight",
    commands: createCommands((event) => record.current(event)),
  });

  const [search, setSearch] = useState<HTMLInputElement | null>(null);
  useRefocusSearch(store, search);

  // The store starts closed. An inline palette is always open.
  useEffect(() => {
    store.open();
  }, [store]);

  return (
    <main className="min-h-dvh bg-linear-to-br from-amber-50 via-rose-50 to-sky-100 px-4 py-8 text-slate-900 selection:bg-violet-200 selection:text-violet-950 sm:py-10">
      <div className="mx-auto w-full max-w-4xl">
        <header className="mb-6 text-center">
          <p className="font-semibold text-violet-600 text-xs uppercase tracking-[0.2em]">
            CmdKey acceptance build
          </p>
          <h1 className="mt-2 font-semibold text-4xl tracking-tight sm:text-5xl">Spotlight</h1>
          <p className="mx-auto mt-3 max-w-xl text-pretty text-slate-600">
            An inline, two-pane launcher composed from the same parts as the preset. Type to search,
            arrow keys to move, and watch the preview follow.
          </p>
        </header>

        <Palette.Root classNames={THEME} store={store}>
          <Palette.Surface
            className="overflow-hidden rounded-3xl bg-white text-left shadow-[0_40px_100px_-30px_rgba(91,33,182,0.35),0_8px_24px_-12px_rgba(15,23,42,0.18)] outline-none ring-1 ring-slate-900/5"
            render={<section aria-label="Spotlight" />}
            tabIndex={-1}
          >
            <Palette.Header className="flex items-center gap-4 border-slate-100 border-b px-7 py-5">
              <SearchIcon />
              <Palette.Search
                ref={setSearch}
                className="min-w-0 flex-1 bg-transparent font-medium text-2xl text-slate-900 tracking-tight outline-none placeholder:font-normal placeholder:text-slate-300"
                placeholder="Search apps, actions and settings"
              />
              <ResultCount store={store} />
            </Palette.Header>
            <Palette.Status />
            <Palette.Notice className="mx-5 my-3 rounded-2xl bg-rose-50 px-4 py-3 text-rose-700 text-sm ring-1 ring-rose-200" />
            <div className="grid h-[35rem] md:grid-cols-[5fr_6fr]">
              <Results store={store} />
              <Preview store={store} />
            </div>
            <SpotlightFooter />
            <SpotlightActions />
          </Palette.Surface>
          <Palette.Confirmation />
        </Palette.Root>

        <section aria-label="Activity" className="mt-8 text-center text-slate-500 text-sm">
          {runs.length === 0 ? (
            <p>Run a command and it shows up here.</p>
          ) : (
            <ul aria-live="polite" className="inline-flex flex-col gap-1.5" data-testid="runs">
              {runs.map((run, index) => (
                <li
                  className={index === 0 ? "font-medium text-violet-700" : "text-slate-400"}
                  key={run.at}
                >
                  {run.title}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </main>
  );
}
