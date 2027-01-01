## @cmdkey/react@0.2.0

### Rebuild CmdKey as a React command runtime

#### Rebuild CmdKey as a React command runtime

`CommandStore` now owns registration, the session, sources, execution, and learned ranking. React
subscribes with `useCommandStore` and `useCommandSelector`. The DOM and Solid packages, the
`Command.*` primitives, and `createCmdKey` are removed. `IndexedDBRankingStore` moves to
`@cmdkey/core/persist`. `@cmdkey/ui` adds an unstyled command palette on Base UI.

## @cmdkey/react@0.1.0

### Initial headless command-flow engine and adapters

Introduce a framework-independent command registry and state engine with nested views,
contextual action panels, guarded async sources, relevance-bounded learned ranking, and forms.

Add browser interaction bindings, optional scoped styles, fixed-height virtualization helpers,
and opt-in IndexedDB ranking persistence with fingerprinted query keys. React and Solid primitives
share the same engine and DOM controller.

This is a pre-1.0 API. Read the implementation guide for supported contracts and outstanding
browser, assistive-technology, and production-hardening gates before adoption.
