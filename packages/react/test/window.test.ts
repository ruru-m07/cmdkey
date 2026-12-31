import { describe, expect, test } from "bun:test";

import { computeWindow, createRowLayout, rowAtOffset, stickyInset } from "../src/window.js";

const uniform = (count: number, height = 40) => createRowLayout(count, () => height);

describe("row layout", () => {
  test("offsets are running sums and total is the last one", () => {
    const layout = createRowLayout(4, (index) => (index === 1 ? 32 : 40));
    expect([...layout.offsets]).toEqual([0, 40, 72, 112, 152]);
    expect(layout.total).toBe(152);
  });

  test("rowAtOffset finds the row containing a position, clamped to the list", () => {
    const layout = createRowLayout(4, (index) => (index === 1 ? 32 : 40));
    expect(rowAtOffset(layout, 0)).toBe(0);
    expect(rowAtOffset(layout, 39.9)).toBe(0);
    expect(rowAtOffset(layout, 40)).toBe(1);
    expect(rowAtOffset(layout, 71)).toBe(1);
    expect(rowAtOffset(layout, 72)).toBe(2);
    expect(rowAtOffset(layout, 99999)).toBe(3);
    expect(rowAtOffset(layout, -5)).toBe(0);
    expect(rowAtOffset(uniform(0), 10)).toBe(-1);
  });
});

describe("computeWindow", () => {
  test("covers the viewport plus overscan on each side", () => {
    const layout = uniform(1000);
    const window = computeWindow(layout, 4000, 400, 10);
    // Rows 100..109 are visible. Overscan adds 10 each side.
    expect(window.start).toBe(90);
    expect(window.end).toBe(120);
    expect(window.offsetTop).toBe(90 * 40);
    expect(window.height).toBe(30 * 40);
  });

  test("clamps at both ends of the list", () => {
    const layout = uniform(1000);
    expect(computeWindow(layout, 0, 400, 10)).toMatchObject({ start: 0, end: 20, offsetTop: 0 });
    const bottom = computeWindow(layout, layout.total - 400, 400, 10);
    expect(bottom.end).toBe(1000);
    expect(bottom.start).toBe(980);
    expect(computeWindow(layout, 10 ** 9, 400, 10).end).toBe(1000);
  });

  test("a short list is mounted whole", () => {
    expect(computeWindow(uniform(5), 0, 400, 10)).toMatchObject({ start: 0, end: 5, height: 200 });
  });

  test("an empty list has an empty window", () => {
    expect(computeWindow(uniform(0), 0, 400)).toEqual({
      start: 0,
      end: 0,
      offsetTop: 0,
      height: 0,
    });
  });

  test("handles mixed row heights", () => {
    // 100 sections of one 32px label then three 40px rows.
    const layout = createRowLayout(400, (index) => (index % 4 === 0 ? 32 : 40));
    const window = computeWindow(layout, layout.total / 2, 400, 4);
    expect(window.start).toBeGreaterThan(0);
    expect(window.height).toBe(
      (layout.offsets[window.end] as number) - (layout.offsets[window.start] as number),
    );
    // The visible band is inside the window.
    expect(layout.offsets[window.start] as number).toBeLessThanOrEqual(layout.total / 2);
    expect(layout.offsets[window.end] as number).toBeGreaterThanOrEqual(layout.total / 2 + 400);
  });
});

describe("stickyInset", () => {
  test("is negative when the window is taller than the viewport, and never positive", () => {
    expect(stickyInset(1200, 400)).toBe(-800);
    expect(stickyInset(300, 400)).toBe(0);
    expect(stickyInset(400, 400)).toBe(0);
  });
});
