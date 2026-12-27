"use client";

import { useCommandSelector } from "@cmdkey/react";
import type { CommandStore } from "@cmdkey/react/store";

import { Button } from "@/components/ui/button";

export function Confirmation({ store }: { readonly store: CommandStore }) {
  const confirmation = useCommandSelector(store, (state) => state.confirmation());
  if (confirmation == null) return null;
  const isDiscard = confirmation.kind === "discard";

  return (
    <div className="absolute inset-x-3 top-1/2 z-30 -translate-y-1/2 rounded-xl border border-border bg-background p-5 shadow-[0_0_0_100vmax_rgb(0_0_0/0.1)] sm:inset-x-12">
      <h2 className="text-pretty text-lg font-semibold tracking-tight text-foreground">
        {confirmation.title}
      </h2>
      <p className="mt-2 text-pretty text-sm leading-6 text-muted-foreground">
        {isDiscard
          ? "Your unsaved form changes will be discarded."
          : "This action cannot be undone. Confirm only if you want to continue."}
      </p>
      <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button type="button" variant="outline" onClick={() => store.cancelConfirmation()}>
          {isDiscard ? "Keep editing" : "Cancel"}
        </Button>
        <Button type="button" onClick={() => void store.confirm()}>
          {isDiscard ? "Discard changes" : "Confirm action"}
        </Button>
      </div>
    </div>
  );
}
