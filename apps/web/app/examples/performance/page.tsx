"use client";

import { CommandStore } from "@cmdkey/react/store";
import { useEffect, useMemo, useRef, useState } from "react";

import { CommandPalette } from "@/components/command-palette";

const COUNTS = [1_000, 5_000, 10_000, 25_000, 50_000] as const;
const WORDS = [
  "deploy",
  "rollback",
  "restart",
  "inspect",
  "archive",
  "rename",
  "merge",
  "review",
  "export",
  "import",
  "sync",
  "verify",
  "migrate",
  "cleanup",
  "publish",
  "refresh",
];
const NOUNS = [
  "service",
  "cluster",
  "database",
  "bucket",
  "pipeline",
  "queue",
  "worker",
  "gateway",
  "secret",
  "domain",
  "certificate",
  "backup",
  "region",
  "tenant",
  "report",
  "webhook",
];

function createStore(count: number, grouped: boolean) {
  const commands = Array.from({ length: count }, (_, index) => {
    const word = WORDS[index % WORDS.length] as string;
    const noun = NOUNS[Math.floor(index / WORDS.length) % NOUNS.length] as string;
    return {
      id: `cmd-${index}`,
      title: `${word[0]?.toUpperCase()}${word.slice(1)} ${noun} ${String(index + 1).padStart(5, "0")}`,
      ...(grouped ? { section: `${noun[0]?.toUpperCase()}${noun.slice(1)}s` } : {}),
      run: () => undefined,
    };
  });
  return new CommandStore({ id: "performance-example", commands });
}

/** Milliseconds from a query change to the next painted frame. */
function useRenderTiming(store: CommandStore) {
  const [ms, setMs] = useState<number | null>(null);
  const last = useRef(store.query());
  useEffect(() => {
    return store.subscribe(() => {
      if (store.query() === last.current) return;
      last.current = store.query();
      const start = performance.now();
      requestAnimationFrame(() => requestAnimationFrame(() => setMs(performance.now() - start)));
    });
  }, [store]);
  return ms;
}

function Stats({ store, count }: { store: CommandStore; count: number }) {
  const ms = useRenderTiming(store);
  const [rows, setRows] = useState(0);
  useEffect(() => {
    const id = setInterval(
      () => setRows(document.querySelectorAll("[data-slot=item]").length),
      250,
    );
    return () => clearInterval(id);
  }, []);
  return (
    <dl className="grid grid-cols-3 gap-3 text-sm">
      {[
        ["Commands", count.toLocaleString()],
        ["Rows in the DOM", rows.toLocaleString()],
        ["Last search to paint", ms == null ? "type to measure" : `${ms.toFixed(0)} ms`],
      ].map(([label, value]) => (
        <div className="rounded-lg border bg-card px-3 py-2" key={label}>
          <dt className="text-muted-foreground text-xs">{label}</dt>
          <dd className="font-medium tabular-nums">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

export default function PerformancePage() {
  const [count, setCount] = useState<number>(10_000);
  const [virtual, setVirtual] = useState(true);
  const [grouped, setGrouped] = useState(false);
  const store = useMemo(() => createStore(count, grouped), [count, grouped]);

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-3xl flex-col justify-center gap-6 px-4 py-10 sm:px-6">
      <header className="space-y-1">
        <h1 className="font-semibold text-xl tracking-tight">Performance</h1>
        <p className="text-muted-foreground text-sm">
          The home page palette over thousands of commands. Open it, type, hold the arrow keys. The
          store ranks every command on each keystroke. Windowed rows mount only what is in view and
          pin it with an inverse sticky window, so a fast scroll never shows a blank. Switch it off
          to see the cost of mounting every row.
        </p>
      </header>
      <div className="flex flex-wrap items-center gap-2">
        {COUNTS.map((value) => (
          <button
            aria-pressed={value === count}
            className="rounded-md border px-3 py-1.5 text-sm tabular-nums aria-pressed:bg-foreground aria-pressed:text-background"
            key={value}
            type="button"
            onClick={() => setCount(value)}
          >
            {value.toLocaleString()}
          </button>
        ))}
        <button
          aria-pressed={grouped}
          className="ml-auto rounded-md border px-3 py-1.5 text-sm aria-pressed:bg-foreground aria-pressed:text-background"
          type="button"
          onClick={() => setGrouped((current) => !current)}
        >
          Grouped
        </button>
        <button
          aria-pressed={virtual}
          className="rounded-md border px-3 py-1.5 text-sm aria-pressed:bg-foreground aria-pressed:text-background"
          type="button"
          onClick={() => setVirtual((current) => !current)}
        >
          Windowed rows
        </button>
        <button
          className=" rounded-md border px-3 py-1.5 text-sm"
          type="button"
          onClick={() => store.open()}
        >
          Open ⌘K
        </button>
      </div>
      <Stats count={count} store={store} />
      <CommandPalette
        flat={!grouped}
        key={`${count}-${virtual}-${grouped}`}
        store={store}
        virtual={virtual}
      />
    </main>
  );
}
