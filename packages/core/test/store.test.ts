import { describe, expect, test } from "bun:test";

import { createMemoryRankingStore } from "../src/ranking.js";
import { CommandStore } from "../src/store.js";
import type { Command } from "../src/types.js";

const settings = { id: "settings.open", title: "Open settings", keywords: ["preferences"] };
const inbox = { id: "inbox.open", title: "Open inbox", section: "Mail" };
const archive = { id: "inbox.archive", title: "Archive inbox", section: "Mail", disabled: true };

function listen(store: CommandStore): { count: number } {
  const seen = { count: 0 };
  store.subscribe(() => {
    seen.count += 1;
  });
  return seen;
}

describe("register", () => {
  test("notifies once and lists the command", () => {
    const store = new CommandStore();
    const seen = listen(store);

    store.register(settings);

    expect(seen.count).toBe(1);
    expect(store.list().map((item) => item.id)).toEqual(["settings.open"]);
    expect(store.activeId()).toBe("settings.open");
    expect(store.listState()).toBe("ready");
  });

  test("registerAll notifies once", () => {
    const store = new CommandStore();
    const seen = listen(store);

    store.registerAll([inbox, settings]);

    expect(seen.count).toBe(1);
    expect(store.list().map((item) => item.id)).toEqual(["inbox.open", "settings.open"]);
  });

  test("an empty registerAll does not notify", () => {
    const store = new CommandStore();
    const seen = listen(store);

    store.registerAll([]);

    expect(seen.count).toBe(0);
    expect(store.listState()).toBe("empty");
  });

  test("replaces by id and keeps position", () => {
    const store = new CommandStore();
    store.registerAll([inbox, settings]);
    const seen = listen(store);

    store.register({ ...settings, title: "Settings" });

    expect(seen.count).toBe(1);
    expect(store.list().map((item) => item.title)).toEqual(["Open inbox", "Settings"]);
  });

  test("registerAll lets the last duplicate win in one notification", () => {
    const store = new CommandStore();
    const seen = listen(store);

    store.registerAll([
      { id: "settings.open", title: "One" },
      { id: "settings.open", title: "Two" },
    ]);

    expect(seen.count).toBe(1);
    expect(store.list().map((item) => item.title)).toEqual(["Two"]);
  });

  test("dispose removes the command, and a second dispose is quiet", () => {
    const store = new CommandStore();
    const remove = store.register(settings);
    const seen = listen(store);

    remove();
    remove();

    expect(seen.count).toBe(1);
    expect(store.list()).toEqual([]);
    expect(store.activeId()).toBeNull();
  });

  test("dispose after replace does not remove the new command", () => {
    const store = new CommandStore();
    const remove = store.register(settings);
    store.register({ ...settings, title: "Settings" });
    const seen = listen(store);

    remove();

    expect(seen.count).toBe(0);
    expect(store.list()[0]?.title).toBe("Settings");
  });

  test("a failed registerAll leaves the store unchanged", () => {
    const store = new CommandStore();
    store.register(inbox);

    expect(() =>
      store.registerAll([settings, { id: " ", title: "Blank" } satisfies Command]),
    ).toThrow("CommandStore.registerAll: id must be a non-empty string");

    expect(store.list().map((item) => item.id)).toEqual(["inbox.open"]);
  });

  test("rejects an empty title", () => {
    const store = new CommandStore();
    expect(() => store.register({ id: "settings.open", title: " " })).toThrow(
      "CommandStore.register: title must be a non-empty string",
    );
  });

  test("copies keywords so a later push is not observed", () => {
    const store = new CommandStore();
    const keywords = ["preferences"];
    store.register({ ...settings, keywords });
    keywords.push("secret");

    store.setQuery("secret");

    expect(store.list()).toEqual([]);
  });

  test("constructor commands are listed without a listener", () => {
    let count = 0;
    const store = new CommandStore({ commands: [inbox, settings], title: "Palette" });
    store.subscribe(() => {
      count += 1;
    });

    expect(count).toBe(0);
    expect(store.list().map((item) => item.id)).toEqual(["inbox.open", "settings.open"]);
    expect(store.page()).toEqual({ kind: "list", title: "Palette", query: "", canGoBack: false });
  });
});

describe("query", () => {
  test("stores the raw query and filters with the v1 matcher", () => {
    const store = new CommandStore({ commands: [inbox, settings] });
    const seen = listen(store);

    store.setQuery("set");

    expect(seen.count).toBe(1);
    expect(store.query()).toBe("set");
    expect(store.list().map((item) => item.id)).toEqual(["settings.open"]);
    expect(store.activeId()).toBe("settings.open");
    expect(store.page().query).toBe("set");
  });

  test("matches keywords and drops everything else", () => {
    const store = new CommandStore({ commands: [inbox, settings] });

    store.setQuery("preferences");

    expect(store.list().map((item) => item.id)).toEqual(["settings.open"]);
  });

  test("setting the same query does not notify", () => {
    const store = new CommandStore({ commands: [settings] });
    store.setQuery("set");
    const seen = listen(store);

    store.setQuery("set");

    expect(seen.count).toBe(0);
  });

  test("reuses the item object when the command fields are unchanged", () => {
    const store = new CommandStore({ commands: [inbox, settings] });
    const settingsItem = store.list()[1];

    store.setQuery("set");

    expect(store.list()[0]).toBe(settingsItem);
  });

  test("clearing the query restores registration order and keeps a still-visible active id", () => {
    const store = new CommandStore({ commands: [inbox, settings] });
    store.setQuery("set");
    const seen = listen(store);

    store.setQuery("");

    expect(seen.count).toBe(1);
    expect(store.list().map((item) => item.id)).toEqual(["inbox.open", "settings.open"]);
    expect(store.activeId()).toBe("settings.open");
  });

  test("an empty match clears the active id", () => {
    const store = new CommandStore({ commands: [settings] });

    store.setQuery("zzzz");

    expect(store.list()).toEqual([]);
    expect(store.activeId()).toBeNull();
    expect(store.listState()).toBe("empty");
  });
});

describe("active id", () => {
  test("arrow movement keeps the same list array", () => {
    const store = new CommandStore({ commands: [inbox, settings] });
    const items = store.list();
    const seen = listen(store);

    store.move("next");

    expect(seen.count).toBe(1);
    expect(store.activeId()).toBe("settings.open");
    expect(store.list()).toBe(items);
  });

  test("wraps at both ends and skips disabled rows", () => {
    const store = new CommandStore({ commands: [inbox, archive, settings] });

    store.move("previous");
    expect(store.activeId()).toBe("settings.open");

    store.move("next");
    expect(store.activeId()).toBe("inbox.open");

    store.setActive("inbox.archive");
    expect(store.activeId()).toBe("inbox.archive");

    store.move("next");
    expect(store.activeId()).toBe("settings.open");
  });

  test("first and last land on enabled rows", () => {
    const store = new CommandStore({ commands: [archive, inbox, settings] });

    store.move("last");
    expect(store.activeId()).toBe("settings.open");
    store.move("first");
    expect(store.activeId()).toBe("inbox.open");
  });

  test("setActive rejects an id the query is hiding", () => {
    const store = new CommandStore({ commands: [inbox, settings] });
    store.setQuery("set");

    expect(() => store.setActive("inbox.open")).toThrow(
      'CommandStore.setActive: unknown item "inbox.open"',
    );
  });

  test("moving when nothing is enabled does not notify", () => {
    const store = new CommandStore({ commands: [archive] });
    const items = store.list();
    const seen = listen(store);

    store.move("next");

    expect(seen.count).toBe(0);
    expect(store.activeId()).toBe("inbox.archive");
    expect(store.list()).toBe(items);
  });

  test("list() and sections() keep their references while the inputs are unchanged", () => {
    const store = new CommandStore({ commands: [inbox, archive, settings] });
    const items = store.list();
    const sections = store.sections();
    const page = store.page();

    expect(store.list()).toBe(items);
    expect(store.sections()).toBe(sections);
    expect(store.page()).toBe(page);
    expect(
      sections.map((section) => [section.label, section.items.map((item) => item.id)]),
    ).toEqual([
      ["Mail", ["inbox.open", "inbox.archive"]],
      ["", ["settings.open"]],
    ]);
  });
});

describe("batch", () => {
  test("notifies once after several edits", () => {
    const store = new CommandStore();
    const seen = listen(store);
    const seenIds: string[][] = [];
    store.subscribe(() => {
      seenIds.push(store.list().map((item) => item.id));
    });

    store.batch(() => {
      store.register(inbox);
      store.register(settings);
      store.setQuery("set");
    });

    expect(seen.count).toBe(1);
    expect(seenIds).toEqual([["settings.open"]]);
    expect(store.query()).toBe("set");
  });

  test("a nested batch still notifies once", () => {
    const store = new CommandStore();
    const seen = listen(store);

    store.batch(() => {
      store.batch(() => {
        store.register(inbox);
      });
      store.register(settings);
    });

    expect(seen.count).toBe(1);
    expect(store.list()).toHaveLength(2);
  });

  test("a thrown batch notifies with the edits that landed", () => {
    const store = new CommandStore();
    const seen = listen(store);

    expect(() => {
      store.batch(() => {
        store.register(inbox);
        throw new Error("boom");
      });
    }).toThrow("boom");

    expect(seen.count).toBe(1);
    expect(store.list().map((item) => item.id)).toEqual(["inbox.open"]);
  });

  test("open and close notify only when the flag changes", () => {
    const store = new CommandStore();
    const seen = listen(store);

    store.open();
    store.open();
    store.close();

    expect(seen.count).toBe(2);
    expect(store.openState()).toBe("closed");
  });
});

describe("destroy", () => {
  test("drops listeners and rejects later use", () => {
    const store = new CommandStore({ commands: [settings] });
    const seen = listen(store);

    store.destroy();
    store.destroy();

    expect(seen.count).toBe(0);
    expect(() => store.register(inbox)).toThrow(
      "CommandStore.register: the store has been destroyed",
    );
    expect(() => store.list()).toThrow("CommandStore.list: the store has been destroyed");
  });
});

describe("ranking", () => {
  test("ranks an exact alias ahead of a title and a keyword", () => {
    const store = new CommandStore({
      commands: [
        { id: "keyword", title: "Search documents", keywords: ["palette"] },
        { id: "title", title: "Palette settings" },
        { id: "alias", title: "Commands", aliases: ["palette"] },
      ],
    });

    expect(store.list().map((item) => item.id)).toEqual(["keyword", "title", "alias"]);
    store.setQuery("palette");
    expect(store.list().map((item) => item.id)).toEqual(["alias", "title", "keyword"]);
  });

  test("a ranking commit waits for the next normalized query", async () => {
    const now = 1_700_000_000_000;
    const clock = () => now;
    const ranking = createMemoryRankingStore({ now: clock });
    const store = new CommandStore({
      commands: [inbox, settings, { id: "help.open", title: "Help" }],
      ranking,
      now: clock,
    });
    const items = store.list();
    const seen = listen(store);
    expect(items.map((item) => item.id)).toEqual(["inbox.open", "settings.open", "help.open"]);

    await ranking.commit({
      operationId: "1",
      candidateId: "settings.open",
      scope: { subjectKey: "anonymous", surfaceId: "commands" },
      occurredAt: now,
    });

    expect(seen.count).toBe(0);
    expect(store.list()).toBe(items);

    store.setQuery("   ");
    expect(store.list()).toBe(items);

    store.setQuery("zzzz");
    store.setQuery("");
    const ranked = store.list();
    // Settings and Help share the unnamed section, so Help stays with Settings.
    expect(ranked.map((item) => item.id)).toEqual(["settings.open", "help.open", "inbox.open"]);
    expect(store.activeId()).toBe("settings.open");

    store.move("next");
    expect(store.activeId()).toBe("help.open");
    expect(store.list()).toBe(ranked);
  });

  test("the store id is the ranking surface", async () => {
    const now = 1_700_000_000_000;
    const clock = () => now;
    const ranking = createMemoryRankingStore({ now: clock });
    const store = new CommandStore({
      id: "palette",
      commands: [inbox, settings],
      ranking,
      now: clock,
    });

    await ranking.commit({
      operationId: "1",
      candidateId: "settings.open",
      scope: { subjectKey: "anonymous", surfaceId: "palette" },
      occurredAt: now,
    });
    store.setQuery("z");
    store.setQuery("");

    expect(store.list().map((item) => item.id)).toEqual(["settings.open", "inbox.open"]);
  });

  test("rejects a blank store id", () => {
    expect(() => new CommandStore({ id: " " })).toThrow(
      "CommandStore.constructor: id must be a non-empty string",
    );
  });
});
