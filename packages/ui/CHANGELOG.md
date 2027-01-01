## @cmdkey/ui@0.2.0

### Rebuild CmdKey as a React command runtime

#### Rebuild CmdKey as a React command runtime

`CommandStore` now owns registration, the session, sources, execution, and learned ranking. React
subscribes with `useCommandStore` and `useCommandSelector`. The DOM and Solid packages, the
`Command.*` primitives, and `createCmdKey` are removed. `IndexedDBRankingStore` moves to
`@cmdkey/core/persist`. `@cmdkey/ui` adds an unstyled command palette on Base UI.
