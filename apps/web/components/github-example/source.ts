import type { CommandSource, CommandStore, SourceBatch, SourceRequest } from "@cmdkey/react/store";
import { GitPullRequest } from "lucide-react";

import { registerCommandIcon } from "./icons";
import { createPullRequestDetailView } from "./views";

registerCommandIcon("pull-request", GitPullRequest);

const pullRequests = [
  "Preserve Search When Navigating Back",
  "Add Contextual Action Shortcuts",
  "Improve Input Composition Handling",
  "Keep Command Ranking Local",
  "Add a Solid Adapter",
  "Validate Pull Request Forms",
  "Restore Focus After Closing Actions",
  "Make Result Sources Cancellable",
  "Document the Headless API",
] as const;

function wait(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) {
      reject(signal.reason);
      return;
    }
    const abort = () => {
      clearTimeout(timer);
      reject(signal.reason);
    };
    const timer = setTimeout(() => {
      signal.removeEventListener("abort", abort);
      resolve();
    }, ms);
    signal.addEventListener("abort", abort, { once: true });
  });
}

/**
 * The root page selects every registered source. This demo only wants pull
 * requests on the pull-request page, so other pages get an empty batch.
 */
export function createPullRequestSource(store: CommandStore): CommandSource {
  return {
    id: "pull-requests",
    debounceMs: 120,
    search(request) {
      if (store.mainPage().renderKey !== "pull-requests") {
        return { operation: "replace", items: [], done: true };
      }
      return searchPullRequests(request);
    },
  };
}

async function searchPullRequests(request: SourceRequest): Promise<SourceBatch> {
  await wait(300, request.signal);
  const matches = pullRequests
    .map((title, index) => ({ title, number: 101 + index }))
    .filter(({ title }) => title.toLowerCase().includes(request.query.toLowerCase()));
  const start = Number(request.cursor ?? "0");
  return {
    operation: request.cursor ? "patch" : "replace",
    done: true,
    nextCursor: start + 3 < matches.length ? String(start + 3) : undefined,
    items: matches.slice(start, start + 3).map(({ title, number }) => ({
      id: String(number),
      title,
      subtitle: `cmdkey/cmdkey · #${number}`,
      section: "Pull Requests",
      run: () => ({
        type: "push",
        target: "main",
        page: createPullRequestDetailView(title, number),
      }),
    })),
  };
}
