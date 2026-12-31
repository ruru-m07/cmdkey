# @cmdkey/ui

Behavior and accessibility for a command palette, on [Base UI](https://base-ui.com) and the CmdKey
store, as parts you compose. There is no theme object. You write the markup you want, put
`className` on each element, and the parts supply the roles, ids, focus, keys and state.

```sh
bun add @cmdkey/ui @base-ui/react
```

## Just works

```tsx
import { CommandPalette } from "@cmdkey/ui";
import "@cmdkey/ui/styles.css"; // optional default look

<CommandPalette store={store} />;
```

`styles.css` is plain CSS on `--cmdkey-*` variables, keyed on `data-slot`, light and dark. Every rule
is in `@layer components` inside `:where()`, so any class you write wins, in any import order.
Without it the parts are unstyled and keep only the layout they cannot work without.

## Make it yours

`CommandPalette` is the parts in one arrangement. Write that arrangement yourself, and the classes
sit on the elements they style:

```tsx
import { Palette } from "@cmdkey/ui";

<Palette.Root store={store}>
  <Palette.Dialog className="w-170 rounded-xl border bg-white">
    <Palette.Header className="flex items-center">
      <Palette.Back className="size-8" />
      <Palette.Search className="flex-1 bg-transparent p-4 outline-none" />
    </Palette.Header>
    <Palette.List className="max-h-96" viewportClassName="px-1.5 pb-1.5">
      <Palette.Groups>
        <Palette.Group>
          <Palette.GroupLabel className="px-3 py-2 text-xs text-gray-500" />
          <Palette.Items>
            <Palette.Item className="flex items-center gap-2 rounded-md px-2.5 py-2 data-active:bg-black/5">
              {(item) => (
                <>
                  <Icon id={item.id} />
                  {item.title}
                </>
              )}
            </Palette.Item>
          </Palette.Items>
        </Palette.Group>
      </Palette.Groups>
    </Palette.List>
    <Palette.Empty className="p-8 text-center" />
    <Palette.Footer className="flex justify-end border-t p-2" />
    <Palette.Actions className="absolute right-3 bottom-14 w-80 rounded-xl border bg-white" />
    <Palette.Confirmation className="rounded-2xl bg-white p-6" />
  </Palette.Dialog>
</Palette.Root>;
```

Every part has sensible children when you give none, so you replace only the pieces you care about:
`<Palette.Footer className="..." />` is a whole footer, and `<Palette.Footer>` with
`FooterActions`, `FooterAction`, `FooterMore` and `Kbd` inside is one you lay out yourself.

Templates (`Groups`, `Items`, `FooterActions`, `ActionItems`, `Fields`) render their children once
per entry, and the part inside reads its entry from context, so the JSX mirrors the DOM and needs no
props. A part also takes its entry as a prop (`<Palette.Item item={item} />`) when you map the data
yourself, as the docked example does.

## Long lists

`Palette.VirtualItems` mounts only the rows in view, so ten thousand commands cost the same to
scroll and update as ten:

```tsx
<Palette.List>
  <Palette.VirtualItems rowHeight={40} label={<Palette.GroupLabel />} labelHeight={32}>
    <Palette.Item className="…" />
  </Palette.VirtualItems>
</Palette.List>;
```

Leave out `label` for a flat list. Rows must be exactly `rowHeight` tall. Use `gap` for space between
rows, as with `gap` on a flex column; a CSS `gap` cannot work because the layout is computed. Scrolling stays native, so
the scrollbar and momentum are the browser's. Fast scrolls do not blank: the mounted window is
`position: sticky` with a negative inset on both edges, so when React is late the browser keeps
showing the old window and React swaps in the right rows a frame or two later (Pierre's "inverse
sticky"). Each option carries `aria-posinset` and `aria-setsize`, and arrow keys scroll by
arithmetic, so the active row is in view whether or not it was mounted. See
`apps/web/app/examples/performance`.

## Layers

1. **`<CommandPalette />`** with `styles.css`, or your own `className` on `className`.
2. **`Palette.*` parts** change layout and markup. Rearrange, wrap, replace or drop any of them.
3. **Hooks from `@cmdkey/react`** change everything. The parts are built on them. A grid, a
   virtualized list or a canvas uses the hooks and none of the parts.

```text
@cmdkey/core   CommandStore: state, ranking, sources
@cmdkey/react  hooks with prop getters: combobox wiring, keys, focus      (no markup)
@cmdkey/ui     Palette.* parts and CommandPalette on Base UI              (no required styles)
```

## Parts

| Part                                     | What it is                                                                                                                        |
| ---------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| `Root`                                   | Context for the rest: store, labels, hotkey, key handler. Renders no element                                                      |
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
- sets `data-slot` so CSS and tests have a stable hook;
- composites that own several elements take a few local class props: `Dialog` has `className`,
  `backdropClassName` and `viewportClassName`, `List` and `Scroll` add `viewportClassName`,
  `scrollbarClassName` and `thumbClassName`, `FieldControl` has `iconClassName`, `popupClassName` and
  `itemClassName`, and `Confirmation` mirrors `Dialog`.

Several parts take a **children function** that receives the hook state, such as
`<Palette.Footer>{(footer) => …}</Palette.Footer>`, `Listbox`, `Actions`, `DetailPage` and
`Confirmation`, and the row parts (`Item`, `ActionItem`, `FooterAction`) take `(entry, state)`.

`usePalette()` returns the store, labels, ids and key handler from `Root`, so your own components inside
it need no prop drilling.

## Styling

Without `styles.css` nothing is styled. State is on data attributes: `data-active`, `data-disabled`, `data-page`,
`data-invalid`. Only the layout the library cannot work without is inline: the dialog viewport is
`position: fixed`, and scroll containers scroll.

- Put the list's **max height on `List`'s `className`**, and padding on `viewportClassName`, the scrolling
  viewport.
- Keep the top edge fixed (`padding-top` on `viewport`). A centered popup moves the search field
  every time the list changes height.
- Keyboard: `↑`/`↓` move one row and wrap. `⌥↑`/`⌥↓` move five rows, and `⌘↑`/`⌘↓` (or `Ctrl`) jump to
  the first row of the previous or next section. Both stop at the ends instead of wrapping.
  The same keys work from the search field and from the list, and over windowed rows.
- The pointer never moves the active row, as in Raycast. Arrow keys own the selection, a click runs
  the row, and hover is a `:hover` style. Style `data-active` strongly and `:hover` lightly.

## The preset

`CommandPalette` takes `store`, `labels`, `hotkey`, `id`, `className` and `children`. `labels`
overrides every string. `hotkey` defaults to `mod+k`, and `false` binds nothing. Pass `children` to
replace the arrangement with your own parts.

## Inline palettes

A palette in the page, not a dialog, needs `store.open()` once, since the store starts closed. Give
each `Root` its own `hotkey` or `false`, because the window hotkey is per `Root`. Element ids come
from `useId()`, so several palettes on one page never collide, and server rendering is safe.
