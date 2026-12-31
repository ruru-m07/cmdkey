# @cmdkey/react

React bindings for the CmdKey store. There is no provider and no markup.

```sh
bun add @cmdkey/react
```

```tsx
import { useCommandSelector, useCommandStore } from "@cmdkey/react";
import { CommandStore } from "@cmdkey/react/store";

const commands = new CommandStore();

function Palette() {
  const store = useCommandStore(commands);
  const items = useCommandSelector(store, (state) => state.list());
  const activeId = useCommandSelector(store, (state) => state.activeId());
  // render items, call store.setQuery, store.run, store.handleKey
}
```

- `useCommandStore(store)` returns the store it was given and destroys nothing.
- `useCommandStore(options)` constructs one store and destroys it on unmount. Strict Mode safe.
- `useCommandSelector(store, select, isEqual?)` uses `useSyncExternalStore` and keeps the previous
  reference when the selection is equal.

`@cmdkey/react/store` re-exports the store so a React app installs one package.
`@cmdkey/react/persist` re-exports the IndexedDB ranking store and is safe to import during SSR.

## Palette hooks

For a palette with your own markup. Each hook subscribes to what its region shows and returns prop
getters: the combobox and listbox wiring, ids, key handling and data attributes. You bring the
elements, the strings and the look. Nothing here depends on a component library.

```tsx
import { useCommandKeys, useCommandList, useCommandSearch } from "@cmdkey/react";

function Palette({ store }) {
  const search = useCommandSearch(store);
  const list = useCommandList(store);
  const keys = useCommandKeys(store);
  return (
    <div onKeyDown={(event) => keys.handleKeyDown(event)}>
      <input aria-label="Search" placeholder="Search…" {...search.getInputProps()} />
      <ul {...list.getListProps()}>
        {list.sections.flatMap((section) =>
          section.items.map((item) => (
            <li key={item.id} {...list.getItemProps(item)}>
              {item.title}
            </li>
          )),
        )}
      </ul>
    </div>
  );
}
```

| Hook                                      | Returns                                                                                                                                                   |
| ----------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `useCommandSearch(store)`                 | `getInputProps()`, `page`, `query`, `activeId`, `mainActiveId`, `count`                                                                                   |
| `useCommandList(store, { scrollRef })`    | `sections`, `count`, `state`, `activeId`, `mainActiveId`, `activeIndex`, `hasMore`, `loadMore()`, `getListProps()`, `getItemProps(item)`                  |
| `useCommandItem(store, item)`             | `active`, `getItemProps()`. Re-renders only when this row gains or loses the active state                                                                 |
| `useCommandActions(store, { scrollRef })` | `open`, `items`, `query`, `getSearchProps()`, `getListProps()`, `getItemProps(item)`, `close()`                                                           |
| `useCommandFooter(store)`                 | `actions`, `more`, `submitting`, `hidden`, `getActionProps(action)`, `getMoreProps()`                                                                     |
| `useCommandForm(store)`                   | `page`, `draft`, `setField()`, `submit()`, `getFormProps()`. Focuses the first control, and the first invalid one after a failed submit                   |
| `useCommandKeys(store, { hotkey })`       | `handleKeyDown(event)`. Arrows, Enter, Escape layering, Backspace, shortcuts, and typing anywhere to focus search. Also binds the window hotkey (`mod+k`) |
| `useRevealActive(ref, activeId)`          | Keeps the active row visible in a scroll container. `useCommandList` calls it when given `scrollRef`                                                      |

Also exported: `commandIds(store, id?)` (the DOM ids the hooks emit), `formatShortcut`,
`matchesHotkey` and `revealItem`.

Things to know:

- **Strings are yours.** Add `aria-label` and `placeholder` to the search field yourself.
- **Options never take focus.** `getItemProps` stops `mousedown`, so the search field keeps focus
  after a click and the arrow keys keep working.
- **2D layouts.** `store.move` is linear. For a grid, compute the neighbor and call
  `store.setActive(id)`, then let `handleKeyDown` handle everything else.
- **While the actions panel is open**, `activeId` is the panel's row. `mainActiveId` is still the
  command the panel belongs to, which is what a preview pane wants.
- **Server rendering.** Pass `{ id: useId() }` to the hooks. Without an `id` each store gets a
  counter-based prefix that differs between server and client.
- **Virtualizing.** Skip `scrollRef`, render only the window, and call your virtualizer with
  `list.activeIndex`.

## Windowing

`useVirtualWindow({ scrollRef, listRef, layout })` is the headless half of `Palette.VirtualItems`.
`createRowLayout(count, heightAt)` builds row offsets, `computeWindow(layout, scrollTop, viewport)`
is a pure function, and the hook returns the rows to mount, the window's `offsetTop` and `height`,
the sticky `inset` for both edges, and `scrollToIndex`. Render `layout.total` px of height, a spacer
of `offsetTop`, then a `position: sticky` element with `top` and `bottom` set to `inset`.
