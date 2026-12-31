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

  test("arrows move the active row when the list itself has focus, not the browser's scroll", () => {
    const store = make();
    render(
      <Palette.Root store={store} hotkey={false}>
        <Palette.Surface>
          <Palette.Header>
            <Palette.Search />
          </Palette.Header>
          <Palette.List />
        </Palette.Surface>
      </Palette.Root>,
    );
    const viewport = document.querySelector("[data-slot=list]") as HTMLElement;
    const down = fireEvent.keyDown(viewport, { key: "ArrowDown" });
    expect(store.activeId()).toBe("beta");
    expect(down).toBe(false); // default prevented, so the list does not scroll natively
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

  test("templates render their children once per entry, each with its own className", () => {
    const store = make();
    const view = render(
      <Palette.Root hotkey={false} store={store}>
        <Palette.Surface>
          <Palette.Search className="mine" />
          <Palette.List>
            <Palette.Groups>
              <Palette.Group className="g">
                <Palette.GroupLabel className="gl" />
                <Palette.Items>
                  <Palette.Item className="row" />
                </Palette.Items>
              </Palette.Group>
            </Palette.Groups>
          </Palette.List>
        </Palette.Surface>
      </Palette.Root>,
    );
    expect(view.getByRole("combobox").className).toBe("mine");
    expect(view.container.querySelectorAll(".g")).toHaveLength(2);
    expect(view.container.querySelectorAll(".gl")).toHaveLength(2);
    expect(view.getAllByRole("option").every((option) => option.className === "row")).toBe(true);
    expect(view.getAllByRole("option")).toHaveLength(3);
  });

  test("Groups and Items add a wrapper element only when given props", () => {
    const store = make();
    const view = render(
      <Palette.Root hotkey={false} store={store}>
        <Palette.Surface>
          <Palette.List>
            <Palette.Groups className="all-groups">
              <Palette.Group>
                <Palette.Items className="rows" />
              </Palette.Group>
            </Palette.Groups>
          </Palette.List>
        </Palette.Surface>
      </Palette.Root>,
    );
    expect(view.container.querySelectorAll(".all-groups")).toHaveLength(1);
    expect(view.container.querySelectorAll(".rows")).toHaveLength(2);
    expect(view.container.querySelectorAll("[data-slot=groups] > [data-slot=group]")).toHaveLength(
      2,
    );
  });

  test("a part that needs a template says which one when used outside it", () => {
    const store = make();
    expect(() =>
      render(
        <Palette.Root hotkey={false} store={store}>
          <Palette.Item />
        </Palette.Root>,
      ),
    ).toThrow("Palette.Item needs a `item` prop or to render inside <Palette.Items>");
  });

  test("FooterActions renders each action with a separator between", () => {
    const store = new CommandStore({
      commands: [
        { id: "a", title: "A", shortcut: "mod+s", run: () => undefined },
        { id: "b", title: "B", shortcut: "mod+d", run: () => undefined },
      ],
    });
    const view = render(
      <Palette.Root hotkey={false} store={store}>
        <Palette.Surface>
          <Palette.Footer>
            <Palette.FooterActions separator={<i data-testid="sep" />}>
              <Palette.FooterAction className="act" />
            </Palette.FooterActions>
          </Palette.Footer>
        </Palette.Surface>
      </Palette.Root>,
    );
    const buttons = view.container.querySelectorAll(".act");
    expect(buttons).toHaveLength(2);
    expect(view.getAllByTestId("sep")).toHaveLength(1);
  });

  test("the form is a template of fields whose label, control and error you place", async () => {
    const store = make();
    store.open();
    store.push({
      id: "form",
      kind: "form",
      title: "Create",
      fields: [
        { id: "title", label: "Title", type: "text", required: true },
        { id: "ok", label: "Agree", type: "checkbox" },
      ],
      submit: { type: "run", id: "save", title: "Save", run: () => undefined },
    });
    const view = render(
      <Palette.Root hotkey={false} store={store}>
        <Palette.Surface>
          <Palette.Form>
            <Palette.Fields>
              <Palette.Field className="f" />
            </Palette.Fields>
          </Palette.Form>
        </Palette.Surface>
      </Palette.Root>,
    );
    expect(view.container.querySelectorAll(".f")).toHaveLength(2);
    expect(view.container.querySelector('[role="checkbox"]')).not.toBeNull();
    await act(async () => {
      await store.submit();
    });
    expect(view.container.querySelector('[data-slot="field-error"]')?.textContent).toBe(
      "Title is required",
    );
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

describe("review fixes", () => {
  test("a Footer children function is called even when there is nothing to show", () => {
    const store = new CommandStore({ commands: [] });
    const view = render(
      <Palette.Root store={store} hotkey={false}>
        <Palette.Surface>
          <Palette.Footer>
            {(footer) => <span data-testid="f">{String(footer.hidden)}</span>}
          </Palette.Footer>
        </Palette.Surface>
      </Palette.Root>,
    );
    expect(view.getByTestId("f").textContent).toBe("true");
  });

  test("the default footer names the palette's own hotkey, and none when unbound", () => {
    const withActions = () =>
      new CommandStore({
        commands: [
          {
            id: "a",
            title: "A",
            actions: [{ type: "run", id: "x", title: "X", run: () => undefined }],
            run: () => undefined,
          },
        ],
      });
    const bound = render(
      <Palette.Root hotkey="mod+j" store={withActions()}>
        <Palette.Surface>
          <Palette.Footer />
        </Palette.Surface>
      </Palette.Root>,
    );
    const more = bound.container.querySelector('[data-role="more"]');
    expect(more?.textContent).toContain("J");
    expect(more?.textContent).not.toContain("K");
    cleanup();
    const unbound = render(
      <Palette.Root hotkey={false} store={withActions()}>
        <Palette.Surface>
          <Palette.Footer />
        </Palette.Surface>
      </Palette.Root>,
    );
    expect(unbound.container.querySelector('[data-role="more"] kbd')).toBeNull();
  });

  test("a render function receives the row state", () => {
    const store = make();
    const seen: boolean[] = [];
    render(
      <Palette.Root store={store} hotkey={false}>
        <Palette.Surface>
          <Palette.Listbox>
            {(list) =>
              list.sections.flatMap((section) =>
                section.items.map((item) => (
                  <Palette.Item
                    item={item}
                    key={item.id}
                    render={(props, state) => {
                      if (item.id === "alpha") seen.push(state.active);
                      return <li {...props} />;
                    }}
                  />
                )),
              )
            }
          </Palette.Listbox>
        </Palette.Surface>
      </Palette.Root>,
    );
    expect(seen[0]).toBe(true);
  });

  test("List forwards props and a children function to its listbox", () => {
    const store = make();
    const view = render(
      <Palette.Root store={store} hotkey={false}>
        <Palette.Surface>
          <Palette.List listbox={{ className: "lb" }}>
            {(list) => <output data-testid="n">{list.count}</output>}
          </Palette.List>
        </Palette.Surface>
      </Palette.Root>,
    );
    expect(view.getByTestId("n").textContent).toBe("3");
    expect(view.getByRole("listbox").className).toBe("lb");
  });

  test("moving the active row re-renders only the rows that change state", () => {
    const store = make();
    const calls: string[] = [];
    render(
      <Palette.Root hotkey={false} store={store}>
        <Palette.Surface>
          <Palette.List>
            <Palette.Groups>
              <Palette.Group>
                <Palette.Items>
                  <Palette.Item>
                    {(item) => {
                      calls.push(item.id);
                      return item.title;
                    }}
                  </Palette.Item>
                </Palette.Items>
              </Palette.Group>
            </Palette.Groups>
          </Palette.List>
        </Palette.Surface>
      </Palette.Root>,
    );
    calls.length = 0;
    act(() => store.move("next"));
    expect(calls.sort()).toEqual(["alpha", "beta"]);
  });

  test("a Confirmation is composed from its own parts", async () => {
    const store = new CommandStore({
      commands: [{ id: "w", title: "Wipe", destructive: true, run: () => undefined }],
    });
    store.open();
    render(
      <Palette.Root hotkey={false} store={store}>
        <Palette.Dialog>
          <Palette.Confirmation className="pop">
            <Palette.ConfirmationTitle className="t" />
            <Palette.ConfirmationActions className="a">
              <Palette.ConfirmationCancel className="no">Nope</Palette.ConfirmationCancel>
            </Palette.ConfirmationActions>
          </Palette.Confirmation>
        </Palette.Dialog>
      </Palette.Root>,
    );
    await act(async () => {
      void store.run();
    });
    expect(document.querySelector(".pop .t")?.textContent).toBe("Wipe?");
    expect(document.querySelector(".pop .a")).not.toBeNull();
    const cancel = document.querySelector(".no") as HTMLElement;
    expect(cancel.textContent).toBe("Nope");
    await act(async () => {
      fireEvent.click(cancel);
    });
    expect(store.confirmation()).toBeNull();
  });
});

describe("Palette.VirtualItems", () => {
  const many = (count: number, sections = 1) =>
    new CommandStore({
      commands: Array.from({ length: count }, (_, index) => ({
        id: `c${index}`,
        title: `Command ${index}`,
        section: sections > 1 ? `Section ${index % sections}` : undefined,
        run: () => undefined,
      })),
    });

  test("mounts a window of rows, each saying where it sits in the whole list", () => {
    const store = many(5000);
    const view = render(
      <Palette.Root hotkey={false} store={store}>
        <Palette.Surface>
          <Palette.List>
            <Palette.VirtualItems rowHeight={40}>
              <Palette.Item className="row" />
            </Palette.VirtualItems>
          </Palette.List>
        </Palette.Surface>
      </Palette.Root>,
    );
    const options = view.getAllByRole("option");
    expect(options.length).toBeGreaterThan(0);
    expect(options.length).toBeLessThan(60);
    expect(options[0]?.getAttribute("aria-posinset")).toBe("1");
    expect(options[0]?.getAttribute("aria-setsize")).toBe("5000");
    expect(options[2]?.getAttribute("aria-posinset")).toBe("3");
    expect((options[0] as HTMLElement).style.height).toBe("40px");
    expect(view.container.querySelector("[data-slot=virtual]")?.getAttribute("style")).toContain(
      "height: 200000px",
    );
  });

  test("pins the window with a negative sticky inset on both edges", () => {
    const store = many(5000);
    const view = render(
      <Palette.Root hotkey={false} store={store}>
        <Palette.Surface>
          <Palette.List>
            <Palette.VirtualItems rowHeight={40} />
          </Palette.List>
        </Palette.Surface>
      </Palette.Root>,
    );
    const win = view.container.querySelector("[data-slot=virtual-window]") as HTMLElement;
    expect(win.style.position).toBe("sticky");
    expect(Number.parseFloat(win.style.top)).toBeLessThan(0);
    expect(win.style.top).toBe(win.style.bottom);
  });

  test("labels are rows of their own and options count only options", () => {
    const store = many(12, 3);
    const view = render(
      <Palette.Root hotkey={false} store={store}>
        <Palette.Surface>
          <Palette.List>
            <Palette.VirtualItems
              label={<Palette.GroupLabel className="lab" />}
              labelHeight={32}
              rowHeight={40}
            />
          </Palette.List>
        </Palette.Surface>
      </Palette.Root>,
    );
    expect(view.container.querySelectorAll(".lab")).toHaveLength(3);
    const options = view.getAllByRole("option");
    expect(options).toHaveLength(12);
    expect(options[11]?.getAttribute("aria-posinset")).toBe("12");
    expect(options[11]?.getAttribute("aria-setsize")).toBe("12");
    expect((view.container.querySelector(".lab") as HTMLElement).style.height).toBe("32px");
    // 3 labels and 12 rows.
    expect((view.container.querySelector("[data-slot=virtual]") as HTMLElement).style.height).toBe(
      `${3 * 32 + 12 * 40}px`,
    );
  });

  test("gap is added to every slot and to each row's margin, like gap on a flex column", () => {
    const store = many(12, 3);
    const view = render(
      <Palette.Root hotkey={false} store={store}>
        <Palette.Surface>
          <Palette.List>
            <Palette.VirtualItems
              gap={2}
              label={<Palette.GroupLabel className="lab" />}
              labelHeight={32}
              rowHeight={40}
            />
          </Palette.List>
        </Palette.Surface>
      </Palette.Root>,
    );
    expect((view.container.querySelector("[data-slot=virtual]") as HTMLElement).style.height).toBe(
      `${3 * (32 + 2) + 12 * (40 + 2)}px`,
    );
    expect((view.getAllByRole("option")[0] as HTMLElement).style.marginBottom).toBe("2px");
    expect((view.container.querySelector(".lab") as HTMLElement).style.marginBottom).toBe("2px");
  });

  test("an Item outside a window carries no placement", () => {
    const store = many(3);
    const view = render(
      <Palette.Root hotkey={false} store={store}>
        <Palette.Surface>
          <Palette.List />
        </Palette.Surface>
      </Palette.Root>,
    );
    const option = view.getAllByRole("option")[0] as HTMLElement;
    expect(option.hasAttribute("aria-posinset")).toBe(false);
    expect(option.style.height).toBe("");
  });
});
