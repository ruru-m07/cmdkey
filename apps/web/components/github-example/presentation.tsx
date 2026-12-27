"use client";

import type { CommandItem } from "@cmdkey/react/store";
import { GitPullRequest } from "lucide-react";

import { actionIcon, commandAccessory, commandIcon } from "./icons";

function calculate(query: string): { readonly expression: string; readonly result: string } | null {
  const match = query.match(/^\s*(-?\d+(?:\.\d+)?)\s*([+*/-])\s*(-?\d+(?:\.\d+)?)\s*$/);
  if (!match) return null;

  const [, leftText, operator, rightText] = match;
  if (leftText == null || operator == null || rightText == null) return null;
  const left = Number(leftText);
  const right = Number(rightText);
  if (!Number.isFinite(left) || !Number.isFinite(right)) return null;

  const value =
    operator === "+"
      ? left + right
      : operator === "-"
        ? left - right
        : operator === "*"
          ? left * right
          : right === 0
            ? Number.NaN
            : left / right;
  if (!Number.isFinite(value)) return null;

  return { expression: `${left} ${operator} ${right}`, result: String(value) };
}

export function renderGithubIcon(item: CommandItem) {
  if (item.id.startsWith("pull-requests/")) {
    return <GitPullRequest size={16} strokeWidth={1.75} />;
  }
  const Icon = commandIcon(item.id);
  if (Icon) return <Icon size={16} strokeWidth={1.75} />;
  return "⌘";
}

export function renderGithubActionIcon(item: CommandItem) {
  const Icon = actionIcon(item.id);
  if (!Icon) return null;
  return <Icon />;
}

export function renderGithubAccessory(item: CommandItem) {
  const accessory = item.id.startsWith("pull-requests/")
    ? "Pull Request"
    : commandAccessory(item.id);
  if (!accessory) return null;
  return (
    <span className="hidden shrink-0 text-[0.6875rem] font-medium text-muted-foreground group-data-active:text-canvas/70 sm:inline">
      {accessory}
    </span>
  );
}

export function renderGithubAnnotation(query: string) {
  const calculation = calculate(query);
  if (!calculation) return null;

  return (
    <section className="mx-2 mt-2 overflow-hidden rounded-md border border-border-strong bg-panel-raised">
      <div className="flex items-center justify-between border-b border-border px-3 py-1.5 text-[0.625rem] font-medium tracking-[0.12em] text-muted-foreground uppercase">
        <span>Calculator</span>
        <span>Custom annotation</span>
      </div>
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 px-4 py-4 text-center">
        <strong className="text-lg text-foreground">{calculation.expression}</strong>
        <span className="text-lg text-muted-foreground" aria-hidden="true">
          →
        </span>
        <strong className="text-lg text-foreground">{calculation.result}</strong>
      </div>
    </section>
  );
}
