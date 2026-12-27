# @cmdkey/ui

An unstyled command palette on [Base UI](https://base-ui.com) and the CmdKey store. It handles the
states every palette needs. You supply the look, and when you want, the layout.

```sh
bun add @cmdkey/ui @base-ui/react
```

```tsx
import { CommandStore } from "@cmdkey/react/store";
import { CommandPalette } from "@cmdkey/ui";

const commands = new CommandStore({ commands: appCommands });

export function Palette() {
  return (
    <CommandPalette
      store={commands}
      classNames={{
        backdrop: "bg-black/5",
        viewport: "pt-[10dvh]",
        popup: "w-full max-w-170 overflow-hidden rounded-xl border bg-white",
        search: "w-full bg-transparent px-4 pt-4 pb-3 text-sm outline-none",
        scrollArea: "max-h-96",
        list: "px-1.5 pb-1.5",
        item: "flex items-center gap-2.5 rounded-md px-2.5 py-2 data-active:bg-black/5",
      }}
      renderItem={(item) => <span>{item.title}</span>}
    />
  );
}
```

## Three levels of control

1. **`<CommandPalette classNames />`** changes the look. One class name per region.
2. **`Palette.*` parts** change the layout. `CommandPalette` is nothing but these parts in one
   arrangement, so anything it does you can rearrange, wrap, replace or drop.
3. **Hooks from `@cmdkey/react`** change the markup entirely. The parts are built on them. A grid,
   a virtualized list or a canvas uses the hooks and none of the parts.

```text
@cmdkey/core   CommandStore: state, ranking, sources
@cmdkey/react  hooks with prop getters: combobox wiring, keys, focus      (no markup)
@cmdkey/ui     Palette.* parts and CommandPalette on Base UI               (no styles)
```

## Parts

```tsx
import { Palette } from "@cmdkey/ui";

<Palette.Root store={store} classNames={theme}>
  <Palette.Dialog>
    <Palette.Page />
    <Palette.Notice />
    <Palette.Footer />
    <Palette.Actions />
    <Palette.Confirmation />
  </Palette.Dialog>
</Palette.Root>;
```

That is `CommandPalette`. An inline palette drops the dialog, and a Spotlight-style one with a
preview pane looks like this:

```tsx
<Palette.Root store={store}>
  <Palette.Surface className="grid grid-cols-[1fr_20rem] rounded-3xl shadow-xl">
    <Palette.Header className="col-span-2">
      <Palette.Search className="w-full p-4" />
    </Palette.Header>
    <Palette.Scroll rootClassName="max-h-80">
      <Palette.Listbox
        render={<ul />}
        children={(list) =>
          list.sections.map((section) => (
            <Palette.Group key={section.label} render={<li />} section={section} />
          ))
        }
      />
    </Palette.Scroll>
    <Preview /> {/* reads useCommandSelector(store, (s) => s.mainActiveId()) */}
    <Palette.Footer className="col-span-2" />
  </Palette.Surface>
</Palette.Root>;
```

| Part                                     | What it is                                                                                                                        |
| ---------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| `Root`                                   | Context for the rest: store, theme, labels, slots, hotkey, key handler. Renders no element                                        |
| `Dialog`                                 | Base UI Dialog bound to the store's open state: backdrop, viewport, popup, focus return, Escape layering                          |
| `Surface`                                | The element of an inline palette. Forwards keys to the store                                                                      |
| `Page`                                   | The current page: list, form or detail. `ListPage`, `FormPage` and `DetailPage` are its three templates, and each can be replaced |
| `Header`, `Back`, `Search`, `Status`     | The header row, the Back button, the search combobox, the result-count live region                                                |
| `List`                                   | `Scroll` plus `Listbox`. `Scroll` is a thin overlay scroll area                                                                   |
| `Listbox`, `Group`, `GroupLabel`, `Item` | The listbox, a section, its heading and a row. `Item` re-renders only when its active state flips                                 |
| `Empty`, `Loading`, `Error`, `LoadMore`  | List states. Each renders only when it applies                                                                                    |
| `Footer`                                 | Primary action, shortcuts, submit and the way into actions. A children function is always called                                  |
| `Actions`, `ActionItem`                  | The contextual actions panel                                                                                                      |
| `Form`, `Field`                          | The form and one Base UI field, checkbox or select                                                                                |
| `Notice`, `Confirmation`                 | The last run's message, and the discard or destructive confirmation                                                               |

Every part:

- takes its element's own props, and `className`;
- takes `render` to swap the element or compose a component, in the Base UI style:
  `render={<li />}` or `render={(props, state) => <li {...props} />}`;
- sets `data-slot` so CSS and tests have a stable hook. `Dialog` is a composite; its backdrop,
  viewport and popup carry `data-slot` and take `backdropClassName`, `viewportClassName` and
  `className`;
- falls back to its entry in the `classNames` given to `Root`. An explicit `className` replaces that
  entry for that part.

Several parts take a **children function** that receives the hook state, such as
`<Palette.Footer>{(footer) => …}</Palette.Footer>`, `Listbox`, `Actions`, `DetailPage` and
`Confirmation`.

`usePalette()` returns the store, labels, ids and slots from `Root`, so your own components inside
it need no prop drilling.

## Styling

Nothing is styled. State is on data attributes: `data-active`, `data-disabled`, `data-page`,
`data-invalid`. Only the layout the library cannot work without is inline: the dialog viewport is
`position: fixed`, and scroll containers scroll.

- Put the list's **max height on `scrollArea`**, and padding on `list`, which is the scrolling
  viewport.
- Keep the top edge fixed (`padding-top` on `viewport`). A centered popup moves the search field
  every time the list changes height.
- The pointer never moves the active row, as in Raycast. Arrow keys own the selection, a click runs
  the row, and hover is a `:hover` style. Style `data-active` strongly and `:hover` lightly.

## Slots on the preset

`renderItem(item, { active })`, `renderActionItem`, `renderAnnotation(query)` and
`renderPage(page, store)` fill content without leaving `CommandPalette`. `labels` overrides every
string. `hotkey` defaults to `mod+k`, and `false` binds nothing.

## Inline palettes

A palette in the page, not a dialog, needs `store.open()` once, since the store starts closed. Give
each `Root` its own `hotkey` or `false`, because the window hotkey is per `Root`. Element ids come
from `useId()`, so several palettes on one page never collide, and server rendering is safe.
