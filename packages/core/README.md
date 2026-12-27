# @cmdkey/core

The CmdKey command runtime. `CommandStore` owns registration, the session, async sources,
execution, and learned ranking. It renders nothing and has no React or DOM dependency.

```sh
bun add @cmdkey/core
```

```ts
import { CommandStore } from "@cmdkey/core";

const commands = new CommandStore();

commands.register({
  id: "settings.open",
  title: "Open settings",
  keywords: ["preferences"],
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

Reads are methods (`list()`, `page()`, `footer()`, `activeId()`). Arrow keys change `activeId()`
only, so `list()` keeps the same array. `subscribe` fires once at the end of each transaction.

Optional browser ranking persistence is in `@cmdkey/core/persist`.

The design is in the repository [plan](../../docs/plan-react-runtime.md).
