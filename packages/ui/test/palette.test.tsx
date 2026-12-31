// biome-ignore-all lint/correctness/noComponentHookFactories: each test renders its own throwaway component.
import { afterEach, describe, expect, test } from "bun:test";
import { CommandStore } from "@cmdkey/react/store";
import { act, cleanup, fireEvent, render } from "@testing-library/react";

import { CommandPalette, Palette } from "../src/index.js";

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

/** A list row by command id. Element ids are unique per palette, so tests use the stable data attribute. */
function row(id: string): HTMLElement {
  const node = document.querySelector<HTMLElement>(`[data-slot="item"][data-item-id="${id}"]`);
  if (node == null) throw new Error(`no row for ${id}`);
  return node;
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

    expect(search().getAttribute("aria-activedescendant")).toBe(row("alpha").id);
    act(() => store.move("next"));
    expect(search().getAttribute("aria-activedescendant")).toBe(row("beta").id);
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

  test("className goes on the element it is written on, and state is on data attributes", () => {
    const store = make();
    store.open();
    render(
      <Palette.Root store={store}>
        <Palette.Dialog className="box">
          <Palette.Search className="field" />
          <Palette.List>
            <Palette.Groups>
              <Palette.Group>
                <Palette.GroupLabel className="label" />
                <Palette.Items>
                  <Palette.Item className="row" />
                </Palette.Items>
              </Palette.Group>
            </Palette.Groups>
          </Palette.List>
        </Palette.Dialog>
      </Palette.Root>,
    );

    expect(document.querySelector("[data-slot=popup]")?.className).toContain("box");
    expect(document.querySelector("input")?.className).toBe("field");
    const rows = document.querySelectorAll(".row");
    expect(rows.length).toBe(3);
    expect(rows[0]?.hasAttribute("data-active")).toBe(true);
    expect(document.querySelectorAll(".label").length).toBe(2);
  });

  test("an Item child function writes the row and keeps the row element", () => {
    const store = make();
    store.open();
    render(
      <Palette.Root store={store}>
        <Palette.Dialog>
          <Palette.Search />
          <Palette.List>
            <Palette.Groups>
              <Palette.Group>
                <Palette.Items>
                  <Palette.Item>
                    {(item, { active }) => <b>{`${item.title}${active ? "*" : ""}`}</b>}
                  </Palette.Item>
                </Palette.Items>
              </Palette.Group>
            </Palette.Groups>
          </Palette.List>
        </Palette.Dialog>
      </Palette.Root>,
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
      fireEvent.click(row("gamma") as Element);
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

  test("a detail page shows its title, description and your own body", () => {
    const store = make();
    store.open();
    store.push({ id: "d", kind: "detail", title: "Item", description: "About" });
    render(
      <Palette.Root store={store}>
        <Palette.Dialog>
          <Palette.Page
            detail={
              <Palette.DetailPage>
                <Palette.DetailTitle />
                <Palette.DetailDescription />
                <i>body</i>
              </Palette.DetailPage>
            }
          />
        </Palette.Dialog>
      </Palette.Root>,
    );

    expect(document.querySelector("h2")?.textContent).toBe("Item");
    expect(document.querySelector("[data-slot=detail-description]")?.textContent).toBe("About");
    expect(document.querySelector("[data-slot=detail] i")?.textContent).toBe("body");
  });

  test("Escape peels one layer at a time: query, then the dialog", async () => {
    const store = make();
    store.open();
    render(<CommandPalette store={store} />);
    fireEvent.change(search(), { target: { value: "alp" } });

    await act(async () => {
      fireEvent.keyDown(search(), { key: "Escape" });
    });
    expect(store.query()).toBe("");
    expect(store.openState()).toBe("open");

    await act(async () => {
      fireEvent.keyDown(search(), { key: "Escape" });
    });
    expect(store.openState()).toBe("closed");
  });

  test("Escape closes the actions panel before anything else", async () => {
    const store = new CommandStore({
      commands: [
        {
          id: "inbox",
          title: "Inbox",
          actions: [{ type: "run", id: "archive", title: "Archive", run: () => undefined }],
          run: () => undefined,
        },
      ],
    });
    store.open();
    render(<CommandPalette store={store} />);

    act(() => store.openActions());
    expect(document.querySelector("[data-slot=action-panel]")).not.toBeNull();
    expect(
      document
        .querySelector('[data-slot="action-item"][data-item-id="archive"]')
        ?.getAttribute("role"),
    ).toBe("option");

    await act(async () => {
      fireEvent.keyDown(document.querySelector("[data-slot=action-search]") as Element, {
        key: "Escape",
      });
    });
    expect(document.querySelector("[data-slot=action-panel]")).toBeNull();
    expect(store.openState()).toBe("open");
  });

  test("the modifier+k hotkey toggles the actions panel when one exists", () => {
    const store = new CommandStore({
      commands: [
        {
          id: "inbox",
          title: "Inbox",
          actions: [{ type: "run", id: "archive", title: "Archive", run: () => undefined }],
          run: () => undefined,
        },
      ],
    });
    store.open();
    render(<CommandPalette store={store} />);

    const press = () =>
      act(() => {
        fireEvent.keyDown(window, { key: "k", ctrlKey: true });
        fireEvent.keyDown(window, { key: "k", metaKey: true });
      });
    press();
    expect(store.actionsOpen()).toBe(true);
    press();
    expect(store.actionsOpen()).toBe(false);
    expect(store.openState()).toBe("open");
  });

  test("a destructive command asks first, as an alert dialog, and cancel keeps the palette", async () => {
    let ran = false;
    const store = new CommandStore({
      commands: [
        {
          id: "wipe",
          title: "Wipe",
          destructive: true,
          run: () => {
            ran = true;
          },
        },
      ],
    });
    store.open();
    render(<CommandPalette store={store} />);

    await act(async () => {
      void store.run();
    });
    const alert = document.querySelector("[role=alertdialog]");
    expect(alert).not.toBeNull();
    expect(alert?.textContent).toContain("Wipe");
    expect(ran).toBe(false);

    await act(async () => {
      fireEvent.click(
        [...document.querySelectorAll("[role=alertdialog] button")].find(
          (button) => button.textContent === "Cancel",
        ) as Element,
      );
    });
    expect(store.confirmation()).toBeNull();
    expect(ran).toBe(false);
    expect(store.openState()).toBe("open");
  });

  test("confirming a destructive command runs it", async () => {
    let ran = false;
    const store = new CommandStore({
      commands: [
        {
          id: "wipe",
          title: "Wipe",
          destructive: true,
          run: () => {
            ran = true;
          },
        },
      ],
    });
    store.open();
    render(<CommandPalette store={store} />);

    await act(async () => {
      void store.run();
    });
    await act(async () => {
      fireEvent.click(
        [...document.querySelectorAll("[role=alertdialog] button")].find(
          (button) => button.textContent === "Confirm action",
        ) as Element,
      );
    });
    expect(ran).toBe(true);
  });

  test("leaving a dirty form asks to discard", async () => {
    const store = make();
    store.open();
    store.push({
      id: "form",
      kind: "form",
      title: "Create",
      fields: [{ id: "title", label: "Title", type: "text" }],
      submit: { type: "run", id: "save", title: "Save", run: () => ({ type: "pop" }) },
    });
    render(<CommandPalette store={store} />);

    act(() => store.setField("title", "draft"));
    await act(async () => {
      store.pop();
    });
    expect(document.querySelector("[role=alertdialog]")?.textContent).toContain(
      "Your unsaved form changes will be discarded.",
    );
  });

  test("a select field renders its trigger inside the dialog", () => {
    const store = make();
    store.open();
    store.push({
      id: "form",
      kind: "form",
      title: "Create",
      fields: [
        {
          id: "base",
          label: "Base",
          type: "select",
          defaultValue: "main",
          options: [
            { value: "main", label: "main" },
            { value: "dev", label: "develop" },
          ],
        },
      ],
      submit: { type: "run", id: "save", title: "Save", run: () => undefined },
    });
    render(<CommandPalette store={store} />);

    const dialog = document.querySelector("[role=dialog]");
    const trigger = dialog?.querySelector("[role=combobox]");
    expect(trigger).not.toBeNull();
    expect(trigger?.textContent).toContain("main");
  });
});

describe("pointer", () => {
  test("moving over a row never changes the active row", () => {
    const store = make();
    store.open();
    render(<CommandPalette store={store} />);

    const beta = row("beta") as Element;
    fireEvent.mouseMove(beta);
    fireEvent.mouseEnter(beta);
    fireEvent.mouseOver(beta);
    expect(store.activeId()).toBe("alpha");
    expect(document.querySelector("[data-active]")?.textContent).toBe("Alpha");
  });

  test("a click runs the clicked row and leaves the rest alone", async () => {
    const ran: string[] = [];
    const store = new CommandStore({
      commands: [
        { id: "one", title: "One", run: () => void ran.push("one") },
        { id: "two", title: "Two", run: () => void ran.push("two") },
      ],
    });
    store.open();
    render(<CommandPalette store={store} />);

    await act(async () => {
      fireEvent.click(row("two") as Element);
    });
    expect(ran).toEqual(["two"]);
  });
});

describe("type to search", () => {
  test("typing on a non-input element moves focus to the search field", () => {
    const store = make();
    store.open();
    render(<CommandPalette store={store} />);

    const footer = document.querySelector("[data-slot=footer-action]") as HTMLElement;
    footer.focus();
    expect(document.activeElement).toBe(footer);
    fireEvent.keyDown(footer, { key: "a" });
    expect(document.activeElement).toBe(search());
  });

  test("shortcuts and the space key on a button do not steal focus", () => {
    const store = make();
    store.open();
    render(<CommandPalette store={store} />);

    const footer = document.querySelector("[data-slot=footer-action]") as HTMLElement;
    footer.focus();
    fireEvent.keyDown(footer, { key: "a", metaKey: true });
    fireEvent.keyDown(footer, { key: " " });
    expect(document.activeElement).toBe(footer);
  });
});
