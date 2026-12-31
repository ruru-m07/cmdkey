import { describe, expect, test } from "bun:test";

import { revealItem } from "../src/reveal.js";

function rect(top: number, height: number): DOMRect {
  return {
    top,
    bottom: top + height,
    height,
    left: 0,
    right: 0,
    width: 0,
    x: 0,
    y: top,
    toJSON: () => ({}),
  };
}

describe("revealItem", () => {
  test("a windowed list snaps to the ends by aria-posinset, not by position in the DOM", () => {
    const container = document.createElement("div");
    const node = document.createElement("div");
    node.setAttribute("role", "option");
    node.setAttribute("aria-posinset", "500");
    node.setAttribute("aria-setsize", "1000");
    container.append(node);
    container.getBoundingClientRect = () => rect(0, 100);
    node.getBoundingClientRect = () => rect(40, 40);
    container.scrollTop = 123;

    // The only rendered option is first in the DOM but 500th in the list.
    revealItem(node, container);
    expect(container.scrollTop).toBe(123);

    node.setAttribute("aria-posinset", "1");
    revealItem(node, container);
    expect(container.scrollTop).toBe(0);
  });
});
