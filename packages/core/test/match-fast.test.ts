import { describe, expect, test } from "bun:test";

import { CommandStore } from "../src/index.js";
import { Ranker } from "../src/ranker.js";
import { createMemoryRankingStore, matchItem } from "../src/ranking.js";
import type { Command } from "../src/types.js";
import { normalizeQueryV1, referenceMatchItem } from "./match-reference.js";

/** A small deterministic generator, so a failure is reproducible. */
function random(seed: number): () => number {
  let state = seed;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 2 ** 32;
  };
}

const PIECES = [
  "deploy",
  "roll",
  "back",
  "Open",
  "file",
  "x",
  "ab",
  "a-b",
  "git",
  "issue",
  "My",
  "PR",
  "Éclair",
  "café",
  "cafe\u0301",
  "Straße",
  "日本語",
  "日本",
  "😀",
  "emoji",
  "ｆｕｌｌ",
  "ﬁne",
  "data_base",
  "e.g.",
  "42",
  "007",
  "new  tab",
  "Toggle",
  "System",
  "Appearance",
  "   ",
];

function phrase(next: () => number, max: number): string {
  const count = 1 + Math.floor(next() * max);
  return Array.from({ length: count }, () => PIECES[Math.floor(next() * PIECES.length)]).join(
    next() < 0.7 ? " " : next() < 0.5 ? "-" : "",
  );
}

function queryFrom(next: () => number, titles: string[]): string {
  const title = titles[Math.floor(next() * titles.length)] as string;
  const chars = Array.from(title);
  const mode = next();
  if (mode < 0.3) return chars.slice(0, 1 + Math.floor(next() * chars.length)).join("");
  if (mode < 0.6) return chars.filter(() => next() < 0.5).join("");
  if (mode < 0.8) return phrase(next, 2);
  const start = Math.floor(next() * chars.length);
  return chars.slice(start, start + 1 + Math.floor(next() * 4)).join("");
}

function corpus(next: () => number, size: number) {
  return Array.from({ length: size }, (_, index) => ({
    id: `c${index}`,
    title: phrase(next, 4),
    subtitle: next() < 0.4 ? phrase(next, 2) : undefined,
    keywords: next() < 0.3 ? [phrase(next, 2), phrase(next, 1)] : undefined,
    aliases: next() < 0.2 ? [phrase(next, 1)] : undefined,
  }));
}

describe("prepared matcher", () => {
  test("returns exactly what the v1 matcher returns", () => {
    const next = random(7);
    let compared = 0;
    let matched = 0;
    for (let round = 0; round < 40; round += 1) {
      const items = corpus(next, 60);
      const titles = items.map((item) => item.title);
      for (let q = 0; q < 40; q += 1) {
        const query = next() < 0.1 ? "" : queryFrom(next, titles);
        for (const item of items) {
          const expected = referenceMatchItem(query, item);
          expect(matchItem(query, item)).toEqual(expected);
          compared += 1;
          if (expected != null) matched += 1;
        }
      }
    }
    // The corpus must actually exercise matches, not only misses.
    expect(compared).toBeGreaterThan(90_000);
    expect(matched).toBeGreaterThan(5_000);
  });

  test("a longer query matches a subset of a shorter one, once the shorter has a letter or digit", () => {
    const next = random(11);
    let checked = 0;
    for (let round = 0; round < 30; round += 1) {
      const items = corpus(next, 60);
      const titles = items.map((item) => item.title);
      for (let q = 0; q < 40; q += 1) {
        const longer = queryFrom(next, titles);
        const chars = Array.from(longer);
        for (let cut = 0; cut <= chars.length; cut += 1) {
          const shorter = chars.slice(0, cut).join("");
          // "/" matches nothing while "/foo" matches "foo": token prefixes ignore symbols.
          // Narrowing never starts from such a query.
          if (shorter.trim() !== "" && !/[\p{L}\p{N}]/u.test(shorter)) continue;
          // The ranker compares normalized queries. "e" plus a combining accent normalizes to
          // one composed character, so "e" is not a prefix of it there.
          if (!normalizeQueryV1(longer).startsWith(normalizeQueryV1(shorter))) continue;
          for (const item of items) {
            if (referenceMatchItem(longer, item) != null) {
              expect(referenceMatchItem(shorter, item)).not.toBeNull();
              checked += 1;
            }
          }
        }
      }
    }
    expect(checked).toBeGreaterThan(10_000);
  });
});

describe("symbols", () => {
  test("a query of only symbols matches nothing, yet the same symbols plus a word match", () => {
    const item = { title: "foo" };
    expect(matchItem("/", item)).toBeNull();
    expect(matchItem("/foo", item)).not.toBeNull();
    expect(referenceMatchItem("/foo", item)).toEqual(matchItem("/foo", item));
  });
});

describe("Ranker narrowing", () => {
  test("typing, backspacing and retyping order exactly as a fresh ranker does", () => {
    const next = random(23);
    const items = corpus(next, 400);
    const commands: Command[] = items.map((item) => ({ ...item, run: () => undefined }));
    const titles = items.map((item) => item.title);
    const make = () =>
      new Ranker({
        ranking: createMemoryRankingStore(),
        scope: { subjectKey: "s", surfaceId: "x" },
        now: () => 1_700_000_000_000,
      });
    const live = make();
    for (let round = 0; round < 60; round += 1) {
      const target = queryFrom(next, titles);
      const chars = Array.from(target);
      // Type it out, then delete back a few characters, as a person does.
      const path = [
        ...chars.map((_, index) => chars.slice(0, index + 1).join("")),
        ...chars.map((_, index) => chars.slice(0, Math.max(0, chars.length - index - 1)).join("")),
      ];
      for (const query of path) {
        const expected = make()
          .order(commands, query)
          .map((command) => command.id);
        expect(live.order(commands, query).map((command) => command.id)).toEqual(expected);
      }
    }
  });

  test("explanations are still produced, for matches and exclusions, when asked", () => {
    const commands: Command[] = [
      { id: "a", title: "Alpha", run: () => undefined },
      { id: "b", title: "Beta", run: () => undefined },
    ];
    const ranker = new Ranker({
      ranking: createMemoryRankingStore(),
      scope: { subjectKey: "s", surfaceId: "x" },
      now: () => 1_700_000_000_000,
    });
    const explanations = ranker.explainRanking(commands, "alp");
    expect(explanations.map((entry) => [entry.candidateId, entry.eligible])).toEqual([
      ["a", true],
      ["b", false],
    ]);
  });
});

describe("store reads on a long list", () => {
  const many = (count: number) =>
    new CommandStore({
      commands: Array.from({ length: count }, (_, index) => ({
        id: `c${index}`,
        title: `Command ${index}`,
        shortcut: index === 7 ? "mod+7" : undefined,
        run: () => undefined,
      })),
    });

  test("an item keeps its identity while it stays in the list across queries", () => {
    const store = many(500);
    store.open();
    const before = store.list().find((item) => item.id === "c42");
    store.setQuery("command 4");
    const during = store.list().find((item) => item.id === "c42");
    store.setQuery("");
    const after = store.list().find((item) => item.id === "c42");
    expect(during).toBe(before);
    expect(after).toBe(before);
  });

  test("the footer is one answer for repeated reads, and follows the active row", () => {
    const store = many(500);
    store.open();
    const first = store.footer();
    expect(store.footer()).toBe(first);
    expect(first.actions[0]?.role).toBe("primary");
    expect(first.actions.some((action) => action.id === "c7" && action.role === "shortcut")).toBe(
      true,
    );
    store.move("next");
    const moved = store.footer();
    expect(moved).not.toBe(first);
    expect(moved.actions[0]?.id).toBe("c1");
  });
});
