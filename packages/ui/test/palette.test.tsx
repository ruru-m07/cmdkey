// biome-ignore-all lint/correctness/noComponentHookFactories: each test renders its own throwaway component.
import { afterEach, describe, expect, test } from "bun:test";
import { CommandStore } from "@cmdkey/react/store";
import { act, cleanup, fireEvent, render } from "@testing-library/react";

import { CommandPalette } from "../src/index.js";

function make(extra: Partial<ConstructorParameters<typeof CommandStore>[0]> = {}): CommandStore {
  return new CommandStore({
    commands: [
      { id: "alpha", title: "Alpha", section: "One", run: () => undefined },
      { id: "beta", title: "Beta", section: "One", run: () => undefined },
      { id: "gamma", title: "Gamma", section: "Two", run: () => ({ type: "close" }) },
    ],
    ...extra,
  });
}

function search(): HTMLInputElement {
  const input = document.querySelector<HTMLInputElement>("[data-cmdkey-search]");
  if (input == null) throw new Error("the search field is not rendered");
  return input;
}

afterEach(cleanup);

describe("CommandPalette", () => {
  test("renders nothing while the store is closed", () => {
    render(<CommandPalette store={make()} />);
    expect(document.querySelector("[role=dialog]")).toBeNull();
  });

  test("an open store shows a labelled dialog with a wired combobox and listbox", () => {
    const store = make();
    store.open();
    render(<CommandPalette store={store} />);

    expect(document.querySelector("[role=dialog]")?.getAttribute("aria-label")).toBe(
      "Command palette",
    );
    const input = search();
    expect(input.getAttribute("role")).toBe("combobox");
    const listbox = document.querySelector("[role=listbox]");
    expect(input.getAttribute("aria-controls")).toBe(listbox?.id ?? null);
    expect(document.querySelectorAll("[role=option]").length).toBe(3);
    expect(document.querySelectorAll("[role=group]").length).toBe(2);
  });

  test("the active row is announced through aria-activedescendant", () => {
    const store = make();
    store.open();
    render(<CommandPalette store={store} />);

    expect(search().getAttribute("aria-activedescendant")).toBe("cmdkey-item-alpha");
    act(() => store.move("next"));
    expect(search().getAttribute("aria-activedescendant")).toBe("cmdkey-item-beta");
    expect(document.querySelector("[data-active]")?.textContent).toBe("Beta");
  });

  test("typing filters the list through the store and announces the count", () => {
    const store = make();
    store.open();
    render(<CommandPalette store={store} />);

    fireEvent.change(search(), { target: { value: "gam" } });
    expect(store.query()).toBe("gam");
    expect(document.querySelectorAll("[role=option]").length).toBe(1);
    expect(document.querySelector("[role=status]")?.textContent).toBe("1 result");
  });

  test("an empty result shows the empty state and no listbox", () => {
    const store = make();
    store.open();
    render(<CommandPalette store={store} />);

    fireEvent.change(search(), { target: { value: "zzz" } });
    expect(document.querySelector("[data-slot=empty]")?.textContent).toContain("No matches");
    expect(document.querySelector("[role=listbox]")).toBeNull();
  });

  test("classNames land on their regions and state is on data attributes", () => {
    const store = make();
    store.open();
    render(
      <CommandPalette
        classNames={{ item: "row", popup: "box", groupLabel: "label" }}
        store={store}
      />,
    );

    expect(document.querySelector("[data-slot=popup]")?.className).toContain("box");
    const rows = document.querySelectorAll(".row");
    expect(rows.length).toBe(3);
    expect(rows[0]?.hasAttribute("data-active")).toBe(true);
    expect(document.querySelectorAll(".label").length).toBe(2);
  });

  test("renderItem replaces the row content and keeps the row element", () => {
    const store = make();
    store.open();
    render(
      <CommandPalette
        renderItem={(item, { active }) => <b>{`${item.title}${active ? "*" : ""}`}</b>}
        store={store}
      />,
    );

    const first = document.querySelector("[role=option]");
    expect(first?.textContent).toBe("Alpha*");
    expect(first?.getAttribute("role")).toBe("option");
  });

  test("labels can be overridden", () => {
    const store = make();
    store.open();
    render(<CommandPalette labels={{ searchPlaceholder: "Buscar…" }} store={store} />);
    expect(search().placeholder).toBe("Buscar…");
  });

  test("clicking a row runs it and a close outcome closes the palette", async () => {
    const store = make();
    store.open();
    render(<CommandPalette store={store} />);

    await act(async () => {
      fireEvent.click(document.querySelector("#cmdkey-item-gamma") as Element);
    });
    expect(store.openState()).toBe("closed");
  });

  test("the hotkey opens a closed palette and can be disabled", () => {
    const store = make();
    const view = render(<CommandPalette store={store} />);
    act(() => {
      fireEvent.keyDown(window, { key: "k", ctrlKey: true });
      fireEvent.keyDown(window, { key: "k", metaKey: true });
    });
    expect(store.openState()).toBe("open");
    view.unmount();

    const other = make();
    render(<CommandPalette hotkey={false} store={other} />);
    act(() => {
      fireEvent.keyDown(window, { key: "k", ctrlKey: true });
      fireEvent.keyDown(window, { key: "k", metaKey: true });
    });
    expect(other.openState()).toBe("closed");
  });

  test("arrow keys inside the dialog go to the store", () => {
    const store = make();
    store.open();
    render(<CommandPalette store={store} />);

    fireEvent.keyDown(search(), { key: "ArrowDown" });
    expect(store.activeId()).toBe("beta");
  });

  test("a form page renders its fields and shows validation errors", async () => {
    const store = make();
    store.open();
    store.push({
      id: "form",
      kind: "form",
      title: "Create",
      fields: [{ id: "title", label: "Title", type: "text", required: true }],
      submit: { type: "run", id: "save", title: "Save", run: () => ({ type: "pop" }) },
    });
    render(<CommandPalette store={store} />);

    expect(document.querySelector("form")?.getAttribute("aria-labelledby")).toBeTruthy();
    expect(document.querySelector("input[name=title]")).not.toBeNull();
    await act(async () => {
      await store.submit();
    });
    expect(document.querySelector("input[name=title]")?.getAttribute("aria-invalid")).toBe("true");
    expect(document.querySelector("[data-slot=form]")?.textContent).toContain("Title");
  });

  test("a detail page shows its title and the renderPage slot", () => {
    const store = make();
    store.open();
    store.push({ id: "d", kind: "detail", title: "Item", description: "About" });
    render(<CommandPalette renderPage={(page) => <i>{page.kind}</i>} store={store} />);

    expect(document.querySelector("h2")?.textContent).toBe("Item");
    expect(document.querySelector("[data-slot=detail] i")?.textContent).toBe("detail");
  });
});
