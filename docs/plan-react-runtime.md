# React runtime plan

CmdKey is a library other React apps install. It owns command registration, session state, and learned ranking. The app owns the pixels: dialog, list markup, fields, focus, and ARIA. Base UI, UI SDK, and the app's own design system already do that work.

This replaces the current four-package design. v0.2 is not published, so the new API does not keep shims for `createCmdKey`, `Command.Root`, or `@cmdkey/dom`.

## What we are building

A consumer should be able to do this, and nothing else, to get a correct command session:

```ts
import { CommandStore } from "@cmdkey/react/store";

const commands = new CommandStore();

commands.register({
  id: "settings.open",
  title: "Open settings",
  keywords: ["preferences"],
  shortcut: "mod+,",
  run: () => {
    location.assign("/settings");
  },
});

commands.open();
commands.setQuery("set");

const items = commands.list();
commands.move("next");
await commands.run();
```

React is a subscriber around that same object:

```tsx
import { useCommandSelector, useCommandStore } from "@cmdkey/react";

function Palette({ commands }: { commands: CommandStore }) {
  const store = useCommandStore(commands);
  const items = useCommandSelector(store, (state) => state.list());
  const query = useCommandSelector(store, (state) => state.query());
  const activeId = useCommandSelector(store, (state) => state.activeId());

  return (
    <div>
      <input
        value={query}
        onChange={(event) => store.setQuery(event.target.value)}
        onKeyDown={(event) => store.handleKey(event)}
      />
      <ul>
        {items.map((item) => (
          <li key={item.id} data-active={item.id === activeId || undefined}>
            {item.title}
          </li>
        ))}
      </ul>
    </div>
  );
}
```

The app puts that inside its own dialog. The store does not render, does not set roles, and does not trap focus.

`handleKey` is session behavior, not an accessibility toolkit. It maps arrows, Enter, Escape, Backspace on an empty query, and command shortcuts onto store methods, and it returns whether it handled the event. The app decides where focus sits.

## What we stop building

These go away:

- `@cmdkey/dom`. Focus traps, `inert`, native dialog sync, ARIA prop bags, element registries, and the DOM effect queue are not the product.
- `@cmdkey/solid`, and any requirement that core stay renderable by a second framework.
- The headless `Command.*` kit: `Dialog`, `List`, `Item`, `Field`, `Confirmation`, `ActionPanel`, and the rest. They exist to forward those prop bags into React.
- `getSnapshot()` as the integration API. A full frozen snapshot on every keystroke forces every subscriber to diff the world.
- The deprecated alias for every public type.
- `defineCommand`, `defineView`, and the other factory wrappers. A plain object and `register` is the call site. Exported types cover inference.
- Controlled-mode flags on the store (`controlledOpen`, `controlledQuery`). The store owns its session. The app calls `setOpen` and `setQuery` when something outside changes.

`apps/web` keeps Base UI for the dialog, fields, and confirmation. `components/ui/command.tsx` stays a design-system shell. It stops being a second command engine. The GitHub example becomes the acceptance app: static commands, one async source, and IndexedDB ranking, rendered with the hooks above.

## What Pierre is actually doing

Read against `packages/trees`, `packages/path-store`, and the model half of `packages/diffs`. The useful pattern is small. The file-tree renderer, path-byte encoding, and the 8,000-line editor are not.

Stateful things with a lifetime are classes. Pure calculations stay functions. Records stored by the thousand stay plain objects.

| Pierre | What it does | What we copy |
| --- | --- | --- |
| `FileTree` | Public class. Apps construct it and call methods. | `CommandStore` is the only object an app holds. |
| `FileTreeController` | Private collaborator behind that class. | Registry, session, sources, ranker, and runner stay private fields. |
| `PathStore.#state` | One mutable state object: maps, sets, counters. Methods read and write it. | The store mutates. It does not deep-freeze a snapshot per edit. |
| `getVisibleSlice`, `getPathInfo` | Reads are methods over current state. | `list()`, `query()`, `activeId()`, `actions()` return the current slice. |
| Public path strings, private numeric node ids | Callers never see engine identity. | Command ids are the public key. Frame ids and source generations stay inside. |
| `prepareInput` / `preparedInput` | Bulk load validates once and notifies once. | `registerAll` applies a set of commands in one transaction. |
| `beginChildLoad` / `applyChildPatch` / `complete` / `fail` | An attempt object. A stale attempt cannot commit. | A source search is an attempt. A newer query aborts the previous one. |
| `transactionStack` | Several edits emit one event. | `batch()` and internal multi-step updates notify once. |
| `useFileTree` | `useState(() => new FileTree(options))`. Later option changes are ignored. Cleanup waits one tick so Strict Mode does not destroy the instance. | `useCommandStore` does the same when it is asked to create the store. |
| `useFileTreeSelector` | `useSyncExternalStore` plus a cache. An equal selected value keeps the previous reference. | `useCommandSelector` is the only React binding. |
| `#selectionVersion` separate from path revision | Selection changes do not look like a new tree. | Arrow movement changes `activeId()`. It does not rebuild the item array. |
| `PathStore` has no renderer and no runtime dependency | The engine package does not import UI. | `@cmdkey/core` imports neither React nor the DOM. |

A command is not a class. `PathStore` keeps nodes as records in tables. The class is the store. Thousands of command instances with methods would cost more and read worse.

Comments follow Pierre's rule: one short note above a function when the invariant is not obvious. No narration of what the next line does.

## Packages

Two public packages. The app installs one.

```text
@cmdkey/core          classes, no React, no DOM
@cmdkey/react         hooks only, depends on core, peer-depends on React
```

Entry points:

| Import | Exports |
| --- | --- |
| `@cmdkey/core` | `CommandStore`, command and source types, `MemoryRankingStore` |
| `@cmdkey/core/persist` | `IndexedDBRankingStore` |
| `@cmdkey/react` | `useCommandStore`, `useCommandSelector` |
| `@cmdkey/react/store` | re-exports `@cmdkey/core`, so a React app has one package to install |
| `@cmdkey/react/persist` | re-exports the IndexedDB store |

`@cmdkey/react` does not re-export the store from its main entry. The main entry is a client module because of the hooks. The store entry stays usable from a module that runs outside a component, including during SSR setup.

Delete `@cmdkey/dom` and `@cmdkey/solid` in the same change that deletes their call sites. Tegami's package list loses those two names.

Internal files, all under `packages/core/src`:

```text
store.ts        CommandStore. Public methods, transaction, subscribe, destroy.
registry.ts     Commands and sources by id.
session.ts      Open flag, query, active id, main stack, action stack, form draft.
sources.ts      Search attempts, abort, patch, load-more.
ranker.ts       Match, order, cache the current list.
runner.ts       Invoke, pending guard, confirmation, apply an outcome.
ranking.ts      Frecency math and MemoryRankingStore.
persist.ts      IndexedDBRankingStore. Separate entry. Not imported by store.ts.
types.ts        Public types only.
react/          packages/react/src. Two hooks and nothing else.
```

That is eight objects with a lifetime, plus pure functions for matching and decay. If a file starts owning a second job, split it. If a class would only hold one function, keep the function.

## CommandStore

Construct once. Mutate through methods. `subscribe` runs after the outermost transaction, not after every private field write.

```ts
const commands = new CommandStore({
  id: "app",
  commands: initialCommands,
  sources: initialSources,
  ranking: new IndexedDBRankingStore({
    databaseName: "app-commands",
    queryRetention: "fingerprint",
  }),
});

const unsubscribe = commands.subscribe(() => {});
commands.destroy();
unsubscribe();
```

Constructor options are the initial value. Changing them later does nothing. The app calls `register`, `reset`, `setQuery`.

Public methods:

| Method | Behavior |
| --- | --- |
| `register(command)` | Add or replace by `id`. Returns `dispose`. |
| `registerAll(commands)` | One transaction, one notification. |
| `registerSource(source)` | Same for an async source. |
| `open()` / `close()` / `setOpen(open)` | Session visibility. Opening focuses the root page. |
| `setQuery(query)` | Sets the active page's query and starts source work. |
| `query()` / `activeId()` / `openState()` | Current scalars. Stable return values when unchanged. |
| `list()` | Ranked items for the active page. Same array reference until membership or order changes. |
| `move(direction)` | `next`, `previous`, `first`, `last`. Changes `activeId` only. |
| `setActive(id)` | Pointer and keyboard hover share this. |
| `run(id?)` | Runs the active item, or `id`. Returns the execution result. |
| `openActions()` / `closeActions()` / `actions()` | Second stack. Does not replace `list()`. |
| `push(view)` / `pop()` / `reset()` | Main-stack pages. |
| `handleKey(event)` | Session keys. Returns `true` when the store handled the event. |
| `setField` / `submit` / `draft()` | Form page values. The app renders the inputs. |
| `confirmation()` / `confirm()` / `cancelConfirmation()` | Pending confirm data. The app renders the alert. |
| `loadMore()` | Asks the active source for the next page. |
| `batch(fn)` | Runs `fn` and notifies once. |
| `subscribe(listener)` | Returns `unsubscribe`. |
| `destroy()` | Aborts source work, drops listeners, releases the ranking store subscription. |

`list()` items are plain objects: `id`, `title`, `subtitle`, `section`, `disabled`, `shortcut`. They do not carry `active`. Rows that need the highlight read `activeId()`.

An item object is reused when its fields are unchanged, so a React row can bail out on `Object.is`.

## Session we keep

This is the part UI SDK Command does not have, and it stays. It lives on `Session`, not in components.

A command has a primary `run` and optional contextual `actions`. An action is still one of:

- `run`, which may return `stay`, `close`, `pop`, `push`, or `replace`
- `submenu`, which opens the action stack
- `view`, which pushes a page

A page is still `list`, `detail`, `form`, or `custom`.

- `list` shows registered commands, inline items, or source results.
- `detail` and `custom` carry the app's data. The app chooses the component from `page().kind`.
- `form` holds field values on the session. `setField` and `submit` are store methods. Validation errors come back on `draft()`. The app's Base UI fields render them.

`main` and `actions` stay independent stacks. Opening actions does not destroy the list under them. Popping restores that stack's query and active id.

Source search keeps the current contract, with less type surface: `search({ query, signal, cursor })` returns a batch or an async iterable of batches. Each batch is `replace` or `patch`, plus `done`. The sources object assigns a generation. Completing an old generation is a no-op. `debounceMs`, `minQueryLength`, and `limit` stay on the source because they are registration data, not UI.

Extensions disappear as a type. A caller that has a group of commands calls `registerAll`.

## Ranking

Ranking stays. It is product behavior, and the GitHub example depends on it. It becomes two classes behind one interface.

```ts
interface RankingStore {
  load(scope: RankingScope): Promise<RankingProfile>;
  commit(commit: FeedbackCommit): Promise<void>;
  reset(selector: RankingResetSelector): Promise<void>;
  subscribe?(listener: (revision: number) => void): () => void;
}
```

`MemoryRankingStore` is the default, constructed inside `CommandStore` when the caller passes nothing. `IndexedDBRankingStore` is the optional browser class. Fingerprinted query keys, retention, and cross-tab invalidation stay, because they are the reason the IndexedDB class is 700 lines. They are not part of the public command type.

`Ranker` calls the same scoring functions the current `ranking.ts` uses: NFKC query normalization, tiered match, frecency decay, `recordSuccessfulUse`. A successful `run` commits feedback. A ranking load that finishes while the user is moving through a result set does not reorder that set. The next query change applies the new order. That invariant already exists and it stays.

`explainRanking` is not public. It can remain a method on `Ranker` for tests.

What gets smaller is the public type surface around ranking: version constants, query-key constructors, and diagnostic string codes are internal.

## Performance

The cost that matters is a keystroke and a registration burst.

- A query change writes the string, bumps the query generation, and recomputes the cached list for the active page. It does not clone the registry.
- Arrow keys write `activeId` and notify. `list()` returns the cached array. A selector for items does not update. A selector for `activeId` does.
- `registerAll` of the initial command set builds the maps, ranks once, notifies once.
- Source patches touch that source's items only. Other commands keep their object identity.
- Matching runs over the current page's candidates, not over every page that has ever been opened.
- The ranked-list cache key is the page id, the normalized query, the registry revision, and the ranking revision.
- `subscribe` listeners run synchronously at the end of the transaction, matching `useSyncExternalStore`. No microtask hop on the keystroke path.
- `handleKey` does not allocate the list. It reads `activeId` and the cached list.
- Do not virtualize inside the library. `list()` is the full ranked page. A page that can grow past a few thousand rows gets `listSlice(start, end)` later, on the same cache. The app's virtualizer owns the window. We do not need path-store's byte tables for command-palette sizes.

The current `immutable()` walk and the 876-line closure in `create-runtime.ts` are the two things this design removes. Do not port either.

## React hooks

`useCommandStore(store)` returns that store and subscribes the component to its lifetime only so cleanup runs. It does not select state.

`useCommandStore(options)` constructs `new CommandStore(options)` once, the way `useFileTree` does, and destroys it after a one-tick delay on unmount so React Strict Mode keeps the instance.

`useCommandSelector(store, select, isEqual?)` is `useSyncExternalStore`. The cache returns the previous value when `Object.is` or `isEqual` says it is unchanged. Selectors close over nothing that changes every render. Callers who need a custom selector pass a stable function.

There is no context provider and no component tree. Two palettes that should share registration share one `CommandStore`. Two palettes that should not, construct two stores.

## Demo

`apps/web` is the proof, not a second library.

- The palette dialog, confirmation, and form fields stay on Base UI components that already live in `components/ui`.
- The palette reads `list()`, `query()`, `activeId()`, `page()`, `actions()`, and `confirmation()` through selectors.
- The input's `onKeyDown` calls `handleKey`.
- The GitHub flow constructs one `CommandStore` with `IndexedDBRankingStore`, the current commands, and `pullRequestSource`.
- Delete the adapter-level `Command` import from the demo once those selectors cover the screens.

## Tests

The library has no runtime tests today. The new classes do not land without them. Use the repo's existing runner (Bun) and test the store directly, with no DOM.

Required cases:

- `register` and `registerAll` notify once per transaction, replace by id, and dispose.
- Query matching order: exact alias, title, keywords. Empty query keeps registration order before ranking is warm, then learned order once a profile has loaded.
- Arrow movement changes `activeId` and keeps the same `list()` reference.
- A source generation that finishes late does not replace a newer query.
- `run` applies `stay`, `close`, `pop`, `push`, and `replace`. A second `run` while one is pending does not start another.
- Opening and closing the action stack restores the main list's query and active id.
- A ranking commit does not reorder the current result set. The following query change does.
- `MemoryRankingStore` decay and successful-use math match the current fixed-point functions. Port those assertions rather than rewriting the formula.
- `useCommandSelector` returns the previous reference when the selected value is unchanged. This one test uses React.

IndexedDB tests use `fake-indexeddb`, which is already a dev dependency.

## Order of work

Each step leaves the branch buildable. The demo may stay on the old import until step 4.

1. **Store skeleton.** Add `CommandStore`, `Registry`, and `Session` beside the old runtime. Cover register, query, active id, and `batch`. Do not export them from the package entry yet.
2. **Ranking.** Move the frecency functions and `MemoryRankingStore` behind the new interface. Wire `Ranker` to `list()`. Port the numeric tests.
3. **Sources and runner.** Attempts, abort, outcomes, confirmation, form draft. The GitHub source type should typecheck against `registerSource` without a wrapper layer.
4. **Hooks and demo.** Add `useCommandStore` and `useCommandSelector`. Point `apps/web` at the store. Keep Base UI as the view.
5. **Persistence.** Move `IndexedDBRankingStore` to `@cmdkey/core/persist` and re-export it from `@cmdkey/react/persist`. Keep fingerprint retention and cross-tab invalidation.
6. **Delete the old surface.** Remove `packages/dom`, `packages/solid`, the old runtime closure, the React primitives, and the docs that describe them (`architecture.md`, `api-v0.2.md`, `getting-started.md`, `concepts.md`, `styling.md`). Replace those docs with one getting-started page for the store and the hooks. Update Tegami.

Step 6 is the break. Do not do it before the demo runs on the new store.

## Out of scope

- A rendered command palette component. The app, or a later package, can build one on the store.
- Solid, Vue, vanilla DOM adapters, and a public DOM controller.
- Virtualization, focus traps, roving tabindex, popovers, and screen-reader live regions.
- Rebuilding path-store style indexes. Command sets are maps.
- A compatibility re-export of `Command.Root`.
- Changing the frecency formula. Move it, test it, leave the numbers alone.

## Done when

- A React app installs `@cmdkey/react` and never imports a dialog, a role, or a styling attribute from us.
- Registering a few thousand commands and typing a query does one list rebuild per query change, and arrow keys do not rebuild it.
- The GitHub example still searches, pages, ranks, and remembers that ranking across a reload.
- `packages/dom` and `packages/solid` are gone.
- The core public entry has no React import and no DOM import.
