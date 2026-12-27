# @cmdkey/ui

An unstyled command palette on [Base UI](https://base-ui.com) and the CmdKey store. It handles the
states every palette needs, so the app only supplies styling.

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
        list: "max-h-96 px-1.5 pb-1.5",
        item: "flex items-center gap-2.5 rounded-md px-2.5 py-2 data-active:bg-black/5",
      }}
      renderItem={(item) => <span>{item.title}</span>}
    />
  );
}
```

## What it handles

| Piece                                                                                  | Owner                           |
| -------------------------------------------------------------------------------------- | ------------------------------- |
| Modal, focus trap, scroll lock, outside press, restoring focus                         | Base UI Dialog                  |
| Discard and destructive confirmation                                                   | Base UI Alert Dialog            |
| Text, textarea, number, checkbox, select and multi-select fields                       | Base UI Field, Checkbox, Select |
| Search, sections, empty, loading, error, load more, active row, actions panel, footer  | The store, rendered here        |
| `combobox` and `listbox` wiring, `aria-activedescendant`, the result-count live region | Here                            |
| Escape peeling one layer at a time: confirmation, actions, page, query, dialog         | Here and the store              |
| ⌘K to open, and to toggle the actions panel                                            | Here (`hotkey`)                 |

The list is the store's. Base UI Combobox and Autocomplete are not used, because they keep their
own query and highlighted row.

## Styling

Nothing is styled. `classNames` has one key per region (see `CommandPaletteClassNames`). State is on
data attributes: `data-active`, `data-disabled`, `data-page`, `data-invalid`, and every region has a
`data-slot`.

Only layout the library cannot work without is inline: the dialog viewport is `position: fixed`,
and scroll containers are `overflow-y: auto`. Put the palette's top offset in `classNames.viewport`
and its height in `classNames.list`, `form` and `actionList`.

The pointer never moves the active row, as in Raycast: arrow keys own the selection, a click runs the
row under the pointer, and hovering is only a `:hover` style. Style `data-active` strongly and
`:hover` lightly.

Keep the top edge fixed (`padding-top` on the viewport). A centered popup moves the search field
every time the list changes height.

## Slots

- `renderItem(item, { active })` is the content of a row. The row element, `role="option"` and its
  state attributes stay with the shell.
- `renderActionItem(item, { active })` is the same for the actions panel.
- `renderAnnotation(query)` renders between the search field and the list.
- `renderPage(page, store)` is the body of a detail or custom page.
- `labels` overrides every string.
- `hotkey` defaults to `mod+k`. Pass `false` to bind your own.

Someone who needs a different layout copies the shell and keeps calling the store.
