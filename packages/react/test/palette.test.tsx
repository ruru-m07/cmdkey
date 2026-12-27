// biome-ignore-all lint/correctness/noComponentHookFactories: each test renders its own throwaway component.
import { afterEach, describe, expect, test } from "bun:test";
import { act, cleanup, fireEvent, render } from "@testing-library/react";
import { useRef } from "react";

import {
  useCommandActions,
  useCommandFooter,
  useCommandForm,
  useCommandItem,
  useCommandKeys,
  useCommandList,
  useCommandSearch,
} from "../src/index.js";
import { CommandStore as Store } from "../src/store.js";

type CommandStore = Store;

afterEach(cleanup);

function make(): CommandStore {
  return new Store({
    commands: [
      {
        id: "alpha",
        title: "Alpha",
        section: "A",
        actions: [{ type: "run", id: "archive", title: "Archive", run: () => undefined }],
        run: () => undefined,
      },
      { id: "beta", title: "Beta", section: "A", run: () => undefined },
      { id: "gamma", title: "Gamma", section: "B", run: () => undefined },
    ],
  });
}

function Row({ store, item }: { store: CommandStore; item: { id: string; title: string } }) {
  const row = useCommandItem(store, item as never, { id: "t" });
  return <li {...(row.getItemProps() as object)}>{item.title}</li>;
}

/** A palette nobody would design: a bare list, built from hooks only. */
function Bare({ store }: { store: CommandStore }) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const search = useCommandSearch(store, { id: "t" });
  const list = useCommandList(store, { id: "t", scrollRef });
  const keys = useCommandKeys(store, { hotkey: false });
  const footer = useCommandFooter(store);
  const actions = useCommandActions(store, { id: "t" });
  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: a test fixture that forwards keys.
    <div data-testid="surface" onKeyDown={(event) => keys.handleKeyDown(event)}>
      <input aria-label="Search" {...search.getInputProps()} />
      <div ref={scrollRef}>
        <ul {...(list.getListProps() as object)}>
          {list.sections.flatMap((section) =>
            section.items.map((item) => <Row item={item} key={item.id} store={store} />),
          )}
        </ul>
      </div>
      <output data-testid="info">
        {list.count}|{list.activeIndex}|{list.state}
      </output>
      <button {...footer.getMoreProps()}>more:{String(footer.more)}</button>
      {actions.open ? (
        <section>
          <input aria-label="Actions" {...actions.getSearchProps()} />
          <ul {...(actions.getListProps() as object)}>
            {actions.items.map((item) => (
              <li key={item.id} {...(actions.getItemProps(item) as object)}>
                {item.title}
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}

describe("palette hooks", () => {
  test("search wires a combobox to the list and follows the active row", () => {
    const store = make();
    store.open();
    const view = render(<Bare store={store} />);
    const input = view.getByLabelText("Search") as HTMLInputElement;
    const list = view.container.querySelector("[role=listbox]") as HTMLElement;

    expect(input.getAttribute("role")).toBe("combobox");
    expect(input.getAttribute("aria-controls")).toBe(list.id);
    expect(input.getAttribute("aria-activedescendant")).toBe("cmdkeyt-item-alpha");
    expect(view.getByTestId("info").textContent).toBe("3|0|ready");

    act(() => store.move("next"));
    expect(input.getAttribute("aria-activedescendant")).toBe("cmdkeyt-item-beta");
    expect(view.getByTestId("info").textContent).toBe("3|1|ready");
  });

  test("typing in the search field sets the query", () => {
    const store = make();
    store.open();
    const view = render(<Bare store={store} />);
    fireEvent.change(view.getByLabelText("Search"), { target: { value: "gam" } });
    expect(store.query()).toBe("gam");
    expect(view.getByTestId("info").textContent).toBe("1|0|ready");
  });

  test("a row re-renders only when its own active state changes", () => {
    const store = make();
    store.open();
    const renders: Record<string, number> = {};
    function Counting({ id }: { id: string }) {
      renders[id] = (renders[id] ?? 0) + 1;
      const item = store.list().find((entry) => entry.id === id);
      const row = useCommandItem(store, item as never, { id: "t" });
      return <li {...(row.getItemProps() as object)}>{id}</li>;
    }
    render(
      <ul>
        <Counting id="alpha" />
        <Counting id="beta" />
        <Counting id="gamma" />
      </ul>,
    );
    const before = { ...renders };
    act(() => store.move("next"));
    expect(renders.alpha).toBe((before.alpha ?? 0) + 1);
    expect(renders.beta).toBe((before.beta ?? 0) + 1);
    expect(renders.gamma).toBe(before.gamma ?? 0);
  });

  test("clicking an option runs it and keys on the surface reach the store", async () => {
    const ran: string[] = [];
    const store = new Store({
      commands: [
        { id: "one", title: "One", run: () => void ran.push("one") },
        { id: "two", title: "Two", run: () => void ran.push("two") },
      ],
    });
    store.open();
    const view = render(<Bare store={store} />);
    await act(async () => {
      fireEvent.click(view.getByText("Two"));
    });
    expect(ran).toEqual(["two"]);

    const input = view.getByLabelText("Search");
    fireEvent.keyDown(input, { key: "ArrowUp" });
    expect(store.activeId()).toBe("one");
  });

  test("typing on a non-input element moves focus to search", () => {
    const store = make();
    store.open();
    const view = render(<Bare store={store} />);
    const button = view.getByText(/more:/) as HTMLElement;
    button.focus();
    fireEvent.keyDown(button, { key: "x" });
    expect(document.activeElement).toBe(view.getByLabelText("Search"));
    fireEvent.keyDown(button, { key: "x", metaKey: true });
  });

  test("the actions hooks expose a second combobox over the same store", () => {
    const store = make();
    store.open();
    const view = render(<Bare store={store} />);
    expect(view.getByText("more:true")).not.toBeNull();
    act(() => store.openActions());
    const second = view.getByLabelText("Actions");
    expect(second.getAttribute("data-cmdkey-search")).toBe("actions");
    expect(second.getAttribute("aria-activedescendant")).toBe("cmdkeyt-action-archive");
    expect(view.getByText("Archive").getAttribute("role")).toBe("option");
  });
});

describe("useCommandForm", () => {
  test("submits through the store and focuses the first invalid control", async () => {
    const store = make();
    store.open();
    store.push({
      id: "form",
      kind: "form",
      title: "Create",
      fields: [{ id: "title", label: "Title", type: "text", required: true }],
      submit: { type: "run", id: "save", title: "Save", run: () => ({ type: "pop" }) },
    });
    function Form() {
      const form = useCommandForm(store);
      return (
        <form {...form.getFormProps()}>
          <input
            aria-invalid={form.draft.errors.title != null}
            aria-label="Title"
            value={String(form.draft.values.title ?? "")}
            onChange={(event) => form.setField("title", event.target.value)}
          />
          <button type="submit">Save</button>
        </form>
      );
    }
    const view = render(<Form />);
    expect(document.activeElement).toBe(view.getByLabelText("Title"));

    (document.activeElement as HTMLElement).blur();
    await act(async () => {
      fireEvent.submit(view.container.querySelector("form") as Element);
    });
    expect(document.activeElement).toBe(view.getByLabelText("Title"));
    expect(store.draft().errors.title).toBe("Title is required");
  });
});
