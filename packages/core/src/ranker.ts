import { normalizeQueryV1, rankItems } from "./ranking.js";
import type {
  RankExplanation,
  RankingProfile,
  RankingScope,
  RankingStore,
} from "./ranking-types.js";
import type { Command } from "./types.js";

interface OrderCache {
  readonly commands: readonly Command[];
  readonly query: string;
  readonly profile: RankingProfile | undefined;
  readonly ordered: readonly Command[];
  readonly explanations: readonly RankExplanation[];
}

export interface RankerOptions {
  readonly ranking: RankingStore;
  readonly scope: RankingScope;
  readonly now: () => number;
}

/**
 * Orders one scope.
 *
 * `#latest` is the newest profile from the ranking store. `#applied` is the
 * profile the current normalized query was ordered with. A load that finishes
 * while that query is on screen updates `#latest` only. The next normalized
 * query is what adopts it, so arrow keys and a late commit leave the list put.
 */
export class Ranker {
  readonly #ranking: RankingStore;
  readonly #scope: RankingScope;
  readonly #now: () => number;
  #latest: RankingProfile | undefined;
  #applied: RankingProfile | undefined;
  /** Normalized query `#applied` belongs to. `null` until the first order. */
  #appliedQuery: string | null = null;
  #cache: OrderCache | null = null;
  #generation = 0;
  #uses = 0;
  /** Operation ids are unique per subject, so a counter alone would collide with an earlier page load. */
  readonly #session = newSessionId();
  #destroyed = false;
  #unsubscribe: (() => void) | undefined;

  constructor(options: RankerOptions) {
    this.#ranking = options.ranking;
    this.#scope = options.scope;
    this.#now = options.now;
    this.#unsubscribe = this.#ranking.subscribe?.((invalidation) => {
      if (invalidation.namespace !== this.#scope.subjectKey) return;
      this.#refresh();
    });
    this.#refresh();
  }

  order(commands: readonly Command[], query: string): readonly Command[] {
    return this.#rank("order", commands, query).ordered;
  }

  explainRanking(commands: readonly Command[], query: string): readonly RankExplanation[] {
    return this.#rank("explainRanking", commands, query).explanations;
  }

  /** Records a successful use. The current list keeps its order until the query changes. */
  record(candidateId: string): void {
    if (this.#destroyed || candidateId.length === 0) return;
    this.#uses += 1;
    void this.#ranking
      .commit({
        operationId: `${this.#scope.surfaceId}:${this.#session}:${this.#uses}`,
        candidateId,
        scope: this.#scope,
        occurredAt: this.#now(),
      })
      .then(
        () => undefined,
        (error: unknown) => console.error("CmdKey: ranking commit failed", error),
      );
  }

  /** Drops the store subscription. The ranking store itself stays open. */
  destroy(): void {
    if (this.#destroyed) return;
    this.#destroyed = true;
    this.#unsubscribe?.();
    this.#unsubscribe = undefined;
    this.#cache = null;
  }

  #refresh(): void {
    if (this.#destroyed) return;
    const generation = ++this.#generation;
    const now = this.#now();
    void this.#ranking.load({ scope: this.#scope, now }).then(
      (profile) => {
        if (this.#destroyed || generation !== this.#generation) return;
        this.#latest = profile;
      },
      () => {
        // Keep the last profile. A storage error must not reject the key path.
      },
    );
  }

  #rank(method: string, commands: readonly Command[], query: string): OrderCache {
    this.#assertLive(method);
    const normalized = normalizeQueryV1(query);
    if (this.#appliedQuery !== normalized) {
      this.#applied = this.#latest;
      this.#appliedQuery = normalized;
    }
    const profile = this.#applied;
    const cache = this.#cache;
    if (
      cache != null &&
      cache.commands === commands &&
      cache.query === normalized &&
      cache.profile === profile
    ) {
      return cache;
    }

    const ranked = rankItems(
      commands.map((command, index) => ({
        candidateId: command.id,
        title: command.title,
        subtitle: command.subtitle,
        keywords: command.keywords,
        aliases: command.aliases,
        stableOrder: index,
      })),
      { query, scope: this.#scope, profile, now: this.#now() },
    );
    const byId = new Map(commands.map((command) => [command.id, command]));
    const ordered: Command[] = [];
    for (const item of ranked.items) {
      const command = byId.get(item.candidateId);
      if (command == null) {
        throw new Error(`Ranker.${method}: missing command "${item.candidateId}"`);
      }
      ordered.push(command);
    }
    const next: OrderCache = {
      commands,
      query: normalized,
      profile,
      ordered,
      explanations: ranked.explanations,
    };
    this.#cache = next;
    return next;
  }

  #assertLive(method: string): void {
    if (this.#destroyed) throw new Error(`Ranker.${method}: the ranker has been destroyed`);
  }
}

function newSessionId(): string {
  return typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}${Math.random().toString(36).slice(2)}`;
}
