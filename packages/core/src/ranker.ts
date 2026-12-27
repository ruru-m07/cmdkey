import { deriveRankingQueryKey, normalizeQueryV1, rankItems } from "./ranking.js";
import type {
  RankExplanation,
  RankingProfile,
  RankingQueryKey,
  RankingQueryPolicy,
  RankingScope,
  RankingStore,
} from "./ranking-types.js";
import type { Command, CommandStoreOptions } from "./types.js";

interface OrderCache {
  readonly commands: readonly Command[];
  readonly query: string;
  readonly queryKey: RankingQueryKey | undefined;
  readonly profile: RankingProfile | undefined;
  readonly ordered: readonly Command[];
  readonly explanations: readonly RankExplanation[];
}

export interface RankerOptions {
  readonly ranking: RankingStore;
  readonly scope: RankingScope;
  readonly now: () => number;
  /** Tells the ranker how queries are keyed. `none` learns overall use only. */
  readonly queryPolicy?:
    | RankingQueryPolicy
    | ((scope: RankingScope) => Promise<RankingQueryPolicy>);
  /** Called when a late query key changes the order of the query on screen. */
  readonly onChange?: () => void;
}

const KEY_CACHE_LIMIT = 32;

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
  readonly #configured: NonNullable<RankerOptions["queryPolicy"]>;
  readonly #onChange: () => void;
  #policy: Promise<RankingQueryPolicy> | undefined;
  /** Normalized query to its key. `undefined` means the policy keeps no key for it. */
  readonly #keys = new Map<string, RankingQueryKey | undefined>();
  readonly #pendingKeys = new Set<string>();

  constructor(options: RankerOptions) {
    this.#ranking = options.ranking;
    this.#scope = options.scope;
    this.#now = options.now;
    this.#configured = options.queryPolicy ?? { strategy: "none" };
    this.#onChange = options.onChange ?? (() => undefined);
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
  record(candidateId: string, query: string): void {
    if (this.#destroyed || candidateId.length === 0) return;
    this.#uses += 1;
    const operationId = `${this.#scope.surfaceId}:${this.#session}:${this.#uses}`;
    const occurredAt = this.#now();
    const commit = (queryKey: RankingQueryKey | undefined) =>
      this.#ranking.commit({
        operationId,
        candidateId,
        scope: this.#scope,
        ...(queryKey != null ? { queryKey } : {}),
        occurredAt,
      });
    const normalized = normalizeQueryV1(query);
    // A plain or absent key is known now, so the commit starts in this turn.
    const known = this.#syncKey(normalized);
    void (
      known.sync
        ? commit(known.key)
        : this.#keyFor(normalized)
            .catch(() => undefined)
            .then(commit)
    ).then(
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
    const queryKey = this.#resolveKey(normalized);
    const cache = this.#cache;
    if (
      cache != null &&
      cache.commands === commands &&
      cache.query === normalized &&
      cache.queryKey === queryKey &&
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
      { query, scope: this.#scope, profile, queryKey, now: this.#now() },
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
      queryKey,
      profile,
      ordered: groupBySection(ordered),
      explanations: ranked.explanations,
    };
    this.#cache = next;
    return next;
  }

  #policyOnce(): Promise<RankingQueryPolicy> {
    const configured = this.#configured;
    this.#policy ??=
      typeof configured === "function" ? configured(this.#scope) : Promise.resolve(configured);
    return this.#policy;
  }

  #syncKey(
    normalized: string,
  ): { readonly sync: true; readonly key: RankingQueryKey | undefined } | { readonly sync: false } {
    const configured = this.#configured;
    if (typeof configured === "function" || configured.strategy === "fingerprint") {
      return { sync: false };
    }
    const key: RankingQueryKey | undefined =
      configured.strategy === "plain" && normalized.length > 0
        ? { strategy: "plain", value: normalized }
        : undefined;
    return { sync: true, key };
  }

  #keyFor(query: string): Promise<RankingQueryKey | undefined> {
    return this.#policyOnce().then((policy) => deriveRankingQueryKey(query, this.#scope, policy));
  }

  /**
   * The key for a normalized query, or `undefined` while it is still being
   * derived. A plain policy is known at once. A fingerprint arrives later and
   * then re-ranks the query that is on screen, once.
   */
  #resolveKey(normalized: string): RankingQueryKey | undefined {
    if (normalized.length === 0) return undefined;
    if (this.#keys.has(normalized)) return this.#keys.get(normalized);
    const known = this.#syncKey(normalized);
    if (known.sync) {
      this.#remember(normalized, known.key);
      return known.key;
    }
    if (this.#pendingKeys.has(normalized)) return undefined;
    this.#pendingKeys.add(normalized);
    void this.#keyFor(normalized).then(
      (key) => this.#arrived(normalized, key),
      () => this.#arrived(normalized, undefined),
    );
    return undefined;
  }

  #arrived(normalized: string, key: RankingQueryKey | undefined): void {
    this.#pendingKeys.delete(normalized);
    if (this.#destroyed) return;
    this.#remember(normalized, key);
    if (key != null && this.#appliedQuery === normalized) this.#onChange();
  }

  #remember(normalized: string, key: RankingQueryKey | undefined): void {
    if (this.#keys.size >= KEY_CACHE_LIMIT) {
      const oldest = this.#keys.keys().next().value;
      if (oldest !== undefined) this.#keys.delete(oldest);
    }
    this.#keys.set(normalized, key);
  }

  #assertLive(method: string): void {
    if (this.#destroyed) throw new Error(`Ranker.${method}: the ranker has been destroyed`);
  }
}

/**
 * Keeps each section together. Sections appear in the order of their best-ranked
 * item and items keep their rank inside a section. Without this a section whose
 * items are split by another section's would render twice, and arrow keys would
 * not follow the order the screen shows.
 */
function groupBySection(ordered: readonly Command[]): readonly Command[] {
  const groups = new Map<string, Command[]>();
  for (const command of ordered) {
    const key = command.section ?? "";
    const group = groups.get(key);
    if (group == null) groups.set(key, [command]);
    else group.push(command);
  }
  if (groups.size <= 1) return ordered;
  return [...groups.values()].flat();
}

function newSessionId(): string {
  return typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}${Math.random().toString(36).slice(2)}`;
}

/** A store that knows its own policy wins. The built-in memory store keys plainly. */
export function defaultQueryPolicy(
  supplied: RankingStore | undefined,
  ranking: RankingStore,
): NonNullable<CommandStoreOptions["queryPolicy"]> {
  if (supplied == null) return { strategy: "plain" };
  const withPolicy = ranking as RankingStore & {
    getQueryPolicy?: (scope: RankingScope) => Promise<RankingQueryPolicy>;
  };
  if (typeof withPolicy.getQueryPolicy === "function") {
    return (scope) => withPolicy.getQueryPolicy?.(scope) ?? Promise.resolve({ strategy: "none" });
  }
  return { strategy: "none" };
}
