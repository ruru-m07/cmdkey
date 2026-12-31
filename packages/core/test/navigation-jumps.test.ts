import { describe, expect, test } from "bun:test";
import { CommandStore } from "../src/index.js";

function make(sections: Record<string, number>, disabled: string[] = []) {
  const commands = Object.entries(sections).flatMap(([section, count]) =>
    Array.from({ length: count }, (_, index) => ({
      id: `${section}${index + 1}`,
      title: `${section} ${index + 1}`,
      section,
      disabled: disabled.includes(`${section}${index + 1}`) || undefined,
      run: () => undefined,
    })),
  );
  const store = new CommandStore({ commands });
  store.open();
  return store;
}

const key = (store: CommandStore, init: Parameters<CommandStore["handleKey"]>[0]) =>
  store.handleKey(init);

describe("jump navigation", () => {
  test("option + arrows move five rows and stop at the ends", () => {
    const store = make({ a: 12 });
    key(store, { key: "ArrowDown", altKey: true });
    expect(store.activeId()).toBe("a6");
    key(store, { key: "ArrowDown", altKey: true });
    expect(store.activeId()).toBe("a11");
    key(store, { key: "ArrowDown", altKey: true });
    expect(store.activeId()).toBe("a12");
    key(store, { key: "ArrowUp", altKey: true });
    expect(store.activeId()).toBe("a7");
    key(store, { key: "ArrowUp", altKey: true });
    key(store, { key: "ArrowUp", altKey: true });
    expect(store.activeId()).toBe("a1");
  });

  test("cmd + arrows land on the first row of the next or previous section", () => {
    const store = make({ a: 3, b: 4, c: 2 });
    key(store, { key: "ArrowDown", metaKey: true });
    expect(store.activeId()).toBe("b1");
    key(store, { key: "ArrowDown", metaKey: true });
    expect(store.activeId()).toBe("c1");
    key(store, { key: "ArrowDown", metaKey: true });
    expect(store.activeId()).toBe("c2"); // no later section: the end
    key(store, { key: "ArrowUp", metaKey: true });
    expect(store.activeId()).toBe("b1");
    key(store, { key: "ArrowDown", altKey: true });
    expect(store.activeId()).toBe("c2");
    key(store, { key: "ArrowUp", ctrlKey: true });
    expect(store.activeId()).toBe("b1");
    key(store, { key: "ArrowUp", ctrlKey: true });
    expect(store.activeId()).toBe("a1");
    key(store, { key: "ArrowUp", metaKey: true });
    expect(store.activeId()).toBe("a1"); // already in the first section
  });

  test("disabled rows are skipped, and plain arrows still wrap", () => {
    const store = make({ a: 2, b: 2 }, ["b1"]);
    key(store, { key: "ArrowDown", metaKey: true });
    expect(store.activeId()).toBe("b2");
    key(store, { key: "ArrowDown" });
    expect(store.activeId()).toBe("a1");
    key(store, { key: "ArrowUp" });
    expect(store.activeId()).toBe("b2");
  });

  test("the keys are handled so the browser does not move the caret or scroll", () => {
    const store = make({ a: 3 });
    expect(key(store, { key: "ArrowDown", altKey: true })).toBe(true);
    expect(key(store, { key: "ArrowUp", metaKey: true })).toBe(true);
  });
});
