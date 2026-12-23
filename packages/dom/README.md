# @cmdkey/dom

Headless browser behavior for CmdKey: keyboard and pointer routing, modal state, focus restoration,
IME, ARIA relationships, and scroll coordination.

> **v0.2 repository API:** This API is implemented in this repository but has not been published
> yet. The currently published v0.1 package uses the earlier API.

```sh
bun add @cmdkey/dom
```

The package re-exports the common core factory and contracts, so a vanilla integration needs one
consumer import:

```ts
import { createCmdKey, createDomController } from "@cmdkey/dom";

const flow = createCmdKey({
  commands: [
    {
      id: "settings.open",
      title: "Open settings",
      action: {
        type: "run",
        id: "open",
        title: "Open settings",
        run: () => window.location.assign("/settings"),
      },
    },
  ],
});

const controller = createDomController(flow, { eventMode: "delegate" });
```

Use `eventMode: "delegate"` for vanilla DOM. Framework adapters use prop bindings so consumer
handlers can run first and cancel library behavior.

The controller does not render markup or subscribe to the flow. Render a snapshot, bind the
corresponding elements, then call `controller.sync(snapshot)` after those elements commit. Explicit
surface addresses keep stale frames from receiving events.

The package ships no CSS. The application owns all markup and styling. See
[getting started](../../docs/getting-started.md) and [styling](../../docs/styling.md).
