# Architecture

CmdKey has four packages because each one owns a different runtime boundary. The dependency graph
is one-way:

```text
@cmdkey/core <- @cmdkey/dom <- @cmdkey/react
                           \- @cmdkey/solid
```

| Package         | Owns                                                                                      | Must not own                                 |
| --------------- | ----------------------------------------------------------------------------------------- | -------------------------------------------- |
| `@cmdkey/core`  | Commands, sources, navigation, execution, forms, ranking, immutable snapshots             | DOM nodes, framework lifecycles, markup, CSS |
| `@cmdkey/dom`   | Keyboard and pointer routing, focus, ARIA relationships, modal behavior, element bindings | Rendering, themes, application markup        |
| `@cmdkey/react` | React context, subscriptions, lifecycle bindings, headless primitives                     | Business rules, duplicate DOM behavior, CSS  |
| `@cmdkey/solid` | Solid context, selectors, lifecycle bindings, headless primitives                         | Business rules, duplicate DOM behavior, CSS  |

## Internal design rules

- Pure transformations remain functions.
- Stateful collaborators with a clear lifecycle or invariant use focused objects.
- `create-runtime.ts` wires collaborators together; domain logic belongs in its owning module.
- Core produces immutable snapshots. Adapters consume them and must not recreate core policy.
- DOM behavior is available as prop getters and explicit element bindings.
- Primitives forward native props and refs so consumers can replace every rendered element.
- No package injects styles, creates decorative markup, or exports CSS.
- Public exports come from a package entrypoint; internal modules are not consumer API.

The core runtime currently delegates action projection to `ActionResolver`, frame projection to
`FrameProjector`, and execution, forms, sources, and navigation to their corresponding runtime
objects. This keeps the factory focused on ownership and coordination rather than accumulating all
domain behavior in one file.

## Rendering contract

CmdKey provides behavior and accessibility primitives, not a command-palette design. Consumers
choose the elements, composition, classes, and styling system. Stable `data-cmdkey-part` and state
attributes connect application styling to library-owned state without imposing presentation.

See [styling](styling.md) for the consumer contract and [concepts](concepts.md) for the product
model.
