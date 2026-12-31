import { describe, expect, test } from "bun:test";

import { readSelection, type SelectionCache } from "../src/selection.js";

function cache<T>(): SelectionCache<T> {
  return { ready: false, value: undefined };
}

describe("readSelection", () => {
  test("an unchanged selection keeps the previous reference", () => {
    const seen = cache<{ readonly id: string }>();
    const first = { id: "inbox" };
    const selected = readSelection(seen, first);

    expect(readSelection(seen, first)).toBe(selected);
    expect(readSelection(seen, { id: "inbox" }, (left, right) => left.id === right.id)).toBe(
      selected,
    );
  });

  test("a cached undefined is distinct from an empty cache", () => {
    const seen = cache<null>();
    const loose = (left: null | undefined, right: null | undefined) =>
      (left === undefined || left === null) && (right === undefined || right === null);

    expect(readSelection(seen, null, loose)).toBeNull();
    expect(readSelection(seen, null, loose)).toBeNull();

    const cleared = cache<undefined>();
    expect(readSelection(cleared, undefined)).toBeUndefined();
    expect(cleared.ready).toBe(true);
    expect(readSelection(cleared, undefined)).toBeUndefined();
  });

  test("a different selection replaces the cache", () => {
    const seen = cache<string>();

    expect(readSelection(seen, "inbox")).toBe("inbox");
    expect(readSelection(seen, "settings")).toBe("settings");
    expect(readSelection(seen, "settings")).toBe("settings");
  });
});
