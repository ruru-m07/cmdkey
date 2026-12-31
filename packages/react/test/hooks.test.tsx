// biome-ignore-all lint/correctness/noComponentHookFactories: each test renders its own throwaway component.
import { describe, expect, test } from "bun:test";
import { act, cleanup, render } from "@testing-library/react";
import { StrictMode } from "react";

import { useCommandSelector, useCommandStore } from "../src/hooks.js";
import { CommandStore } from "../src/store.js";

function make(): CommandStore {
  const store = new CommandStore();
  store.registerAll([
    { id: "a", title: "Alpha", run: () => undefined },
    { id: "b", title: "Beta", run: () => undefined },
  ]);
  return store;
}

describe("useCommandSelector", () => {
  test("re-renders on change and keeps the reference when the selection is equal", () => {
    const store = make();
    const seen: unknown[] = [];
    function View() {
      seen.push(useCommandSelector(store, (state) => state.list()));
      return null;
    }
    render(<View />);
    expect(seen).toHaveLength(1);

    // Arrow keys change activeId only, so a list selector must not re-render.
    act(() => store.move("next"));
    expect(seen).toHaveLength(1);

    act(() => store.setQuery("alp"));
    expect(seen).toHaveLength(2);
    expect(seen[1]).not.toBe(seen[0]);
    cleanup();
  });

  test("a selector that builds a new array each time stays quiet with isEqual", () => {
    const store = make();
    let renders = 0;
    function View() {
      useCommandSelector(
        store,
        (state) => state.list().map((item) => item.id),
        (left, right) => left.join() === right.join(),
      );
      renders += 1;
      return null;
    }
    render(<View />);
    act(() => store.move("next"));
    act(() => store.setActive("a"));
    expect(renders).toBe(1);
    cleanup();
  });

  test("the active id selector follows movement", () => {
    const store = make();
    const active = { current: null as string | null };
    function View() {
      active.current = useCommandSelector(store, (state) => state.activeId());
      return null;
    }
    render(<View />);
    expect(active.current).toBe("a");
    act(() => store.move("next"));
    expect(active.current).toBe("b");
    cleanup();
  });
});

describe("useCommandStore", () => {
  test("returns a store it was given and never destroys it", async () => {
    const store = make();
    function View() {
      useCommandStore(store);
      return null;
    }
    const view = render(<View />);
    view.unmount();
    await new Promise((resolve) => setTimeout(resolve, 5));
    expect(() => store.list()).not.toThrow();
  });

  test("an owned store survives Strict Mode and is destroyed on unmount", async () => {
    let created: CommandStore | undefined;
    function View() {
      const store = useCommandStore({ commands: [{ id: "a", title: "A", run: () => undefined }] });
      created ??= store;
      expect(store).toBe(created);
      return null;
    }
    const view = render(
      <StrictMode>
        <View />
      </StrictMode>,
    );
    await new Promise((resolve) => setTimeout(resolve, 5));
    expect(() => created?.list()).not.toThrow();

    view.unmount();
    await new Promise((resolve) => setTimeout(resolve, 5));
    expect(() => created?.list()).toThrow();
  });
});

describe("useCommandStore with a given store", () => {
  test("follows a changed store argument", () => {
    const first = make();
    const second = make();
    const seen: unknown[] = [];
    function View({ store }: { store: CommandStore }) {
      seen.push(useCommandStore(store));
      return null;
    }
    const view = render(<View store={first} />);
    view.rerender(<View store={second} />);
    expect(seen).toEqual([first, second]);
  });
});
