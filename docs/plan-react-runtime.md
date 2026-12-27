# CmdKey plan

The next implementation is the runtime. The UI package is specified here and waits until the store is real.

Nothing in this document is a compatibility layer. `createCmdKey`, `Command.*`, `@cmdkey/dom`, and `@cmdkey/solid` go away when the demo runs on the new store. The packages in the repo today are the previous implementation.

## Runtime

`CommandStore` is the object an app holds. It owns registration, the session, sources, execution, and learned ranking. It renders nothing and sets no roles.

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
commands.list();
commands.move("next");
await commands.run();
```

React subscribes. It does not own the session.

```tsx
import { useCommandSelector, useCommandStore } from "@cmdkey/react";

const store = useCommandStore(commands);
const items = useCommandSelector(store, (state) => state.list());
const query = useCommandSelector(store, (state) => state.query());
const activeId = useCommandSelector(store, (state) => state.activeId());
```

`handleKey` maps arrows, Enter, Escape, Backspace on an empty query, and command shortcuts onto store methods. It returns whether the store handled the event. The app decides where focus sits.

### Packages for this phase

```text
@cmdkey/core            CommandStore. No React, no DOM.
@cmdkey/core/persist    IndexedDBRankingStore
@cmdkey/react           useCommandStore, useCommandSelector
@cmdkey/react/store     re-exports the store, so a React app installs one package
@cmdkey/react/persist   re-exports the IndexedDB store
```

`@cmdkey/react`'s main entry is the hooks. The store entry stays free of React so it can be constructed outside a component.

### Files

```text
packages/core/src/store.ts       public class, transaction, subscribe, destroy
packages/core/src/registry.ts    commands and sources by id
packages/core/src/session.ts     open, query, active id, main stack, action stack, form draft
packages/core/src/sources.ts     search attempts
packages/core/src/ranker.ts      match, order, cached list
packages/core/src/runner.ts      invoke, pending guard, confirmation, outcomes
packages/core/src/ranking.ts     frecency math and MemoryRankingStore
packages/core/src/persist.ts     IndexedDBRankingStore, separate entry
packages/core/src/types.ts       public types
packages/react/src/              the two hooks
```

Eight classes. A command is a plain object in a map. Pure match and decay functions stay functions. A class that would only wrap one function stays a function.

### Store methods

Constructor options are the initial value. Later changes to those objects do nothing. The app calls methods.

| Method                                                  | Behavior                                                                             |
| ------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| `register(command)`                                     | Add or replace by id. Returns `dispose`.                                             |
| `registerAll(commands)`                                 | One transaction, one notification.                                                   |
| `registerSource(source)`                                | Register an async source.                                                            |
| `open()` / `close()` / `setOpen(open)`                  | Opening shows the root page.                                                         |
| `setQuery(query)`                                       | Active page query. Starts source work.                                               |
| `query()` / `activeId()` / `openState()`                | Scalars. Same return when unchanged.                                                 |
| `list()`                                                | Ranked items for the active page. Same array until membership or order changes.      |
| `page()`                                                | Kind, title, query, and whether Back applies.                                        |
| `sections()`                                            | `list()` already grouped.                                                            |
| `listState()`                                           | `ready`, `loading`, `empty`, or `error`. Loading keeps the previous items on screen. |
| `move(direction)`                                       | `next`, `previous`, `first`, `last`. Changes `activeId` only.                        |
| `setActive(id)`                                         | Pointer and keyboard share this.                                                     |
| `run(id?)`                                              | Runs the active item, or `id`.                                                       |
| `openActions()` / `closeActions()` / `actions()`        | Second stack. Does not replace `list()`.                                             |
| `footer()`                                              | Primary action, shortcut actions, form submit, and whether more actions exist.       |
| `push(view)` / `pop()` / `reset()`                      | Main stack.                                                                          |
| `handleKey(event)`                                      | Session keys. Returns `true` when handled.                                           |
| `setField` / `submit` / `draft()`                       | Form values. The app renders the inputs.                                             |
| `confirmation()` / `confirm()` / `cancelConfirmation()` | Pending confirm. The app renders it.                                                 |
| `notice()`                                              | Latest execution error, or nothing.                                                  |
| `loadMore()`                                            | Next page from the active source.                                                    |
| `batch(fn)`                                             | Runs `fn`, notifies once.                                                            |
| `subscribe(listener)`                                   | Returns `unsubscribe`. Fires at the end of the outermost transaction.                |
| `destroy()`                                             | Aborts sources, drops listeners, releases ranking.                                   |

A list item is `{ id, title, subtitle, section, disabled, shortcut }`. It does not carry `active`. Arrow keys do not rebuild the array.

Public item ids are the command id for registered commands, and `${sourceId}/${id}` for source results, so two sources can both emit `"1"`. Frame ids and source generations stay inside the store.

### Session

This stays, as methods on the store.

A command has `run` and optional `actions`. An action is `run`, `submenu`, or `view`. A run returns `stay`, `close`, `pop`, `push`, or `replace`. A page is `list`, `detail`, `form`, or `custom`. `main` and `actions` are separate stacks. Popping restores that stack's query and active id.

`search({ query, signal, cursor })` returns a batch or an async iterable of batches. A batch is `replace` or `patch`, plus `done`. A newer query aborts the previous attempt. A late completion is a no-op. `debounceMs`, `minQueryLength`, and `limit` stay on the source.

Extensions are not a type. A group of commands uses `registerAll`.

### Ranking

`MemoryRankingStore` is the default. `IndexedDBRankingStore` remains optional, with fingerprinted query keys, retention, and cross-tab invalidation. The frecency numbers move as they are. A ranking load that finishes while the user is moving through a result set does not reorder that set. The next query change applies the new order.

```ts
interface RankingStore {
  load(scope: RankingScope): Promise<RankingProfile>;
  commit(commit: FeedbackCommit): Promise<void>;
  reset(selector: RankingResetSelector): Promise<void>;
  subscribe?(listener: (revision: number) => void): () => void;
}
```

`explainRanking` stays on `Ranker` for tests. Version constants and query-key constructors stay unexported.

### Performance

- A query change recomputes the cached list for the active page. It does not clone the registry.
- Arrow keys write `activeId` and notify. `list()` returns the cached array.
- `registerAll` ranks once and notifies once.
- A source patch replaces that source's items only.
- The cache key is the page id, the normalized query, the registry revision, and the ranking revision.
- Listeners run synchronously when the transaction ends.
- The library does not virtualize. `list()` is the full ranked page.

### Hooks

`useCommandStore(store)` returns that store and destroys nothing it does not own.

`useCommandStore(options)` constructs `new CommandStore(options)` once. Cleanup waits one tick so React Strict Mode keeps the instance.

`useCommandSelector(store, select, isEqual?)` uses `useSyncExternalStore`. An equal value keeps the previous reference. There is no provider.

### Tests

Bun tests against the store, with no DOM.

- `register` and `registerAll` notify once per transaction, replace by id, and dispose.
- Match order: exact alias, then title, then keywords.
- Arrow movement changes `activeId` and keeps the same `list()` reference.
- A late source generation does not replace a newer query.
- `run` applies `stay`, `close`, `pop`, `push`, and `replace`. A second `run` while one is pending does not start another.
- The action stack restores the main list's query and active id.
- A ranking commit does not reorder the current result set. The next query change does.
- Decay and successful-use math match the current fixed-point functions.
- `useCommandSelector` returns the previous reference when the selection is unchanged.

IndexedDB uses `fake-indexeddb`.

### Runtime order

All six steps are done: the store, ranker, sources and outcomes, the hooks with the demo on the
store, `@cmdkey/core/persist`, and the removal of `packages/dom`, `packages/solid`, the old runtime
and the React primitive kit. `bun packages/core/benchmarks/navigation.ts` measures `move()` and
query cost; at 10,000 commands a query takes about 15ms and an arrow key about 0.06ms.

## Code rules

Taken from `FileModel`, `LineMap`, `DiffModel`, and `RowSource` in Pierre's diffs package. The renderer, the editor, and the worker pool are not patterns for this library.

- A class owns one lifetime. `LineMap` maps lines to ids. `FileModel` owns the lines and, while editing, one `LineMap`. `CommandStore` owns its collaborators the same way. It does not become a closure full of `let`.
- Private fields use `#`. The constructor of a class with more than one way to be built is private. Callers use the public constructor of `CommandStore` only. Collaborators are constructed by the store.
- A command, a list item, and a ranking record are plain objects. `RowSource` stores rows in maps. It does not make a class per row.
- A method that changes state returns the small result of that change, the way `FileModel.applyChange` returns the changed lines and the removed ids. `run()` returns the execution result. It does not return a copy of the store.
- A cache lives on the class and is dropped only when that input changes. `LineMap` rebuilds `lineOf` after an insert or delete, and keeps it when every line stays. `list()` does the same for the ranked array. `RowSource` returns the same row object for an unchanged line. Unchanged items keep their object identity.
- Reads are methods. `lineText`, `lineId`, and `list()` answer from current fields. There is no frozen snapshot of the whole store on each keystroke.
- Validate at the boundary. A bad line index in `LineMap.idAt` throws `LineMap.idAt: line N is out of range`. A bad command throws from `register`, with the class and method in the message. Later methods trust the maps.
- Comments say why a field or a branch exists. `LineMap`'s comment says ids are what rows are keyed by. Skip comments that restate the next line.
- React does not reach into `#` fields. Hooks call public methods. Diffs' React layer holds the `File` instance and lets the class own the document.

## UI, after the runtime

`@cmdkey/ui` is an unstyled shell. It is not part of the first implementation.

```text
@cmdkey/ui    peers: react, @base-ui/react, @cmdkey/core
```

Base UI owns the chrome the store should not reimplement: Dialog, Alert Dialog, and form fields. The store owns the list. The shell does not use Base UI Combobox or Autocomplete, because those keep their own query and highlighted row.

| Piece                                                                        | Owner                                                |
| ---------------------------------------------------------------------------- | ---------------------------------------------------- |
| Modal, focus trap, scroll lock, outside press                                | Base UI Dialog                                       |
| Confirmation                                                                 | Base UI Alert Dialog                                 |
| Text, checkbox, select on a form page                                        | Base UI Field                                        |
| Search, sections, empty, loading, error, load-more, active row, action stack | Store, rendered by the shell                         |
| Escape while a page can pop, a query can clear, or a confirmation is open    | Shell cancels the dialog dismiss and calls the store |
| Outside press and the close button                                           | Dialog closes the store                              |

The shell includes every mode. The app styles with `classNames` and replaces markup only through a slot.

```tsx
import { CommandPalette } from "@cmdkey/ui";

<CommandPalette
  store={commands}
  renderItem={(item) => (
    <CommandPalette.Item
      item={item}
      className="flex min-h-10 items-center gap-2.5 rounded-md px-2.5 data-active:bg-input/70 data-disabled:opacity-50"
    >
      <span className="truncate">{item.title}</span>
    </CommandPalette.Item>
  )}
  classNames={{
    popup: "max-w-170 overflow-hidden rounded-xl border bg-canvas",
    search: "w-full bg-transparent px-4 pt-4 pb-3 text-sm outline-none",
    list: "max-h-[min(45dvh,24rem)] overflow-y-auto",
    empty: "px-5 py-10 text-center text-sm",
    footer: "flex justify-end gap-1 border-t px-2 py-2",
  }}
/>;
```

`renderItem` is the row. `classNames` covers the other regions. `renderPage` and `renderFooter` are optional. `footer.actions` is already the primary action, the shortcuts, and the form submit. Active, disabled, and page kind are data attributes. The package ships no Tailwind and no colors.

Someone who needs a different layout copies the shell and keeps calling the store.

The UI work starts after runtime step 6. It replaces the temporary wiring in `apps/web` and leaves the GitHub example on `CommandPalette`.

## Out of scope

- A styled theme.
- Solid, Vue, or a vanilla DOM adapter.
- Virtualization, roving tabindex, and screen-reader live regions inside the store.
- A compatibility re-export of `Command.Root`.
- Changing the frecency formula.
