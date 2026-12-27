import { assertCommand } from "./copy.js";
import { Ranker } from "./ranker.js";
import { createMemoryRankingStore, matchItem } from "./ranking.js";
import type { RankingQueryPolicy, RankingScope, RankingStore } from "./ranking-types.js";
import { Registry } from "./registry.js";
import { Runner } from "./runner.js";
import { type PageSpec, preparePage, Session } from "./session.js";
import { Sources } from "./sources.js";
import type {
  Command,
  CommandAction,
  CommandItem,
  CommandKey,
  CommandPage,
  CommandSection,
  CommandSource,
  CommandStoreOptions,
  Confirmation,
  Dispose,
  FieldValue,
  Footer,
  FooterAction,
  FormDraft,
  ListState,
  MoveDirection,
  Notice,
  OpenState,
  Outcome,
  PageInput,
  RunReport,
} from "./types.js";

interface ListCache {
  /** Ranker output. A new order replaces this cache; active-id moves do not. */
  readonly ordered: readonly Command[];
  readonly items: readonly CommandItem[];
}

interface ActionCache {
  readonly matched: readonly Command[];
  readonly items: readonly CommandItem[];
}

interface MergeCache {
  readonly commands: readonly Command[];
  readonly sources: readonly Command[];
  readonly merged: readonly Command[];
}

interface ActionOrder {
  readonly commands: readonly Command[];
  readonly query: string;
  readonly matched: readonly Command[];
}

interface PageCache {
  readonly id: string;
  readonly kind: CommandPage["kind"];
  readonly title: string;
  readonly description?: string;
  readonly renderKey?: string;
  readonly query: string;
  readonly canGoBack: boolean;
  readonly page: CommandPage;
}

const STAY: Outcome = { type: "stay" };
const EMPTY_ITEMS: readonly CommandItem[] = Object.freeze([]);

/**
 * Registration, the session, sources, execution, and learned ranking.
 *
 * `list()` is the main page. The action stack is `actions()` and keeps its own
 * query and active id, so closing it shows the main list where it was. A
 * ranking load waits for the next normalized main-list query before it
 * reorders that list. Arrow keys only change the active id.
 */
export class CommandStore {
  readonly #registry = new Registry();
  readonly #session: Session;
  readonly #sources: Sources;
  readonly #runner = new Runner();
  readonly #ranker: Ranker;
  readonly #listeners = new Set<() => void>();
  readonly #items = new Map<string, CommandItem>();
  readonly #actionItems = new Map<string, CommandItem>();
  #depth = 0;
  #dirty = false;
  #destroyed = false;
  #list: ListCache | null = null;
  #actionList: ActionCache | null = null;
  #sections: {
    readonly items: readonly CommandItem[];
    readonly sections: readonly CommandSection[];
  } | null = null;
  #page: PageCache | null = null;
  #mainPage: PageCache | null = null;
  #footer: Footer | null = null;
  #confirmation: Confirmation | null = null;
  #merged: MergeCache | null = null;
  #actionOrder: ActionOrder | null = null;

  constructor(options: CommandStoreOptions = {}) {
    if (options.id != null && (typeof options.id !== "string" || options.id.trim().length === 0)) {
      throw new TypeError("CommandStore.constructor: id must be a non-empty string");
    }
    if (options.now != null && typeof options.now !== "function") {
      throw new TypeError("CommandStore.constructor: now must be a function");
    }
    const commands = options.commands;
    if (commands != null) {
      for (const command of commands) assertCommand(command, "constructor");
    }
    const now = options.now ?? Date.now;
    this.#session = new Session(options.title ?? "Commands");
    this.#sources = new Sources(() => this.#onSources());
    const ranking = options.ranking ?? createMemoryRankingStore({ now, allowPlainQueryKeys: true });
    this.#ranker = new Ranker({
      ranking,
      scope: { subjectKey: "anonymous", surfaceId: options.id ?? "commands" },
      now,
      queryPolicy: options.queryPolicy ?? defaultQueryPolicy(options.ranking, ranking),
      onChange: () => this.#touch(),
    });
    if (commands == null || commands.length === 0) return;
    for (const command of commands) this.#registry.register(command);
    this.#syncFocus();
  }

  register(command: Command): Dispose {
    this.#assertLive("register");
    assertCommand(command, "register");
    const remove = this.#registry.register(command);
    this.#syncFocus();
    this.#touch();
    return () => {
      this.#assertLive("register");
      if (!remove()) return;
      this.#syncFocus();
      this.#touch();
    };
  }

  registerAll(commands: readonly Command[]): void {
    this.#assertLive("registerAll");
    for (const command of commands) assertCommand(command, "registerAll");
    this.batch(() => {
      if (commands.length === 0) return;
      for (const command of commands) this.#registry.register(command);
      this.#syncFocus();
      this.#touch();
    });
  }

  registerSource(source: CommandSource): Dispose {
    this.#assertLive("registerSource");
    assertSource(source);
    const remove = this.#sources.add(source);
    const refresh = () => {
      this.#sources.restart(this.#session.mainQuery(), this.#session.mainSpec().sourceIds);
      this.#syncMainActive();
      this.#touch();
    };
    this.batch(refresh);
    return () => {
      this.#assertLive("registerSource");
      if (!remove()) return;
      this.batch(refresh);
    };
  }

  /** Opening from closed returns to a fresh root page. */
  open(): void {
    this.#assertLive("open");
    if (this.#session.open) return;
    this.batch(() => {
      this.#runner.cancel();
      this.#runner.clearNotice();
      this.#session.reset();
      this.#session.setOpen(true);
      this.#sources.restart(this.#session.mainQuery(), this.#session.mainSpec().sourceIds);
      this.#syncFocus();
      this.#touch();
    });
  }

  close(): void {
    this.#setOpen(false, "close");
  }

  setOpen(open: boolean): void {
    if (open) this.open();
    else this.close();
  }

  openState(): OpenState {
    this.#assertLive("openState");
    return this.#session.open ? "open" : "closed";
  }

  setQuery(query: string): void {
    this.#assertLive("setQuery");
    if (typeof query !== "string") {
      throw new TypeError("CommandStore.setQuery: query must be a string");
    }
    if (!this.#session.setQuery(query)) return;
    this.batch(() => {
      if (!this.#session.actionsOpen) {
        this.#sources.restart(this.#session.mainQuery(), this.#session.mainSpec().sourceIds);
      }
      this.#runner.clearNotice();
      this.#syncFocus();
      this.#touch();
    });
  }

  query(): string {
    this.#assertLive("query");
    return this.#session.query;
  }

  activeId(): string | null {
    this.#assertLive("activeId");
    return this.#session.activeId;
  }

  list(): readonly CommandItem[] {
    this.#assertLive("list");
    const ordered = this.#rankedMain();
    const cached = this.#list;
    if (cached != null && cached.ordered === ordered) return cached.items;
    const items = project(ordered, this.#items);
    this.#list = { ordered, items };
    return items;
  }

  actions(): readonly CommandItem[] {
    this.#assertLive("actions");
    if (!this.#session.actionsOpen) return EMPTY_ITEMS;
    const matched = this.#matchedActions();
    const cached = this.#actionList;
    if (cached != null && cached.matched === matched) return cached.items;
    const items = project(matched, this.#actionItems);
    this.#actionList = { matched, items };
    return items;
  }

  page(): CommandPage {
    this.#assertLive("page");
    const next = readPage(
      this.#page,
      this.#session.focusSpec(),
      this.#session.query,
      this.#session.canGoBack(),
    );
    this.#page = next;
    return next.page;
  }

  /**
   * The main stack's page. `page()` follows whichever stack is focused, so an
   * open action list would otherwise hide the page still on screen underneath.
   */
  mainPage(): CommandPage {
    this.#assertLive("mainPage");
    const next = readPage(
      this.#mainPage,
      this.#session.mainSpec(),
      this.#session.mainQuery(),
      this.#session.mainCanGoBack(),
    );
    this.#mainPage = next;
    return next.page;
  }

  actionsOpen(): boolean {
    this.#assertLive("actionsOpen");
    return this.#session.actionsOpen;
  }

  sections(): readonly CommandSection[] {
    const items = this.list();
    const cached = this.#sections;
    if (cached != null && cached.items === items) return cached.sections;
    const sections: CommandSection[] = [];
    let current: { label: string; items: CommandItem[] } | undefined;
    for (const item of items) {
      const label = item.section ?? "";
      if (current != null && current.label === label) {
        current.items.push(item);
        continue;
      }
      current = { label, items: [item] };
      sections.push(current);
    }
    this.#sections = { items, sections };
    return sections;
  }

  listState(): ListState {
    this.#assertLive("listState");
    const summary = this.#sources.summary(this.#session.mainSpec().sourceIds);
    if (summary === "loading") return "loading";
    if (summary === "error") return "error";
    return this.list().length === 0 ? "empty" : "ready";
  }

  footer(): Footer {
    this.#assertLive("footer");
    const spec = this.#session.focusSpec();
    if (spec.kind === "form" && spec.submit != null) {
      return this.#cacheFooter({
        actions: [footerAction(spec.submit.id, spec.submit.title, spec.submit.shortcut, "submit")],
        more: false,
      });
    }
    const visible = this.#focusCommands();
    const active = visible.find((command) => command.id === this.#session.activeId);
    const actions: FooterAction[] = [];
    if (active != null && active.disabled !== true) {
      actions.push(footerAction(active.id, active.title, active.shortcut, "primary"));
    }
    for (const command of visible) {
      if (command.id === active?.id || command.disabled === true || command.shortcut == null)
        continue;
      actions.push(footerAction(command.id, command.title, command.shortcut, "shortcut"));
    }
    return this.#cacheFooter({ actions, more: (active?.actions?.length ?? 0) > 0 });
  }

  /** Every read must return the same reference until its content changes, or React loops. */
  #cacheFooter(footer: Footer): Footer {
    const cached = this.#footer;
    if (cached != null && sameFooter(cached, footer)) return cached;
    this.#footer = footer;
    return footer;
  }

  move(direction: MoveDirection): void {
    this.#assertLive("move");
    const next = nextActive(this.#focusCommands(), this.#session.activeId, direction);
    if (next === undefined) return;
    if (this.#session.setActive(next)) this.#touch();
  }

  setActive(id: string): void {
    this.#assertLive("setActive");
    if (!this.#focusCommands().some((command) => command.id === id)) {
      throw new Error(`CommandStore.setActive: unknown item "${id}"`);
    }
    if (this.#session.setActive(id)) this.#touch();
  }

  async run(id?: string): Promise<RunReport> {
    this.#assertLive("run");
    if (id == null && this.#session.activeId == null) return { status: "disabled", outcome: STAY };
    const command = this.#focusCommands().find(
      (entry) => entry.id === (id ?? this.#session.activeId),
    );
    if (command == null) {
      throw new Error(`CommandStore.run: unknown item "${id ?? ""}"`);
    }
    const learned = this.#session.originId() ?? command.id;
    // Read before the outcome applies: a push or pop replaces the query being learned.
    const learnedQuery = this.#session.mainQuery();
    const personalize = this.#mainCommands().find((entry) => entry.id === learned)?.personalize;
    const report = await this.#runner.invoke(command.run, {
      title: command.title,
      destructive: command.destructive,
      disabled: command.disabled,
    });
    if (report.status === "pending" || report.status === "disabled") return report;
    if (report.status !== "success") {
      this.#touch();
      return report;
    }
    this.batch(() => {
      this.#apply(report.outcome);
      if (personalize !== false) this.#ranker.record(learned, learnedQuery);
      this.#syncFocus();
      this.#touch();
    });
    return report;
  }

  openActions(): void {
    this.#assertLive("openActions");
    const current = this.#mainCommands().find(
      (command) => command.id === this.#session.mainActiveId(),
    );
    const actions = current?.actions ?? this.#session.mainSpec().actions;
    if (actions.length === 0) return;
    const spec = preparePage(
      {
        id: `${current?.id ?? this.#session.mainSpec().id}:actions`,
        kind: "list",
        title: current?.title ?? "Actions",
        commands: actions.map(commandFromAction),
      },
      "openActions",
    );
    this.batch(() => {
      this.#session.pushActions(spec, current?.id ?? null);
      this.#syncFocus();
      this.#touch();
    });
  }

  closeActions(): void {
    this.#assertLive("closeActions");
    if (!this.#session.actionsOpen) return;
    this.batch(() => {
      this.#session.closeActions();
      this.#syncFocus();
      this.#touch();
    });
  }

  push(page: PageInput): void {
    this.#assertLive("push");
    this.batch(() => {
      this.#push(page, "main");
      this.#touch();
    });
  }

  pop(): void {
    this.#assertLive("pop");
    if (!this.#session.canGoBack()) return;
    if (this.#session.popDiscardsDraft()) {
      if (this.#runner.requestDiscard(() => this.#commitNavigation(() => this.#pop())))
        this.#touch();
      return;
    }
    this.#commitNavigation(() => this.#pop());
  }

  reset(): void {
    this.#assertLive("reset");
    if (this.#session.resetDiscardsDraft()) {
      if (this.#runner.requestDiscard(() => this.#commitNavigation(() => this.#reset())))
        this.#touch();
      return;
    }
    this.#commitNavigation(() => this.#reset());
  }

  handleKey(event: CommandKey): boolean {
    this.#assertLive("handleKey");
    if (event.key === "ArrowDown") {
      this.move("next");
      return true;
    }
    if (event.key === "ArrowUp") {
      this.move("previous");
      return true;
    }
    if (event.key === "Enter") {
      if (this.#runner.confirmation() != null) void this.confirm();
      else if (this.#session.isForm()) void this.submit();
      else void this.run();
      return true;
    }
    if (event.key === "Escape") {
      if (this.#runner.confirmation() != null) {
        this.cancelConfirmation();
        return true;
      }
      if (this.#session.actionsOpen) {
        this.closeActions();
        return true;
      }
      if (this.#session.canGoBack()) {
        this.pop();
        return true;
      }
      if (this.query().length > 0) {
        this.setQuery("");
        return true;
      }
      return false;
    }
    if (event.key === "Backspace" && this.query().length === 0 && this.#session.canGoBack()) {
      this.pop();
      return true;
    }
    const shortcut = this.#focusCommands().find(
      (command) =>
        command.shortcut != null &&
        command.disabled !== true &&
        matchShortcut(command.shortcut, event),
    );
    if (shortcut == null) return false;
    void this.run(shortcut.id);
    return true;
  }

  setField(id: string, value: FieldValue): void {
    this.#assertLive("setField");
    const result = this.#session.setField(id, value);
    if (result === "missing") throw new Error(`CommandStore.setField: unknown field "${id}"`);
    if (result === "type")
      throw new TypeError(`CommandStore.setField: value does not match "${id}"`);
    this.#touch();
  }

  async submit(): Promise<RunReport> {
    this.#assertLive("submit");
    const submit = this.#session.submitAction();
    if (!this.#session.isForm() || submit == null) {
      throw new Error("CommandStore.submit: the current page is not a form");
    }
    if (this.#runner.busy) return { status: "pending", outcome: STAY };
    const version = this.#session.formVersion();
    this.#session.setSubmitting(true);
    this.#touch();
    const errors = await validateForm(this.#session.draft());
    if (this.#destroyed || this.#session.formVersion() !== version) {
      if (!this.#destroyed) {
        this.#session.setSubmitting(false);
        this.#touch();
      }
      return { status: "error", outcome: STAY };
    }
    if (Object.keys(errors).length > 0) {
      this.#session.setErrors(errors);
      this.#touch();
      return { status: "error", outcome: STAY };
    }
    // `invoke` calls the body with no arguments. Close over the draft captured
    // after validation so the submit action sees these values.
    const values = this.#session.values();
    const report = await this.#runner.invoke(() => submit.run(values), {
      title: submit.title,
      destructive: submit.destructive,
      confirmed: true,
    });
    if (this.#destroyed) return report;
    this.#session.setSubmitting(false);
    if (report.status === "success") this.#session.markClean();
    if (report.status === "pending" || report.status === "disabled") return report;
    this.batch(() => {
      if (report.status === "success") this.#apply(report.outcome);
      this.#syncFocus();
      this.#touch();
    });
    return report;
  }

  draft(): FormDraft {
    this.#assertLive("draft");
    return this.#session.draft();
  }

  confirmation(): Confirmation | null {
    this.#assertLive("confirmation");
    const next = this.#runner.confirmation();
    if (next == null) return null;
    const cached = this.#confirmation;
    if (cached != null && cached.title === next.title && cached.kind === next.kind) return cached;
    const value: Confirmation = { title: next.title, kind: next.kind };
    this.#confirmation = value;
    return value;
  }

  async confirm(): Promise<RunReport | null> {
    this.#assertLive("confirm");
    const kind = this.#runner.confirmation()?.kind;
    const report = await this.#runner.confirm();
    if (report == null || kind === "discard" || this.#destroyed) return report;
    this.batch(() => {
      if (report.status === "success") this.#apply(report.outcome);
      this.#syncFocus();
      this.#touch();
    });
    return report;
  }

  cancelConfirmation(): void {
    this.#assertLive("cancelConfirmation");
    if (this.#runner.cancel()) this.#touch();
  }

  notice(): Notice | null {
    this.#assertLive("notice");
    return this.#runner.notice();
  }

  /** Whether `loadMore()` would request another page for the main list. */
  hasMore(): boolean {
    this.#assertLive("hasMore");
    return this.#sources.hasMore(this.#session.mainSpec().sourceIds);
  }

  loadMore(): void {
    this.#assertLive("loadMore");
    if (this.#session.actionsOpen) return;
    // A synchronous page can apply inside `loadMore` and notify again. One batch
    // keeps that to a single listener call.
    this.batch(() => {
      this.#sources.loadMore(this.#session.mainQuery(), this.#session.mainSpec().sourceIds);
    });
  }

  /**
   * Runs `fn` and notifies listeners once, after the outermost batch returns.
   * A thrown `fn` still notifies, then the error propagates, so listeners see
   * the edits that already landed.
   */
  batch(fn: () => void): void {
    this.#assertLive("batch");
    this.#depth += 1;
    try {
      fn();
    } finally {
      this.#depth -= 1;
      this.#flush();
    }
  }

  subscribe(listener: () => void): Dispose {
    this.#assertLive("subscribe");
    this.#listeners.add(listener);
    return () => {
      this.#listeners.delete(listener);
    };
  }

  destroy(): void {
    if (this.#destroyed) return;
    this.#destroyed = true;
    this.#listeners.clear();
    this.#sources.destroy();
    this.#runner.destroy();
    this.#ranker.destroy();
    this.#items.clear();
    this.#actionItems.clear();
    this.#list = null;
    this.#actionList = null;
    this.#sections = null;
    this.#page = null;
    this.#mainPage = null;
    this.#footer = null;
    this.#confirmation = null;
    this.#merged = null;
    this.#actionOrder = null;
  }

  #setOpen(open: boolean, method: string): void {
    this.#assertLive(method);
    if (this.#session.setOpen(open)) this.#touch();
  }

  #commitNavigation(change: () => void): void {
    this.batch(() => {
      change();
      this.#syncFocus();
      this.#touch();
    });
  }

  #push(page: PageInput, target: "main" | "actions"): void {
    const spec = preparePage(page, "push");
    const toMain = target === "main" || !this.#session.actionsOpen;
    if (toMain) this.#session.pushMain(spec);
    else this.#session.pushActions(spec, this.#session.originId());
    if (!this.#session.actionsOpen) {
      this.#sources.restart(this.#session.mainQuery(), this.#session.mainSpec().sourceIds);
    }
  }

  #pop(): void {
    if (!this.#session.pop()) return;
    if (!this.#session.actionsOpen) {
      this.#sources.restart(this.#session.mainQuery(), this.#session.mainSpec().sourceIds);
    }
  }

  #reset(): void {
    this.#runner.cancel();
    this.#runner.clearNotice();
    this.#session.reset();
    this.#sources.restart(this.#session.mainQuery(), this.#session.mainSpec().sourceIds);
  }

  #apply(outcome: Outcome): void {
    if (outcome.type === "stay") return;
    if (outcome.type === "close") {
      this.#session.setOpen(false);
      return;
    }
    if (outcome.type === "pop") {
      this.#pop();
      return;
    }
    if (outcome.type === "push") {
      this.#push(outcome.page, outcome.target ?? (this.#session.actionsOpen ? "actions" : "main"));
      return;
    }
    const spec = preparePage(outcome.page, "replace");
    this.#session.replaceFocus(spec);
    if (!this.#session.actionsOpen) {
      this.#sources.restart(this.#session.mainQuery(), this.#session.mainSpec().sourceIds);
    }
  }

  #mainCommands(): readonly Command[] {
    const commands = this.#session.mainSpec().commands ?? this.#registry.commands();
    const sources = this.#sources.commands(this.#session.mainSpec().sourceIds);
    if (sources.length === 0) return commands;
    if (commands.length === 0) return sources;
    const cached = this.#merged;
    if (cached != null && cached.commands === commands && cached.sources === sources)
      return cached.merged;
    const merged = [...commands, ...sources];
    this.#merged = { commands, sources, merged };
    return merged;
  }

  #rankedMain(): readonly Command[] {
    return this.#ranker.order(this.#mainCommands(), this.#session.mainQuery());
  }

  #matchedActions(): readonly Command[] {
    const commands = this.#session.focusCommands() ?? [];
    const query = this.#session.query;
    const cached = this.#actionOrder;
    if (cached != null && cached.commands === commands && cached.query === query)
      return cached.matched;
    const matched =
      query.length === 0
        ? commands
        : commands.filter((command) => matchItem(query, command) != null);
    this.#actionOrder = { commands, query, matched };
    return matched;
  }

  #focusCommands(): readonly Command[] {
    return this.#session.actionsOpen ? this.#matchedActions() : this.#rankedMain();
  }

  #syncFocus(): void {
    const visible = this.#focusCommands();
    const active = this.#session.activeId;
    if (active != null && visible.some((command) => command.id === active)) return;
    this.#session.setActive(
      visible.find((command) => command.disabled !== true)?.id ?? visible[0]?.id ?? null,
    );
  }

  #syncMainActive(): void {
    const visible = this.#rankedMain();
    const active = this.#session.mainActiveId();
    if (active != null && visible.some((command) => command.id === active)) return;
    this.#session.setMainActive(
      visible.find((command) => command.disabled !== true)?.id ?? visible[0]?.id ?? null,
    );
  }

  #onSources(): void {
    this.#syncMainActive();
    this.#touch();
  }

  #touch(): void {
    this.#dirty = true;
    this.#flush();
  }

  #flush(): void {
    if (this.#depth !== 0 || !this.#dirty) return;
    this.#dirty = false;
    const listeners = [...this.#listeners];
    let error: unknown;
    for (const listener of listeners) {
      try {
        listener();
      } catch (caught) {
        error ??= caught;
      }
    }
    if (error != null) throw error;
  }

  #assertLive(method: string): void {
    if (this.#destroyed) throw new Error(`CommandStore.${method}: the store has been destroyed`);
  }
}

function readPage(
  cache: PageCache | null,
  spec: PageSpec,
  query: string,
  canGoBack: boolean,
): PageCache {
  if (
    cache != null &&
    cache.id === spec.id &&
    cache.kind === spec.kind &&
    cache.title === spec.title &&
    cache.description === spec.description &&
    cache.renderKey === spec.renderKey &&
    cache.query === query &&
    cache.canGoBack === canGoBack
  ) {
    return cache;
  }
  const page: CommandPage = {
    kind: spec.kind,
    title: spec.title,
    query,
    canGoBack,
    ...(spec.description != null ? { description: spec.description } : {}),
    ...(spec.renderKey != null ? { renderKey: spec.renderKey } : {}),
  };
  return {
    id: spec.id,
    kind: spec.kind,
    title: spec.title,
    description: spec.description,
    renderKey: spec.renderKey,
    query,
    canGoBack,
    page,
  };
}

function sameFooter(left: Footer, right: Footer): boolean {
  if (left.more !== right.more || left.actions.length !== right.actions.length) return false;
  for (let index = 0; index < left.actions.length; index += 1) {
    const current = left.actions[index];
    const next = right.actions[index];
    if (current == null || next == null) return false;
    if (
      current.id !== next.id ||
      current.title !== next.title ||
      current.shortcut !== next.shortcut ||
      current.role !== next.role
    ) {
      return false;
    }
  }
  return true;
}

function project(
  commands: readonly Command[],
  cache: Map<string, CommandItem>,
): readonly CommandItem[] {
  const items: CommandItem[] = [];
  const seen = new Set<string>();
  for (const command of commands) {
    seen.add(command.id);
    const current = cache.get(command.id);
    const item = current != null && sameItem(current, command) ? current : toItem(command);
    cache.set(command.id, item);
    items.push(item);
  }
  for (const id of cache.keys()) {
    if (!seen.has(id)) cache.delete(id);
  }
  return items;
}

function toItem(command: Command): CommandItem {
  return {
    id: command.id,
    title: command.title,
    subtitle: command.subtitle,
    section: command.section,
    shortcut: command.shortcut,
    disabled: command.disabled === true,
  };
}

function sameItem(item: CommandItem, command: Command): boolean {
  return (
    item.title === command.title &&
    item.subtitle === command.subtitle &&
    item.section === command.section &&
    item.shortcut === command.shortcut &&
    item.disabled === (command.disabled === true)
  );
}

function nextActive(
  visible: readonly Command[],
  activeId: string | null,
  direction: MoveDirection,
): string | null | undefined {
  const enabled = visible.filter((command) => command.disabled !== true);
  if (enabled.length === 0) return undefined;
  if (direction === "first") return enabled[0]?.id ?? null;
  if (direction === "last") return enabled.at(-1)?.id ?? null;
  const delta = direction === "next" ? 1 : -1;
  const start = visible.findIndex((command) => command.id === activeId);
  if (start === -1) return (delta === 1 ? enabled[0] : enabled.at(-1))?.id ?? null;
  for (let step = 1; step <= visible.length; step += 1) {
    const command = visible[(start + delta * step + visible.length) % visible.length];
    if (command != null && command.disabled !== true) return command.id;
  }
  return undefined;
}

function commandFromAction(action: CommandAction): Command {
  if (action.type === "submenu") {
    const children = action.actions.map(commandFromAction);
    return {
      id: action.id,
      title: action.title,
      shortcut: action.shortcut,
      disabled: action.disabled === true,
      run: () => ({
        type: "push",
        target: "actions",
        page: { id: action.id, kind: "list", title: action.title, commands: children },
      }),
    };
  }
  if (action.type === "view") {
    return {
      id: action.id,
      title: action.title,
      shortcut: action.shortcut,
      disabled: action.disabled === true,
      run: () => ({ type: "push", target: "main", page: action.page }),
    };
  }
  return {
    id: action.id,
    title: action.title,
    shortcut: action.shortcut,
    destructive: action.destructive,
    disabled: action.disabled === true,
    run: action.run,
  };
}

function footerAction(
  id: string,
  title: string,
  shortcut: string | undefined,
  role: FooterAction["role"],
): FooterAction {
  return shortcut == null ? { id, title, role } : { id, title, shortcut, role };
}

function assertSource(source: CommandSource): void {
  if (source == null || typeof source !== "object") {
    throw new TypeError("CommandStore.registerSource: source must be an object");
  }
  if (typeof source.id !== "string" || source.id.trim().length === 0) {
    throw new TypeError("CommandStore.registerSource: id must be a non-empty string");
  }
  if (typeof source.search !== "function") {
    throw new TypeError("CommandStore.registerSource: search must be a function");
  }
  if (source.limit != null && (!Number.isSafeInteger(source.limit) || source.limit < 0)) {
    throw new TypeError("CommandStore.registerSource: limit must be a non-negative integer");
  }
  if (
    source.minQueryLength != null &&
    (!Number.isSafeInteger(source.minQueryLength) || source.minQueryLength < 0)
  ) {
    throw new TypeError(
      "CommandStore.registerSource: minQueryLength must be a non-negative integer",
    );
  }
}

function matchShortcut(shortcut: string, event: CommandKey): boolean {
  const parts = shortcut
    .toLowerCase()
    .split("+")
    .filter((part) => part.length > 0);
  const key = parts.at(-1);
  if (key == null) return false;
  let mod = false;
  let alt = false;
  let shift = false;
  for (const part of parts.slice(0, -1)) {
    if (part === "mod" || part === "meta" || part === "ctrl") mod = true;
    else if (part === "alt" || part === "opt") alt = true;
    else if (part === "shift") shift = true;
    else return false;
  }
  if (event.key.toLowerCase() !== key) return false;
  if (mod !== (event.metaKey === true || event.ctrlKey === true)) return false;
  if (alt !== (event.altKey === true)) return false;
  if (shift !== (event.shiftKey === true)) return false;
  return true;
}

async function validateForm(draft: FormDraft): Promise<Record<string, string>> {
  const errors: Record<string, string> = {};
  for (const field of draft.fields) {
    const value = draft.values[field.id];
    if (field.required === true && isEmpty(field.type, value)) {
      errors[field.id] = `${field.label} is required`;
      continue;
    }
    if (field.validate == null || value === undefined) continue;
    const message = await field.validate(value);
    if (message != null && message.length > 0) errors[field.id] = message;
  }
  return errors;
}

function isEmpty(
  type: FormDraft["fields"][number]["type"],
  value: FieldValue | undefined,
): boolean {
  if (value == null) return true;
  if (type === "checkbox") return value === false;
  if (type === "multi-select") return Array.isArray(value) && value.length === 0;
  if (type === "number") return false;
  return value === "";
}

/** A store that knows its own policy wins. The built-in memory store keys plainly. */
function defaultQueryPolicy(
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
