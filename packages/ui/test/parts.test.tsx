import { afterEach, describe, expect, test } from "bun:test";
import { CommandStore } from "@cmdkey/react/store";
import { act, cleanup, fireEvent, render } from "@testing-library/react";
import { Palette } from "../src/index.js";

afterEach(cleanup);

function make(): CommandStore {
  return new CommandStore({
    commands: [
      { id: "alpha", title: "Alpha", section: "A", run: () => undefined },
      { id: "beta", title: "Beta", section: "A", run: () => undefined },
      { id: "gamma", title: "Gamma", section: "B", run: () => undefined },
    ],
  });
}

describe("Palette parts", () => {
  test("an inline palette needs no dialog and still forwards keys", () => {
    const store = make();
    const view = render(
      <Palette.Root store={store} hotkey={false}>
        <Palette.Surface data-testid="surface">
          <Palette.Header>
            <Palette.Search />
          </Palette.Header>
          <Palette.List />
        </Palette.Surface>
      </Palette.Root>,
    );
    expect(document.querySelector("[role=dialog]")).toBeNull();
    const search = view.getByRole("combobox");
    expect(document.querySelectorAll("[role=option]")).toHaveLength(3);

    fireEvent.keyDown(search, { key: "ArrowDown" });
    expect(store.activeId()).toBe("beta");
    expect(document.querySelector("[data-active]")?.textContent).toBe("Beta");
  });

  test("parts can be arranged in any order and wrapped in anything", () => {
    const store = make();
    const view = render(
      <Palette.Root store={store} hotkey={false}>
        <Palette.Surface>
          <aside data-testid="wrapper">
            <Palette.List />
          </aside>
          <Palette.Search />
        </Palette.Surface>
      </Palette.Root>,
    );
    const search = view.getByRole("combobox");
    const wrapper = view.getByTestId("wrapper");
    expect(wrapper.compareDocumentPosition(search) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(wrapper.querySelectorAll("[role=option]")).toHaveLength(3);
  });

  test("the search field controls the listbox the list renders", () => {
    const store = make();
    const view = render(
      <Palette.Root store={store} hotkey={false}>
        <Palette.Surface>
          <Palette.Search />
          <Palette.List />
        </Palette.Surface>
      </Palette.Root>,
    );
    const search = view.getByRole("combobox");
    const listbox = view.getByRole("listbox");
    expect(search.getAttribute("aria-controls")).toBe(listbox.id);
  });

  test("render swaps the element and keeps the behavior", async () => {
    const ran: string[] = [];
    const store = new CommandStore({
      commands: [{ id: "one", title: "One", run: () => void ran.push("one") }],
    });
    const view = render(
      <Palette.Root store={store} hotkey={false}>
        <Palette.Surface>
          <Palette.Listbox>
            {(list) =>
              list.sections.flatMap((section) =>
                section.items.map((item) => (
                  <Palette.Item item={item} key={item.id} render={<li data-testid="custom" />} />
                )),
              )
            }
          </Palette.Listbox>
        </Palette.Surface>
      </Palette.Root>,
    );
    const row = view.getByTestId("custom");
    expect(row.tagName).toBe("LI");
    expect(row.getAttribute("role")).toBe("option");
    await act(async () => {
      fireEvent.click(row);
    });
    expect(ran).toEqual(["one"]);
  });

  test("a className on a part replaces the theme entry for that part only", () => {
    const store = make();
    const view = render(
      <Palette.Root
        classNames={{ item: "theme-item", search: "theme-search" }}
        store={store}
        hotkey={false}
      >
        <Palette.Surface>
          <Palette.Search className="mine" />
          <Palette.List />
        </Palette.Surface>
      </Palette.Root>,
    );
    expect(view.getByRole("combobox").className).toBe("mine");
    for (const option of view.getAllByRole("option")) expect(option.className).toBe("theme-item");
  });

  test("children functions hand over the state to render something else entirely", () => {
    const store = make();
    const view = render(
      <Palette.Root store={store} hotkey={false}>
        <Palette.Surface>
          <Palette.Footer>
            {(footer) => <span data-testid="count">{footer.actions.length}</span>}
          </Palette.Footer>
          <Palette.Listbox>
            {(list) => (
              <output data-testid="grid">
                {list.count}:{list.activeIndex}
              </output>
            )}
          </Palette.Listbox>
        </Palette.Surface>
      </Palette.Root>,
    );
    expect(view.getByTestId("grid").textContent).toBe("3:0");
    expect(view.getByTestId("count").textContent).toBe("1");
    act(() => store.move("next"));
    expect(view.getByTestId("grid").textContent).toBe("3:1");
  });

  test("two palettes on one page do not share element ids", () => {
    const first = make();
    const second = make();
    const view = render(
      <>
        <Palette.Root store={first} hotkey={false}>
          <Palette.Surface>
            <Palette.Search />
            <Palette.List />
          </Palette.Surface>
        </Palette.Root>
        <Palette.Root store={second} hotkey={false}>
          <Palette.Surface>
            <Palette.Search />
            <Palette.List />
          </Palette.Surface>
        </Palette.Root>
      </>,
    );
    const ids = [...view.container.querySelectorAll("[id]")].map((node) => node.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  test("a part outside a Root says what is missing", () => {
    expect(() => render(<Palette.Search />)).toThrow(
      "Palette parts must render inside <Palette.Root>",
    );
  });
});
