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
