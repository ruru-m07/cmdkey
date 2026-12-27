"use client";

import { useCommandStore } from "@cmdkey/react";
import { createIndexedDBRankingStore } from "@cmdkey/react/persistence";
import { CommandStore } from "@cmdkey/react/store";
import { useEffect, useRef, useState } from "react";

import { githubCommands } from "./commands";
import { createPullRequestSource } from "./source";

interface GithubRuntime {
  readonly store: CommandStore;
  destroy(): void;
}

function createGithubRuntime(): GithubRuntime {
  const ranking = createIndexedDBRankingStore({
    databaseName: "cmdkey-github-example-v1",
    queryRetention: "fingerprint",
  });
  const store = new CommandStore({
    id: "github-example",
    title: "Commands",
    commands: githubCommands,
    ranking,
  });
  store.registerSource(createPullRequestSource(store));

  return {
    store,
    destroy() {
      store.destroy();
      ranking.destroy();
    },
  };
}

export function useGithubStore(): CommandStore {
  const [runtime] = useState(createGithubRuntime);
  const store = useCommandStore(runtime.store);
  const leases = useRef(0);

  useEffect(() => {
    leases.current += 1;
    return () => {
      leases.current -= 1;
      queueMicrotask(() => {
        if (leases.current === 0) runtime.destroy();
      });
    };
  }, [runtime]);

  return store;
}
