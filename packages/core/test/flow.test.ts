import { describe, expect, test } from "bun:test";

import { createMemoryRankingStore } from "../src/ranking.js";
import type { FeedbackCommit, RankingStore } from "../src/ranking-types.js";
import { CommandStore } from "../src/store.js";
import type {
  Command,
  CommandAction,
  CommandSource,
  Outcome,
  PageInput,
  SourceBatch,
} from "../src/types.js";

function listen(store: CommandStore): { count: number } {
  const seen = { count: 0 };
  store.subscribe(() => {
    seen.count += 1;
  });
  return seen;
}

function ids(store: CommandStore): string[] {
  return store.list().map((item) => item.id);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

async function rejection(body: () => Promise<unknown>): Promise<string> {
  try {
    await body();
  } catch (error) {
    return error instanceof Error ? error.message : "";
  }
  return "";
}

function recordingRanking(commits: FeedbackCommit[], now: number): RankingStore {
  const inner = createMemoryRankingStore({ now: () => now });
  return {
    load: (request) => inner.load(request),
    commit: (commit) => {
      commits.push(commit);
      return inner.commit(commit);
    },
    reset: (selector) => inner.reset(selector),
    subscribe: (listener) => inner.subscribe?.(listener) ?? (() => undefined),
  };
}

function textForm(): PageInput {
  return {
    id: "edit",
    kind: "form",
    title: "Edit",
    fields: [{ id: "title", label: "Title", type: "text", required: true }],
    submit: { type: "run", id: "save", title: "Save", run: () => ({ type: "pop" }) },
  };
}

const replace = (items: SourceBatch["items"], nextCursor?: string): SourceBatch => ({
  operation: "replace",
  items,
  done: true,
  ...(nextCursor != null ? { nextCursor } : {}),
});

describe("sources", () => {
  test("registerSource checks the boundary", () => {
    const store = new CommandStore();
    const search: CommandSource["search"] = () => replace([]);

    expect(() => store.registerSource({ id: " ", search })).toThrow(
      "CommandStore.registerSource: id must be a non-empty string",
    );
    expect(() =>
      store.registerSource({
        id: "files",
        search: undefined as unknown as CommandSource["search"],
      }),
    ).toThrow("CommandStore.registerSource: search must be a function");
    expect(() => store.registerSource({ id: "files", limit: -1, search })).toThrow(
      "CommandStore.registerSource: limit must be a non-negative integer",
    );
    expect(() => store.registerSource({ id: "files", minQueryLength: 1.5, search })).toThrow(
      "CommandStore.registerSource: minQueryLength must be a non-negative integer",
    );
  });

  test("a synchronous search is visible before setQuery returns", () => {
    const store = new CommandStore();
    store.registerSource({
      id: "files",
      minQueryLength: 1,
      search: () => replace([{ id: "row", title: "Alpha", subtitle: "Today", section: "Files" }]),
    });
    let during: readonly string[] = [];
    const seen = listen(store);
    store.subscribe(() => {
      during = ids(store);
    });

    store.setQuery("a");

    expect(seen.count).toBe(1);
    expect(during).toEqual(["files/row"]);
    expect(store.list().map((item) => item.title)).toEqual(["Alpha"]);
    expect(store.list().map((item) => item.subtitle)).toEqual(["Today"]);
    expect(store.list().map((item) => item.section)).toEqual(["Files"]);
    expect(store.list().every((item) => item.disabled === false && !("active" in item))).toBe(true);
    expect(store.listState()).toBe("ready");
  });

  test("a late source generation does not replace a newer query", async () => {
    let finish: (batch: SourceBatch) => void = () => undefined;
    let aborted = false;
    const store = new CommandStore();
    store.registerSource({
      id: "files",
      minQueryLength: 1,
      search: ({ query, signal }) => {
        if (query !== "old") return replace([{ id: "new", title: "New" }]);
        return new Promise<SourceBatch>((resolve) => {
          signal.addEventListener("abort", () => {
            aborted = true;
          });
          finish = resolve;
        });
      },
    });

    store.setQuery("old");
    expect(store.listState()).toBe("loading");
    expect(ids(store)).toEqual([]);

    store.setQuery("new");
    expect(aborted).toBe(true);
    expect(ids(store)).toEqual(["files/new"]);

    finish(replace([{ id: "old", title: "Old" }]));
    await sleep(0);

    expect(ids(store)).toEqual(["files/new"]);
    expect(store.listState()).toBe("ready");
  });

  test("loading keeps the previous items", async () => {
    let finish: (batch: SourceBatch) => void = () => undefined;
    const store = new CommandStore();
    store.registerSource({
      id: "files",
      minQueryLength: 1,
      search: ({ query }) => {
        if (query === "a") return replace([{ id: "row", title: "Alpha" }]);
        return new Promise<SourceBatch>((resolve) => {
          finish = resolve;
        });
      },
    });

    store.setQuery("a");
    expect(ids(store)).toEqual(["files/row"]);

    store.setQuery("al");
    expect(store.listState()).toBe("loading");
    expect(store.list().map((item) => item.title)).toEqual(["Alpha"]);

    finish(replace([{ id: "row", title: "Alpine" }]));
    await sleep(0);

    expect(store.list().map((item) => item.title)).toEqual(["Alpine"]);
    expect(store.listState()).toBe("ready");
  });

  test("a failed search keeps the previous items", async () => {
    let fail = false;
    const store = new CommandStore();
    store.registerSource({
      id: "files",
      minQueryLength: 1,
      search: () => {
        if (fail) return Promise.reject(new Error("offline"));
        return replace([{ id: "row", title: "Alpha" }]);
      },
    });

    store.setQuery("a");
    fail = true;
    store.setQuery("al");
    expect(store.listState()).toBe("loading");
    await sleep(0);

    expect(store.listState()).toBe("error");
    expect(store.list().map((item) => item.title)).toEqual(["Alpha"]);
  });

  test("a thrown search keeps the previous items", () => {
    let fail = false;
    const store = new CommandStore();
    store.registerSource({
      id: "files",
      minQueryLength: 1,
      search: () => {
        if (fail) throw new Error("offline");
        return replace([{ id: "row", title: "Alpha" }]);
      },
    });

    store.setQuery("a");
    fail = true;
    store.setQuery("al");

    expect(store.listState()).toBe("error");
    expect(store.list().map((item) => item.title)).toEqual(["Alpha"]);
  });

  test("patch removes before upsert and limit keeps the first rows", () => {
    const store = new CommandStore();
    store.registerSource({
      id: "files",
      minQueryLength: 1,
      limit: 2,
      search: ({ query }) => {
        if (query === " ") {
          return replace([
            { id: "alpha", title: "Alpha" },
            { id: "alpine", title: "Alpine" },
            { id: "altar", title: "Altar" },
          ]);
        }
        return {
          operation: "patch",
          remove: ["alpha"],
          items: [
            { id: "alpine", title: "Alpine one" },
            { id: "alpine", title: "Alpine two" },
            { id: "album", title: "Album" },
          ],
          done: true,
        };
      },
    });

    // Both queries normalize to empty, so ranking keeps the source order.
    store.setQuery(" ");
    expect(ids(store)).toEqual(["files/alpha", "files/alpine"]);

    store.setQuery("  ");
    expect(store.list().map((item) => [item.id, item.title])).toEqual([
      ["files/alpine", "Alpine two"],
      ["files/album", "Album"],
    ]);
  });

  test("loadMore appends the next patch and passes the raw query", () => {
    const requests: { query: string; cursor: string | undefined }[] = [];
    const store = new CommandStore();
    store.registerSource({
      id: "files",
      minQueryLength: 1,
      search: ({ query, cursor }) => {
        requests.push({ query, cursor });
        if (cursor == null) return replace([{ id: "alpha", title: "Alpha" }], "2");
        return { operation: "patch", items: [{ id: "alpine", title: "Alpine" }], done: true };
      },
    });

    store.setQuery("  a");
    const seen = listen(store);
    store.loadMore();

    expect(seen.count).toBe(1);
    expect(requests).toEqual([
      { query: "  a", cursor: undefined },
      { query: "  a", cursor: "2" },
    ]);
    expect(ids(store)).toEqual(["files/alpha", "files/alpine"]);
    expect(store.listState()).toBe("ready");

    store.loadMore();
    expect(seen.count).toBe(1);
  });

  test("a replace during loadMore errors and keeps the rows", () => {
    const store = new CommandStore();
    store.registerSource({
      id: "files",
      minQueryLength: 1,
      search: ({ cursor }) => {
        if (cursor == null) return replace([{ id: "alpha", title: "Alpha" }], "2");
        return replace([{ id: "alpine", title: "Alpine" }]);
      },
    });

    store.setQuery("a");
    store.loadMore();

    expect(store.listState()).toBe("error");
    expect(ids(store)).toEqual(["files/alpha"]);
  });

  test("loadMore does nothing while actions are open", () => {
    let pages = 0;
    const store = new CommandStore({
      commands: [
        {
          id: "inbox",
          title: "Inbox",
          actions: [{ type: "run", id: "pin", title: "Pin", run: () => ({ type: "stay" }) }],
        },
      ],
    });
    store.registerSource({
      id: "files",
      search: ({ cursor }) => {
        pages += 1;
        if (cursor == null) return replace([{ id: "alpha", title: "Alpha" }], "2");
        return { operation: "patch", items: [{ id: "alpine", title: "Alpine" }], done: true };
      },
    });

    expect(pages).toBe(1);
    expect(ids(store)).toEqual(["inbox", "files/alpha"]);
    store.openActions();
    const seen = listen(store);
    store.loadMore();
    expect(seen.count).toBe(0);
    expect(pages).toBe(1);
    expect(ids(store)).toEqual(["inbox", "files/alpha"]);
  });

  test("a promise that is not done fails without applying", async () => {
    const store = new CommandStore();
    store.registerSource({
      id: "files",
      minQueryLength: 1,
      search: () =>
        Promise.resolve({
          operation: "replace",
          items: [{ id: "row", title: "Alpha" }],
          done: false,
        }),
    });

    store.setQuery("a");
    expect(store.listState()).toBe("loading");
    await sleep(0);

    expect(store.listState()).toBe("error");
    expect(ids(store)).toEqual([]);
  });

  test("a synchronous batch that is not done does not apply", () => {
    const store = new CommandStore();
    store.registerSource({
      id: "files",
      minQueryLength: 1,
      search: () => ({ operation: "replace", items: [{ id: "row", title: "Alpha" }], done: false }),
    });

    store.setQuery("a");

    expect(store.listState()).toBe("error");
    expect(ids(store)).toEqual([]);
  });

  test("an iterator that ends without done becomes ready", async () => {
    const store = new CommandStore();
    store.registerSource({
      id: "files",
      minQueryLength: 1,
      search: async function* search(): AsyncGenerator<SourceBatch> {
        yield { operation: "replace", items: [{ id: "row", title: "Alpha" }], done: false };
      },
    });

    store.setQuery("a");
    await sleep(0);

    expect(ids(store)).toEqual(["files/row"]);
    expect(store.listState()).toBe("ready");
  });

  test("debounce keeps the latest query and a short query clears the rows", async () => {
    const queries: string[] = [];
    const store = new CommandStore();
    store.registerSource({
      id: "files",
      debounceMs: 30,
      minQueryLength: 2,
      search: ({ query }) => {
        queries.push(query);
        return replace([{ id: "row", title: "Alpha" }]);
      },
    });

    store.setQuery("a");
    expect(queries).toEqual([]);
    expect(store.listState()).toBe("empty");

    store.setQuery("al");
    store.setQuery("alp");
    expect(queries).toEqual([]);
    await sleep(70);

    expect(queries).toEqual(["alp"]);
    expect(ids(store)).toEqual(["files/row"]);

    store.setQuery("a");
    expect(queries).toEqual(["alp"]);
    expect(ids(store)).toEqual([]);
    expect(store.listState()).toBe("empty");
  });

  test("root search merges in registration order and a pushed list hides sources", () => {
    const store = new CommandStore({ commands: [{ id: "archive", title: "Archive" }] });
    const search =
      (title: string): CommandSource["search"] =>
      () =>
        replace([{ id: "row", title }]);
    store.registerSource({ id: "files", search: search("Alpha") });
    store.registerSource({ id: "people", search: search("Ada") });

    expect(ids(store)).toEqual(["archive", "files/row", "people/row"]);

    store.push({
      id: "child",
      kind: "list",
      title: "Child",
      commands: [{ id: "only", title: "Only" }],
    });
    expect(ids(store)).toEqual(["only"]);

    store.pop();
    expect(ids(store)).toEqual(["archive", "files/row", "people/row"]);
  });

  test("dispose removes a source and a replaced id keeps the new search", () => {
    const store = new CommandStore();
    const first = store.registerSource({
      id: "files",
      minQueryLength: 1,
      search: () => replace([{ id: "row", title: "Alpha" }]),
    });
    const second = store.registerSource({
      id: "files",
      minQueryLength: 1,
      search: () => replace([{ id: "row", title: "Alpine" }]),
    });

    store.setQuery("al");
    expect(store.list().map((item) => item.title)).toEqual(["Alpine"]);

    first();
    expect(store.list().map((item) => item.title)).toEqual(["Alpine"]);

    second();
    expect(ids(store)).toEqual([]);
    expect(store.listState()).toBe("empty");
  });
});

describe("outcomes", () => {
  test("stay leaves the open page where it is", async () => {
    let calls = 0;
    const store = new CommandStore({
      commands: [
        {
          id: "stay",
          title: "Stay",
          run: () => {
            calls += 1;
            return { type: "stay" };
          },
        },
      ],
    });
    store.open();
    store.setQuery("st");
    const page = store.page();

    expect(await store.run()).toEqual({ status: "success", outcome: { type: "stay" } });
    expect(calls).toBe(1);
    expect(store.openState()).toBe("open");
    expect(store.page()).toBe(page);
    expect(store.query()).toBe("st");
  });

  test("close hides the store and keeps the stack", async () => {
    const store = new CommandStore();
    store.open();
    store.push({
      id: "child",
      kind: "list",
      title: "Child",
      commands: [{ id: "done", title: "Done", run: () => ({ type: "close" }) }],
    });

    expect(await store.run("done")).toMatchObject({
      status: "success",
      outcome: { type: "close" },
    });
    expect(store.openState()).toBe("closed");
    expect(store.page()).toMatchObject({ title: "Child", canGoBack: true });
  });

  test("pop restores the previous query and active id", async () => {
    const store = new CommandStore({
      commands: [
        { id: "inbox", title: "Open inbox" },
        { id: "settings", title: "Open settings" },
      ],
    });
    store.open();
    store.setQuery("set");
    store.push({
      id: "child",
      kind: "list",
      title: "Child",
      commands: [{ id: "back", title: "Back", run: () => ({ type: "pop" }) }],
    });

    expect(store.query()).toBe("");
    expect(await store.run("back")).toMatchObject({ outcome: { type: "pop" } });
    expect(store.page()).toMatchObject({ title: "Commands", canGoBack: false });
    expect(store.query()).toBe("set");
    expect(store.activeId()).toBe("settings");
  });

  test("push opens the next page", async () => {
    const store = new CommandStore({
      commands: [
        {
          id: "go",
          title: "Go",
          run: () => ({
            type: "push",
            page: { id: "detail", kind: "detail", title: "Detail", description: "More" },
          }),
        },
      ],
    });
    store.open();

    await store.run();

    expect(store.page()).toEqual({
      kind: "detail",
      title: "Detail",
      query: "",
      canGoBack: true,
      description: "More",
    });
    expect(store.openState()).toBe("open");
  });

  test("replace swaps the current page", async () => {
    const store = new CommandStore({
      commands: [
        {
          id: "swap",
          title: "Swap",
          run: () => ({
            type: "replace",
            page: {
              id: "other",
              kind: "list",
              title: "Other",
              commands: [{ id: "only", title: "Only" }],
            },
          }),
        },
      ],
    });
    store.open();
    store.setQuery("sw");

    await store.run();

    expect(store.page()).toEqual({ kind: "list", title: "Other", query: "", canGoBack: false });
    expect(ids(store)).toEqual(["only"]);
  });

  test("a second run while one is pending does not start", async () => {
    let calls = 0;
    let release: (outcome: Outcome) => void = () => undefined;
    const store = new CommandStore({
      commands: [
        {
          id: "slow",
          title: "Slow",
          run: () => {
            calls += 1;
            return new Promise<Outcome>((resolve) => {
              release = resolve;
            });
          },
        },
      ],
    });

    const first = store.run();
    const seen = listen(store);
    expect(await store.run()).toEqual({ status: "pending", outcome: { type: "stay" } });
    expect(calls).toBe(1);
    expect(seen.count).toBe(0);

    release({ type: "stay" });
    expect(await first).toEqual({ status: "success", outcome: { type: "stay" } });
    expect(seen.count).toBe(1);
  });

  test("a disabled command and a missing active id do not throw", async () => {
    const empty = new CommandStore();
    expect(await empty.run()).toEqual({ status: "disabled", outcome: { type: "stay" } });

    const store = new CommandStore({
      commands: [
        {
          id: "hidden",
          title: "Hidden",
          disabled: true,
          run: () => {
            throw new Error("ran");
          },
        },
      ],
    });
    const seen = listen(store);
    expect(await store.run()).toEqual({ status: "disabled", outcome: { type: "stay" } });
    expect(seen.count).toBe(0);
    expect(await rejection(() => store.run("missing"))).toBe(
      'CommandStore.run: unknown item "missing"',
    );
  });

  test("a thrown command becomes a notice and the next success clears it", async () => {
    const store = new CommandStore({
      commands: [
        {
          id: "bad",
          title: "Bad",
          run: () => {
            throw new Error("nope");
          },
        },
        {
          id: "empty",
          title: "Empty",
          run: () => {
            throw new Error("");
          },
        },
        {
          id: "odd",
          title: "Odd",
          run: () => {
            throw "x";
          },
        },
        { id: "good", title: "Good", run: () => ({ type: "stay" }) },
        {
          id: "bogus",
          title: "Bogus",
          run: () => ({ type: "nope" }) as unknown as Outcome,
        },
      ],
    });

    expect((await store.run("bad")).status).toBe("error");
    expect(store.notice()).toEqual({ message: "nope" });
    store.setQuery("good");
    expect(store.notice()).toBeNull();

    store.setQuery("");
    expect((await store.run("empty")).status).toBe("error");
    expect(store.notice()).toEqual({ message: "The command failed" });
    expect((await store.run("odd")).status).toBe("error");
    expect(store.notice()).toEqual({ message: "The command failed" });
    expect((await store.run("bogus")).status).toBe("error");
    expect(store.notice()).toEqual({ message: "CommandStore.run: outcome is not valid" });
    expect((await store.run("good")).status).toBe("success");
    expect(store.notice()).toBeNull();
    expect(store.page().canGoBack).toBe(false);
  });

  test("two page loads never reuse an operation id", async () => {
    const commits: FeedbackCommit[] = [];
    const run = async () => {
      const store = new CommandStore({
        ranking: recordingRanking(commits, 0),
        commands: [{ id: "a", title: "A", run: () => ({ type: "stay" }) }],
      });
      await store.run("a");
    };
    await run();
    await run();
    expect(commits).toHaveLength(2);
    expect(commits[0]?.operationId).not.toBe(commits[1]?.operationId);
  });

  test("a successful run records the origin command without reordering", async () => {
    const now = 1_700_000_000_000;
    const commits: FeedbackCommit[] = [];
    const store = new CommandStore({
      now: () => now,
      ranking: recordingRanking(commits, now),
      commands: [
        {
          id: "inbox",
          title: "Inbox",
          actions: [
            { type: "run", id: "archive", title: "Archive", run: () => ({ type: "stay" }) },
          ],
        },
        { id: "settings", title: "Settings", personalize: false, run: () => ({ type: "stay" }) },
      ],
    });
    const listed = store.list();

    store.openActions();
    await store.run("archive");
    expect(store.list()).toBe(listed);
    expect(commits.map((commit) => commit.candidateId)).toEqual(["inbox"]);
    expect(commits[0]?.operationId).toMatch(/^commands:.+:1$/);
    expect(commits[0]?.occurredAt).toBe(now);
    expect(commits[0]?.scope).toEqual({ subjectKey: "anonymous", surfaceId: "commands" });
    expect(commits[0]?.queryKey).toBeUndefined();

    store.closeActions();
    await store.run("settings");
    expect(commits).toHaveLength(1);
    expect(store.list()).toBe(listed);
  });

  test("pop at the root does nothing", () => {
    const store = new CommandStore({ commands: [{ id: "one", title: "One" }] });
    const seen = listen(store);

    store.pop();

    expect(seen.count).toBe(0);
    expect(store.activeId()).toBe("one");
  });

  test("the footer lists the active command and the other shortcuts", () => {
    const store = new CommandStore({
      commands: [
        { id: "one", title: "One", shortcut: "mod+1" },
        {
          id: "two",
          title: "Two",
          shortcut: "mod+2",
          actions: [{ type: "run", id: "pin", title: "Pin", run: () => undefined }],
        },
        { id: "three", title: "Three" },
      ],
    });

    expect(store.footer()).toEqual({
      actions: [
        { id: "one", title: "One", shortcut: "mod+1", role: "primary" },
        { id: "two", title: "Two", shortcut: "mod+2", role: "shortcut" },
      ],
      more: false,
    });

    store.move("next");
    expect(store.footer().actions.map((action) => [action.id, action.role])).toEqual([
      ["two", "primary"],
      ["one", "shortcut"],
    ]);
    expect(store.footer().more).toBe(true);
  });
});

describe("action stack", () => {
  const inbox: Command = {
    id: "inbox",
    title: "Open inbox",
    actions: [
      {
        type: "view",
        id: "info",
        title: "Info",
        page: { id: "info", kind: "detail", title: "Info" },
      },
      { type: "run", id: "archive", title: "Archive", run: () => ({ type: "stay" }) },
      { type: "run", id: "pin", title: "Pin", run: () => ({ type: "stay" }) },
      {
        type: "submenu",
        id: "more",
        title: "More",
        actions: [{ type: "run", id: "copy", title: "Copy", run: () => ({ type: "stay" }) }],
      },
    ],
  };

  test("actionsOpen and mainPage stay on the page under the action list", () => {
    const store = new CommandStore({
      commands: [inbox, { id: "settings", title: "Open settings" }],
    });
    store.setQuery("inbox");
    const main = store.mainPage();
    const footer = store.footer();

    expect(store.actionsOpen()).toBe(false);
    expect(main).toEqual({ kind: "list", title: "Commands", query: "inbox", canGoBack: false });
    expect(store.page()).toEqual(main);
    expect(store.footer()).toBe(footer);

    store.openActions();

    expect(store.actionsOpen()).toBe(true);
    expect(store.page()).toMatchObject({ kind: "list", title: "Open inbox", query: "" });
    expect(store.mainPage()).toBe(main);
    expect(store.query()).toBe("");
    expect(store.mainPage().query).toBe("inbox");
  });

  test("closing actions restores the main query and active id", () => {
    const store = new CommandStore({
      commands: [inbox, { id: "settings", title: "Open settings" }],
    });
    store.setQuery("inbox");
    const main = store.list();

    store.openActions();
    expect(store.page()).toMatchObject({ title: "Open inbox", canGoBack: true });
    expect(store.query()).toBe("");
    expect(store.activeId()).toBe("info");
    expect(store.list()).toBe(main);

    store.setActive("pin");
    store.setQuery("pin");
    expect(store.actions().map((item) => item.id)).toEqual(["pin"]);
    expect(store.list()).toBe(main);

    store.closeActions();
    expect(store.query()).toBe("inbox");
    expect(store.activeId()).toBe("inbox");
    expect(store.actions()).toEqual([]);
    expect(store.actions()).toBe(store.actions());
  });

  test("a view pushes the main stack and a submenu pushes the action stack", async () => {
    const store = new CommandStore({ commands: [inbox] });
    const main = store.list();

    store.openActions();
    await store.run("info");
    expect(store.page()).toEqual({ kind: "detail", title: "Info", query: "", canGoBack: true });
    expect(store.actions()).toEqual([]);
    expect(store.list()).toBe(main);

    store.pop();
    store.openActions();
    await store.run("more");
    expect(store.page()).toMatchObject({ title: "More", canGoBack: true });
    expect(store.actions().map((item) => item.id)).toEqual(["copy"]);
    expect(store.list()).toBe(main);

    store.pop();
    expect(store.page()).toMatchObject({ title: "Open inbox" });
    expect(store.actions().map((item) => item.id)).toEqual(["info", "archive", "pin", "more"]);
  });

  test("push targets the main stack and closes actions", () => {
    const store = new CommandStore({ commands: [inbox] });
    store.openActions();

    store.push({
      id: "child",
      kind: "list",
      title: "Child",
      commands: [{ id: "only", title: "Only" }],
    });

    expect(store.actions()).toEqual([]);
    expect(store.page()).toMatchObject({ title: "Child", canGoBack: true });
    expect(ids(store)).toEqual(["only"]);
  });

  test("registered actions are copied", () => {
    const actions: CommandAction[] = [
      { type: "run", id: "archive", title: "Archive", run: () => ({ type: "stay" }) },
    ];
    const store = new CommandStore();
    store.register({ id: "inbox", title: "Inbox", actions });
    actions.push({ type: "run", id: "pin", title: "Pin", run: () => ({ type: "stay" }) });

    store.openActions();

    expect(store.actions().map((item) => item.id)).toEqual(["archive"]);
  });

  test("a detail page keeps its description and actions", async () => {
    const store = new CommandStore();
    store.push({
      id: "pull-request-8",
      kind: "detail",
      title: "Fix ranking",
      description: "cmdkey/cmdkey · #8",
      actions: [
        { type: "run", id: "review", title: "Mark Reviewed", run: () => ({ type: "stay" }) },
      ],
    });

    expect(store.page()).toEqual({
      kind: "detail",
      title: "Fix ranking",
      query: "",
      canGoBack: true,
      description: "cmdkey/cmdkey · #8",
    });
    store.openActions();
    expect(store.page()).toMatchObject({ kind: "list", title: "Actions", canGoBack: true });
    expect(store.actions().map((item) => item.title)).toEqual(["Mark Reviewed"]);
    await store.run();
    expect(store.page()).toMatchObject({ kind: "list", title: "Actions" });
    store.closeActions();
    expect(store.page().kind).toBe("detail");
  });
});

describe("confirmation", () => {
  test("a destructive command waits for confirm and cancel leaves it unrun", async () => {
    let calls = 0;
    const store = new CommandStore({
      commands: [
        {
          id: "delete",
          title: "Delete",
          destructive: true,
          run: () => {
            calls += 1;
            return { type: "close" as const };
          },
        },
      ],
    });
    store.open();
    const seen = listen(store);

    expect(await store.run()).toEqual({ status: "confirmation", outcome: { type: "stay" } });
    expect(calls).toBe(0);
    expect(store.confirmation()).toEqual({ title: "Delete?", kind: "destructive" });
    expect(seen.count).toBe(1);
    expect((await store.run()).status).toBe("confirmation");
    expect(calls).toBe(0);

    store.cancelConfirmation();
    expect(store.confirmation()).toBeNull();
    expect(store.openState()).toBe("open");
    expect(calls).toBe(0);

    await store.run();
    expect(await store.confirm()).toMatchObject({ status: "success", outcome: { type: "close" } });
    expect(calls).toBe(1);
    expect(store.openState()).toBe("closed");
    expect(store.confirmation()).toBeNull();
    expect(await store.confirm()).toBeNull();
  });
});

describe("form draft", () => {
  test("a list page has one empty draft", async () => {
    const store = new CommandStore();

    expect(store.draft()).toBe(store.draft());
    expect(store.draft()).toEqual({
      fields: [],
      values: {},
      errors: {},
      dirty: false,
      submitting: false,
    });
    expect(() => store.setField("title", "A")).toThrow(
      'CommandStore.setField: unknown field "title"',
    );
    expect(await rejection(() => store.submit())).toBe(
      "CommandStore.submit: the current page is not a form",
    );
  });

  test("submit validates, then runs with the draft", async () => {
    let received: unknown;
    const store = new CommandStore();
    store.push({
      id: "create-pr",
      kind: "form",
      title: "Create Pull Request",
      description: "Complete the pull request details.",
      fields: [
        {
          id: "title",
          type: "text",
          label: "Title",
          required: true,
          validate: (value) =>
            typeof value === "string" && value.trim().length < 5
              ? "Use at least five characters."
              : undefined,
        },
        { id: "body", label: "Description", type: "textarea", defaultValue: "" },
        {
          id: "base",
          label: "Base Branch",
          type: "select",
          defaultValue: "main",
          options: [
            { value: "main", label: "main" },
            { value: "develop", label: "develop" },
          ],
        },
        { id: "draft", label: "Create as Draft", type: "checkbox", defaultValue: true },
        { id: "token", label: "Token", type: "password", sensitive: true },
      ],
      submit: {
        type: "run",
        id: "create",
        title: "Create Pull Request",
        run: (values) => {
          received = values;
          return { type: "pop" };
        },
      },
    });

    expect(store.page()).toEqual({
      kind: "form",
      title: "Create Pull Request",
      query: "",
      canGoBack: true,
      description: "Complete the pull request details.",
    });
    expect(store.footer()).toEqual({
      actions: [{ id: "create", title: "Create Pull Request", role: "submit" }],
      more: false,
    });
    expect(store.draft()).toBe(store.draft());
    expect(store.draft().values).toEqual({ body: "", base: "main", draft: true });
    expect(() => store.setField("title", 1)).toThrow(
      'CommandStore.setField: value does not match "title"',
    );
    expect(store.draft().dirty).toBe(false);
    expect(() => store.setField("missing", "x")).toThrow(
      'CommandStore.setField: unknown field "missing"',
    );

    expect((await store.submit()).status).toBe("error");
    expect(store.draft().errors).toEqual({ title: "Title is required" });
    store.setField("title", "    ");
    expect(store.draft().errors.title).toBeUndefined();
    expect((await store.submit()).status).toBe("error");
    expect(store.draft().errors.title).toBe("Use at least five characters.");

    store.setField("title", "Alpha");
    store.setField("token", "secret");
    expect(store.draft().values.token).toBe("secret");
    expect((await store.submit()).status).toBe("success");
    expect(received).toEqual({
      body: "",
      base: "main",
      draft: true,
      title: "Alpha",
      token: "secret",
    });
    expect(store.page().kind).toBe("list");
    expect(store.confirmation()).toBeNull();
  });

  test("an empty multi-select is missing and zero is present", async () => {
    let received: unknown;
    const store = new CommandStore();
    store.push({
      id: "edit",
      kind: "form",
      title: "Edit",
      fields: [
        {
          id: "labels",
          label: "Labels",
          type: "multi-select",
          required: true,
          options: [{ value: "bug", label: "Bug" }],
        },
        { id: "count", label: "Count", type: "number", required: true },
      ],
      submit: {
        type: "run",
        id: "save",
        title: "Save",
        run: (values) => {
          received = values;
          return { type: "stay" };
        },
      },
    });

    expect((await store.submit()).status).toBe("error");
    expect(store.draft().errors).toEqual({
      labels: "Labels is required",
      count: "Count is required",
    });
    store.setField("labels", []);
    store.setField("count", 0);
    expect((await store.submit()).status).toBe("error");
    expect(store.draft().errors).toEqual({ labels: "Labels is required" });
    store.setField("labels", ["bug"]);
    expect((await store.submit()).status).toBe("success");
    expect(received).toEqual({ labels: ["bug"], count: 0 });
  });

  test("a required checkbox rejects false", async () => {
    let calls = 0;
    const store = new CommandStore();
    store.push({
      id: "edit",
      kind: "form",
      title: "Edit",
      fields: [{ id: "agree", label: "Agree", type: "checkbox", required: true }],
      submit: {
        type: "run",
        id: "save",
        title: "Save",
        run: () => {
          calls += 1;
          return { type: "stay" };
        },
      },
    });

    store.setField("agree", false);
    expect((await store.submit()).status).toBe("error");
    expect(store.draft().errors.agree).toBe("Agree is required");
    expect(calls).toBe(0);
    store.setField("agree", true);
    expect((await store.submit()).status).toBe("success");
    expect(calls).toBe(1);
  });

  test("a field edit during validation aborts submit", async () => {
    let calls = 0;
    const store = new CommandStore();
    store.push({
      id: "edit",
      kind: "form",
      title: "Edit",
      fields: [
        {
          id: "title",
          label: "Title",
          type: "text",
          validate: async () => {
            store.setField("title", "changed");
            return undefined;
          },
        },
      ],
      submit: {
        type: "run",
        id: "save",
        title: "Save",
        run: () => {
          calls += 1;
          return { type: "stay" };
        },
      },
    });
    store.setField("title", "first");

    expect((await store.submit()).status).toBe("error");
    expect(calls).toBe(0);
    expect(store.draft().values.title).toBe("changed");
    expect(store.draft().submitting).toBe(false);
  });

  test("a destructive submit runs without a second confirmation", async () => {
    let calls = 0;
    const store = new CommandStore();
    store.push({
      id: "edit",
      kind: "form",
      title: "Edit",
      fields: [{ id: "title", label: "Title", type: "text", defaultValue: "Ready" }],
      submit: {
        type: "run",
        id: "save",
        title: "Save",
        destructive: true,
        run: () => {
          calls += 1;
          return { type: "stay" };
        },
      },
    });

    expect((await store.submit()).status).toBe("success");
    expect(calls).toBe(1);
    expect(store.confirmation()).toBeNull();
    expect(store.draft().dirty).toBe(false);
  });

  test("a failed submit stays on the dirty form", async () => {
    const store = new CommandStore();
    store.push({
      id: "edit",
      kind: "form",
      title: "Edit",
      fields: [{ id: "title", label: "Title", type: "text", defaultValue: "Ready" }],
      submit: {
        type: "run",
        id: "save",
        title: "Save",
        run: () => {
          throw new Error("save failed");
        },
      },
    });
    store.setField("title", "Alpha");

    expect((await store.submit()).status).toBe("error");
    expect(store.notice()).toEqual({ message: "save failed" });
    expect(store.page().kind).toBe("form");
    expect(store.draft().dirty).toBe(true);
    expect(store.draft().submitting).toBe(false);
  });

  test("a dirty form asks before pop and reset", async () => {
    const store = new CommandStore();
    store.push(textForm());
    store.setField("title", "Alpha");

    store.pop();
    expect(store.confirmation()).toEqual({ title: "Discard changes?", kind: "discard" });
    expect(store.page().kind).toBe("form");
    store.cancelConfirmation();
    expect(store.confirmation()).toBeNull();
    expect(store.draft().values.title).toBe("Alpha");

    store.pop();
    await store.confirm();
    expect(store.page()).toEqual({ kind: "list", title: "Commands", query: "", canGoBack: false });

    store.push(textForm());
    store.setField("title", "Alpha");
    store.reset();
    expect(store.confirmation()?.kind).toBe("discard");
    expect(store.page().kind).toBe("form");
    await store.confirm();
    expect(store.page().canGoBack).toBe(false);
    expect(store.draft().dirty).toBe(false);
  });

  test("close keeps a dirty draft and opening again starts at the root", () => {
    const store = new CommandStore();
    store.open();
    store.push(textForm());
    store.setField("title", "Alpha");

    store.close();
    expect(store.confirmation()).toBeNull();
    expect(store.openState()).toBe("closed");
    expect(store.draft().dirty).toBe(true);

    store.open();
    expect(store.openState()).toBe("open");
    expect(store.page().kind).toBe("list");
    expect(store.draft().dirty).toBe(false);
  });

  test("popping actions leaves the dirty form in place", () => {
    const store = new CommandStore();
    store.push({
      ...textForm(),
      actions: [{ type: "run", id: "extra", title: "Extra", run: () => ({ type: "stay" }) }],
    });
    store.setField("title", "Alpha");
    store.openActions();

    store.pop();

    expect(store.confirmation()).toBeNull();
    expect(store.page().kind).toBe("form");
    expect(store.draft().dirty).toBe(true);
    expect(store.actions()).toEqual([]);
  });

  test("a command pop leaves a dirty form without asking", async () => {
    const store = new CommandStore({
      commands: [{ id: "leave", title: "Leave", run: () => ({ type: "pop" }) }],
    });
    store.push(textForm());
    store.setField("title", "Alpha");

    expect(await store.run("leave")).toMatchObject({ status: "success", outcome: { type: "pop" } });
    expect(store.confirmation()).toBeNull();
    expect(store.page().kind).toBe("list");
  });

  test("a custom page needs a render key", () => {
    const store = new CommandStore();

    expect(() => store.push({ id: "preview", kind: "custom", title: "Preview" })).toThrow(
      "CommandStore.push: a custom page needs a renderKey",
    );
    store.push({ id: "preview", kind: "custom", title: "Preview", renderKey: "preview" });
    expect(store.page()).toEqual({
      kind: "custom",
      title: "Preview",
      query: "",
      canGoBack: true,
      renderKey: "preview",
    });
  });
});

describe("keyboard", () => {
  test("arrows move and enter runs", async () => {
    let ran = "";
    const store = new CommandStore({
      commands: [
        {
          id: "one",
          title: "One",
          run: () => {
            ran = "one";
          },
        },
        {
          id: "two",
          title: "Two",
          run: () => {
            ran = "two";
          },
        },
      ],
    });

    expect(store.handleKey({ key: "ArrowDown" })).toBe(true);
    expect(store.activeId()).toBe("two");
    expect(store.handleKey({ key: "ArrowUp" })).toBe(true);
    expect(store.activeId()).toBe("one");
    expect(store.handleKey({ key: "Enter" })).toBe(true);
    await sleep(0);
    expect(ran).toBe("one");
  });

  test("escape cancels a confirmation before it closes actions", async () => {
    let calls = 0;
    const store = new CommandStore({
      commands: [
        {
          id: "inbox",
          title: "Inbox",
          actions: [
            {
              type: "run",
              id: "delete",
              title: "Delete",
              destructive: true,
              run: () => {
                calls += 1;
                return { type: "stay" };
              },
            },
          ],
        },
      ],
    });
    store.setQuery("in");
    store.openActions();
    await store.run();

    expect(store.handleKey({ key: "Escape" })).toBe(true);
    expect(store.confirmation()).toBeNull();
    expect(calls).toBe(0);
    expect(store.actions().map((item) => item.id)).toEqual(["delete"]);

    expect(store.handleKey({ key: "Escape" })).toBe(true);
    expect(store.actions()).toEqual([]);
    expect(store.query()).toBe("in");
  });

  test("escape pops, then clears the query, then does nothing", () => {
    const store = new CommandStore({ commands: [{ id: "one", title: "One" }] });
    store.push({
      id: "child",
      kind: "list",
      title: "Child",
      commands: [{ id: "only", title: "Only" }],
    });
    store.setQuery("on");

    expect(store.handleKey({ key: "Escape" })).toBe(true);
    expect(store.page()).toMatchObject({ title: "Commands", canGoBack: false });
    expect(store.query()).toBe("");

    store.setQuery("o");
    expect(store.handleKey({ key: "Escape" })).toBe(true);
    expect(store.query()).toBe("");
    expect(store.handleKey({ key: "Escape" })).toBe(false);
  });

  test("backspace on an empty query pops", () => {
    const store = new CommandStore();
    store.push({
      id: "child",
      kind: "list",
      title: "Child",
      commands: [{ id: "only", title: "Only" }],
    });
    store.setQuery("o");

    expect(store.handleKey({ key: "Backspace" })).toBe(false);
    expect(store.page().title).toBe("Child");
    store.setQuery("");
    expect(store.handleKey({ key: "Backspace" })).toBe(true);
    expect(store.page().canGoBack).toBe(false);
  });

  test("escape on a dirty form asks before popping", () => {
    const store = new CommandStore();
    store.push(textForm());
    store.setField("title", "Alpha");

    expect(store.handleKey({ key: "Escape" })).toBe(true);
    expect(store.confirmation()?.kind).toBe("discard");
    expect(store.page().kind).toBe("form");
  });

  test("enter confirms and submits", async () => {
    let ran = false;
    const store = new CommandStore({
      commands: [
        {
          id: "delete",
          title: "Delete",
          destructive: true,
          run: () => {
            ran = true;
            return { type: "stay" };
          },
        },
      ],
    });
    await store.run();
    expect(store.handleKey({ key: "Enter" })).toBe(true);
    await sleep(0);
    expect(ran).toBe(true);
    expect(store.confirmation()).toBeNull();

    let submitted = false;
    store.push({
      id: "edit",
      kind: "form",
      title: "Edit",
      fields: [{ id: "title", label: "Title", type: "text", defaultValue: "Ready" }],
      submit: {
        type: "run",
        id: "save",
        title: "Save",
        run: () => {
          submitted = true;
          return { type: "stay" };
        },
      },
    });
    expect(store.handleKey({ key: "Enter" })).toBe(true);
    await sleep(0);
    expect(submitted).toBe(true);
  });

  test("the first enabled shortcut wins", async () => {
    let ran = "";
    const store = new CommandStore({
      commands: [
        {
          id: "hidden",
          title: "Hidden",
          shortcut: "mod+,",
          disabled: true,
          run: () => {
            ran = "hidden";
          },
        },
        {
          id: "settings",
          title: "Settings",
          shortcut: "mod+,",
          run: () => {
            ran = "settings";
          },
        },
        {
          id: "shift",
          title: "Shift",
          shortcut: "shift+k",
          run: () => {
            ran = "shift";
          },
        },
        {
          id: "hyper",
          title: "Hyper",
          shortcut: "hyper+k",
          run: () => {
            ran = "hyper";
          },
        },
      ],
    });

    expect(store.handleKey({ key: ",", metaKey: true })).toBe(true);
    await sleep(0);
    expect(ran).toBe("settings");

    ran = "";
    expect(store.handleKey({ key: ",", ctrlKey: true })).toBe(true);
    await sleep(0);
    expect(ran).toBe("settings");
    expect(store.handleKey({ key: ",", metaKey: true, altKey: true })).toBe(false);

    expect(store.handleKey({ key: "K", shiftKey: true })).toBe(true);
    await sleep(0);
    expect(ran).toBe("shift");
    expect(store.handleKey({ key: "k" })).toBe(false);
    expect(ran).toBe("shift");
  });
});

describe("stable reads", () => {
  // useSyncExternalStore loops forever when a read returns a new object for the same state.
  function reads(store: CommandStore): readonly unknown[] {
    return [
      store.list(),
      store.sections(),
      store.page(),
      store.mainPage(),
      store.footer(),
      store.draft(),
      store.actions(),
      store.confirmation(),
      store.notice(),
    ];
  }

  function expectStable(store: CommandStore): void {
    const first = reads(store);
    const second = reads(store);
    first.forEach((value, index) => {
      expect(value).toBe(second[index]);
    });
  }

  test("a list page", () => {
    const store = new CommandStore();
    store.register({ id: "a", title: "A", shortcut: "mod+a", run: () => undefined });
    store.open();
    expectStable(store);
    store.setQuery("a");
    expectStable(store);
  });

  test("a form page", () => {
    const store = new CommandStore();
    store.push(textForm());
    expectStable(store);
    store.setField("title", "hello");
    expectStable(store);
  });

  test("a footer read is unchanged by arrow movement", () => {
    const store = new CommandStore();
    store.registerAll([
      { id: "a", title: "A", run: () => undefined },
      { id: "b", title: "B", run: () => undefined },
    ]);
    const list = store.list();
    store.move("next");
    expect(store.list()).toBe(list);
    expectStable(store);
  });
});

describe("query-aware learning", () => {
  const tick = () => sleep(5);
  const commands = (): Command[] => [
    { id: "alpha", title: "Search alpha", run: () => ({ type: "stay" }) },
    { id: "beta", title: "Search beta", run: () => ({ type: "stay" }) },
    { id: "gamma", title: "Other gamma", keywords: ["search"], run: () => ({ type: "stay" }) },
  ];

  test("a command picked for a query rises for that query only", async () => {
    const store = new CommandStore({ commands: commands() });
    store.setQuery("search");
    await store.run("beta");
    await tick();

    store.setQuery("");
    store.setQuery("search");
    expect(ids(store)[0]).toBe("beta");

    // A different query has no query-specific boost for beta.
    store.setQuery("gamma");
    expect(ids(store)[0]).toBe("gamma");
  });

  test("a fingerprint arrives later and re-ranks the query on screen once", async () => {
    const policy = {
      strategy: "fingerprint" as const,
      fingerprintKeyId: "test",
      fingerprint: async (input: string) => {
        await sleep(2);
        return `fp:${input.length}:${input.slice(-6)}`;
      },
    };
    const ranking = createMemoryRankingStore({ now: Date.now });
    const first = new CommandStore({ commands: commands(), queryPolicy: policy, ranking });
    first.setQuery("search");
    await first.run("beta");
    await sleep(20);

    // A new page load: nothing is cached, so the key has to be derived.
    const store = new CommandStore({ commands: commands(), queryPolicy: policy, ranking });
    await sleep(10);
    const seen = listen(store);
    store.setQuery("search");
    ids(store); // a render reads the list, which asks for the query's key
    const before = seen.count;
    await sleep(20);
    expect(seen.count).toBe(before + 1);
    expect(ids(store)[0]).toBe("beta");
  });

  test("the query is learned from before the run's outcome replaces the page", async () => {
    const commits: FeedbackCommit[] = [];
    const store = new CommandStore({
      commands: [
        {
          id: "open",
          title: "Open item",
          run: () => ({ type: "push", page: { id: "d", kind: "detail", title: "Item" } }),
        },
      ],
      ranking: recordingRanking(commits, 0),
      queryPolicy: { strategy: "plain" },
    });
    store.setQuery("ope");
    await store.run("open");
    expect(commits[0]?.queryKey).toEqual({ strategy: "plain", value: "ope" });
  });

  test("none keeps overall use and never passes a key", async () => {
    const commits: FeedbackCommit[] = [];
    const store = new CommandStore({
      commands: commands(),
      ranking: recordingRanking(commits, 0),
    });
    store.setQuery("search");
    await store.run("beta");
    expect(commits[0]?.queryKey).toBeUndefined();
  });
});

describe("sections", () => {
  const sectioned = (): Command[] => [
    { id: "a1", title: "Git alpha", section: "A", run: () => undefined },
    { id: "b1", title: "Git beta", section: "B", run: () => undefined },
    { id: "a2", title: "Git gamma", section: "A", run: () => undefined },
    { id: "b2", title: "Git delta", section: "B", run: () => undefined },
  ];

  test("a section is never split, even when its items rank around another section's", () => {
    const store = new CommandStore({ commands: sectioned() });
    store.setQuery("git");
    const labels = store.sections().map((section) => section.label);
    expect([...labels].sort()).toEqual(["A", "B"]);
    expect(new Set(labels).size).toBe(labels.length);
  });

  test("a learned command lifts its whole section and leads it", async () => {
    const store = new CommandStore({ commands: sectioned() });
    store.setQuery("git");
    await store.run("b2");
    await sleep(5);

    store.setQuery("");
    store.setQuery("git");
    const sections = store.sections();
    expect(sections.map((section) => section.label)).toEqual(["B", "A"]);
    expect(sections[0]?.items[0]?.id).toBe("b2");
  });

  test("arrow order follows the order on screen", () => {
    const store = new CommandStore({ commands: sectioned() });
    store.setQuery("git");
    const onScreen = store.sections().flatMap((section) => section.items.map((item) => item.id));
    expect(store.list().map((item) => item.id)).toEqual(onScreen);
  });
});

describe("palette support", () => {
  test("mainActiveId keeps naming the command while the actions panel is open", () => {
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
    store.openActions();
    expect(store.activeId()).toBe("archive");
    expect(store.mainActiveId()).toBe("inbox");
  });

  test("pushing a list page activates its first row", () => {
    const store = new CommandStore();
    store.open();
    store.push({
      id: "sub",
      kind: "list",
      title: "Sub",
      commands: [{ id: "one", title: "One", run: () => undefined }],
    });
    expect(store.activeId()).toBe("one");
  });

  test("a number field can be cleared and an empty required one is reported", async () => {
    const store = new CommandStore();
    store.open();
    store.push({
      id: "form",
      kind: "form",
      title: "Form",
      fields: [{ id: "n", label: "Amount", type: "number", required: true, defaultValue: 3 }],
      submit: { type: "run", id: "go", title: "Go", run: () => undefined },
    });
    store.setField("n", "");
    const report = await store.submit();
    expect(report.status).toBe("error");
    expect(store.draft().errors.n).toBe("Amount is required");
    store.setField("n", 7);
    expect((await store.submit()).status).toBe("success");
  });
});
