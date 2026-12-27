"use client";

import { EmojiPicker } from "./picker";

export default function EmojiGridPage() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-3xl flex-col justify-center gap-6 px-4 py-10 sm:px-6">
      <header className="space-y-1">
        <h1 className="font-semibold text-xl tracking-tight">Emoji grid</h1>
        <p className="text-muted-foreground text-sm">
          A command palette with no dialog, no list and none of the preset parts: a CSS grid built
          from the headless hooks in{" "}
          <code className="font-mono text-foreground">@cmdkey/react</code>.
        </p>
      </header>
      <EmojiPicker />
    </main>
  );
}
