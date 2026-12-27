import { describe, expect, test } from "bun:test";
import { IDBFactory } from "fake-indexeddb";

import { createIndexedDBRankingStore } from "../src/persist.js";
import type { FeedbackCommit, RankingScope } from "../src/ranking-types.js";

const scope: RankingScope = { subjectKey: "user", surfaceId: "palette" };
const now = 1_700_000_000_000;

function commit(operationId: string, candidateId = "a"): FeedbackCommit {
  return { operationId, candidateId, scope, occurredAt: now };
}

function open(
  indexedDB: IDBFactory,
  extra: Parameters<typeof createIndexedDBRankingStore>[0] = {},
) {
  return createIndexedDBRankingStore({
    indexedDB,
    databaseName: "test",
    now: () => now,
    createChannel: () => ({ postMessage: () => undefined, close: () => undefined }),
    ...extra,
  });
}

describe("IndexedDBRankingStore", () => {
  test("a commit survives a new store on the same database", async () => {
    const indexedDB = new IDBFactory();
    const first = open(indexedDB);
    await first.commit(commit("one"));
    first.destroy();

    const second = open(indexedDB);
    const profile = await second.load({ scope, now });
    expect(profile.records.map((record) => record.candidateId)).toContain("a");
    second.destroy();
  });

  test("the same operation id is applied once", async () => {
    const indexedDB = new IDBFactory();
    const store = open(indexedDB);
    await store.commit(commit("same"));
    await store.commit(commit("same"));
    const { records } = await store.load({ scope, now });
    const used = records.find((record) => record.candidateId === "a");
    expect(used?.value).toBe(1000);
    store.destroy();
  });

  test("distinct operation ids accumulate", async () => {
    const indexedDB = new IDBFactory();
    const store = open(indexedDB);
    await store.commit(commit("one"));
    await store.commit(commit("two"));
    const { records } = await store.load({ scope, now });
    expect(records.find((record) => record.candidateId === "a")?.value).toBeGreaterThan(1000);
    store.destroy();
  });

  test("reset clears the surface", async () => {
    const indexedDB = new IDBFactory();
    const store = open(indexedDB);
    await store.commit(commit("one"));
    await store.reset({ type: "surface", subjectKey: "user", surfaceId: "palette" });
    const { records } = await store.load({ scope, now });
    expect(records).toHaveLength(0);
    store.destroy();
  });

  test("another tab's write notifies subscribers", async () => {
    const indexedDB = new IDBFactory();
    let deliver: ((message: unknown) => void) | undefined;
    const store = open(indexedDB, {
      createChannel: (_name, receive) => {
        deliver = receive;
        return { postMessage: () => undefined, close: () => undefined };
      },
    });
    const revisions: number[] = [];
    store.subscribe?.((event) => revisions.push(event.revision));
    deliver?.({ namespace: "user", revision: 7 });
    expect(revisions).toEqual([7]);
    store.destroy();
  });

  test("without IndexedDB it falls back to memory", async () => {
    const store = createIndexedDBRankingStore({ indexedDB: null, now: () => now });
    await store.commit(commit("one"));
    const { records } = await store.load({ scope, now });
    expect(records.map((record) => record.candidateId)).toContain("a");
    store.destroy();
  });
});
