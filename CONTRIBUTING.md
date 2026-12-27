# Contributing to CmdKey

CmdKey is a Bun workspace. The published direction is the store described in
[docs/plan-react-runtime.md](docs/plan-react-runtime.md). The packages still in the tree are the
previous implementation and go away as that plan lands.

Until then, the dependency direction of the code in the tree is:

```text
@cmdkey/core  <-  @cmdkey/dom  <-  @cmdkey/react
                              \-  @cmdkey/solid
```

## Local development

Install dependencies from the repository root:

```sh
bun install
```

Start the website from the repository root. Turborepo builds its package dependencies first, so a
fresh clone does not require a separate bootstrap command:

```sh
bun run dev
```

[Biome](https://biomejs.dev/) owns formatting, linting, and import organization from the root
configuration. Shared TypeScript defaults live in the root `tsconfig.json`; do not create a
configuration package.

## Source rules

- Public entrypoints export deliberate consumer contracts, not implementation barrels.
- Internal modules import their concrete dependencies rather than package entrypoints.
- Definitions are validated where they enter the store.
- Each class owns one lifetime. The store coordinates. It does not reimplement a collaborator.
- Keep command-palette keyboard interactions immediate. Do not animate opening or navigation.

[docs/plan-react-runtime.md](docs/plan-react-runtime.md) is the contract. Update it before adding a
public concept it does not name.

## Changelogs and releases

[Tegami](https://tegami.fuma-nama.dev/) coordinates package versions, changelogs, tags, and npm
publishing. All `@cmdkey/*` packages are released as one versioned group. User-facing package
changes should include the appropriate Tegami changelog entry; run `bun run tegami` to open the
changelog workflow.
