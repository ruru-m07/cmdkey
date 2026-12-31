"use client";

import {
  type CommandActions,
  formatShortcut,
  useCommandSearch,
  useCommandSelector,
} from "@cmdkey/react";
import type { CommandItem, CommandSection, CommandStore } from "@cmdkey/react/store";
import { Palette } from "@cmdkey/ui";
import {
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
  type RefObject,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";

import { cn } from "@/lib/utils";
import { createWorkspace } from "./stores";
import { useCollapsibleSections } from "./use-collapsible-sections";

/**
 * A docked, always-open palette for an app sidebar. Nothing about it is the
 * preset's layout: the list is a `ul`, sections collapse, the search field sits
 * under the list, and the actions panel is a popover pinned bottom right.
 */

const field =
  "h-9 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground outline-none placeholder:text-muted-foreground/70 focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/24 data-invalid:border-destructive/50 disabled:opacity-60";

const TONES: Readonly<Record<string, string>> = {
  Navigate: "bg-sky-500/15 text-sky-700 dark:text-sky-300",
  Create: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
  Recent: "bg-amber-500/15 text-amber-700 dark:text-amber-300",
};

/**
 * Clicking a row, a footer button or a heading would move focus out of the search
 * field, and the store's arrow keys only listen there. Cancelling `mousedown`
 * keeps focus where it is; the click still fires.
 */
const keepFocus = (event: MouseEvent) => event.preventDefault();

const kbd =
  "pointer-events-none inline-flex h-5 min-w-5 shrink-0 select-none items-center justify-center rounded border bg-muted/60 px-1 font-mono text-[10px] text-muted-foreground";

function Row({ item }: { readonly item: CommandItem }) {
  return (
    <>
      <span
        aria-hidden="true"
        className={cn(
          "grid size-8 shrink-0 place-items-center rounded-lg text-xs font-semibold",
          TONES[item.section ?? ""] ?? "bg-muted text-foreground",
        )}
      >
        {item.title.charAt(0).toUpperCase()}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm leading-5 font-medium">{item.title}</span>
        {item.subtitle ? (
          <span className="block truncate text-xs leading-4 text-muted-foreground">
            {item.subtitle}
          </span>
        ) : null}
      </span>
      {item.shortcut ? <kbd className={kbd}>{formatShortcut(item.shortcut)}</kbd> : null}
    </>
  );
}

interface SectionProps {
  readonly section: CommandSection;
  readonly open: boolean;
  readonly locked: boolean;
  readonly onToggle: (label: string) => void;
}

/** One section: a heading that toggles it, and the rows when it is open. */
function Section({ section, open, locked, onToggle }: SectionProps) {
  const bodyId = useId();
  return (
    <Palette.Group
      className="pb-1"
      // A group inside a `ul` listbox has to be an `li`.
      render={<li />}
      section={section}
    >
      <Palette.GroupLabel
        // The part hides itself from assistive tech. This one is a control, so it must not.
        aria-controls={bodyId}
        aria-disabled={locked}
        aria-expanded={open}
        aria-hidden={undefined}
        // Not `sticky`: the list reveals the active row with fixed margins, so a pinned heading
        // would cover the row it just scrolled to.
        // The chevron and the count are pseudo-elements, so the part's own text stays the label.
        className={cn(
          "flex h-7 w-full items-center gap-2 rounded-md px-2 text-[11px] font-semibold tracking-wider text-muted-foreground uppercase outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/40 aria-disabled:pointer-events-none",
          "before:size-1.5 before:shrink-0 before:-rotate-45 before:border-r-[1.5px] before:border-b-[1.5px] before:border-current before:transition-transform before:content-[''] aria-expanded:before:rotate-45",
          "after:ml-auto after:font-mono after:font-normal after:tabular-nums after:content-[attr(data-count)]",
        )}
        data-count={section.items.length}
        render={<button type="button" />}
        section={section}
        // Keep focus in the search field: arrow keys are only handled from there.
        onMouseDown={keepFocus}
        onClick={() => {
          if (!locked) onToggle(section.label);
        }}
      />
      <ul className="space-y-px" id={bodyId} role="presentation">
        {open
          ? section.items.map((item) => (
              <Palette.Item
                className={cn(
                  "group relative flex min-h-12 cursor-default items-center gap-3 rounded-lg px-2 py-1.5 text-foreground select-none",
                  "before:absolute before:inset-y-2 before:left-0 before:w-0.5 before:rounded-full before:bg-transparent data-active:before:bg-foreground",
                  "data-active:bg-accent not-data-active:not-data-disabled:hover:bg-accent/50",
                )}
                item={item}
                key={item.id}
                render={<li />}
              >
                <Row item={item} />
              </Palette.Item>
            ))
          : null}
      </ul>
    </Palette.Group>
  );
}

/** The popover. It gets the whole actions model, so the markup is entirely ours. */
function ActionsMenu({
  store,
  actions,
}: {
  readonly store: CommandStore;
  readonly actions: CommandActions & { readonly listRef: RefObject<HTMLDivElement | null> };
}) {
  const title = useCommandSelector(store, (state) => state.page().title);
  return (
    <>
      <div className="flex items-center justify-between gap-2 border-b px-3 py-2">
        <span className="truncate text-xs font-medium">{title}</span>
        <kbd className={kbd}>esc</kbd>
      </div>
      <div className="max-h-56 overflow-y-auto overscroll-contain p-1" ref={actions.listRef}>
        <ul {...actions.getListProps()} aria-label={`Actions for ${title}`}>
          {actions.items.map((item) => (
            <Palette.ActionItem
              className="flex min-h-8 cursor-default items-center justify-between gap-3 rounded-md px-2.5 text-sm select-none data-active:bg-accent not-data-active:hover:bg-accent/50"
              item={item}
              key={item.id}
              render={<li />}
            >
              {(_, { active }) => (
                <>
                  <span className="truncate">{item.title}</span>
                  {active ? <kbd className={kbd}>↵</kbd> : null}
                </>
              )}
            </Palette.ActionItem>
          ))}
        </ul>
        {actions.items.length === 0 ? (
          <p className="px-3 py-6 text-center text-xs text-muted-foreground">No actions found</p>
        ) : null}
      </div>
      <input
        {...actions.getSearchProps()}
        aria-label="Filter actions"
        // biome-ignore lint/a11y/noAutofocus: opening the popover is a request to type in it.
        autoFocus
        className="h-10 w-full border-t bg-transparent px-3 text-sm outline-none placeholder:text-muted-foreground/70"
        placeholder="Filter actions…"
      />
    </>
  );
}

function FooterBar() {
  return (
    <Palette.Footer className="flex items-center gap-1 border-t px-2 py-1.5 text-xs text-muted-foreground">
      {(footer) => (
        <>
          {footer.actions
            .filter((action) => action.role !== "shortcut")
            .map((action) => (
              <button
                className="inline-flex h-7 min-w-0 items-center gap-2 rounded-md px-2 outline-none hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/40 disabled:opacity-60"
                key={`${action.role}:${action.id}`}
                {...footer.getActionProps(action)}
                onMouseDown={keepFocus}
              >
                <span className="max-w-36 truncate">
                  {action.role === "submit" && footer.submitting ? "Sending…" : action.title}
                </span>
                <kbd className={kbd}>↵</kbd>
              </button>
            ))}
          {footer.more ? (
            <button
              className="ml-auto inline-flex h-7 items-center gap-2 rounded-md px-2 outline-none hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/40"
              {...footer.getMoreProps()}
              onMouseDown={keepFocus}
            >
              <span>Actions</span>
              <kbd className={kbd}>{formatShortcut("mod+k")}</kbd>
            </button>
          ) : null}
        </>
      )}
    </Palette.Footer>
  );
}

interface ListLayoutProps {
  readonly store: CommandStore;
  readonly sections: ReturnType<typeof useCollapsibleSections>;
  readonly searchRef: RefObject<HTMLInputElement | null>;
}

function ListLayout({
  store,
  sections: { hidden, searching, toggle },
  searchRef,
}: ListLayoutProps) {
  const count = useCommandSelector(store, (state) => state.list().length);
  return (
    <>
      <VisibleStatus store={store} />
      <div className="min-h-0 flex-1">
        {count > 0 ? (
          <Palette.Scroll
            className="h-full"
            viewportClassName="h-full overscroll-contain px-2 pb-2"
            scrollbarClassName="m-0.5 flex w-1.5 opacity-0 transition-opacity data-hovering:opacity-100 data-scrolling:opacity-100"
            thumbClassName="flex-1 rounded-full bg-foreground/20"
          >
            <Palette.Listbox className="space-y-0.5" render={<ul />} onMouseDown={keepFocus}>
              {(list) =>
                list.sections.map((section) => (
                  <Section
                    key={section.label}
                    locked={searching}
                    open={!hidden.has(section.label)}
                    section={section}
                    onToggle={toggle}
                  />
                ))
              }
            </Palette.Listbox>
          </Palette.Scroll>
        ) : null}
        <Palette.Empty className="grid h-full place-content-center gap-1 px-6 text-center text-sm text-muted-foreground">
          <strong className="font-medium text-foreground">Nothing matches</strong>
          <span>Clear the search to see every command.</span>
        </Palette.Empty>
      </div>
      <FooterBar />
      <Palette.Header className="flex items-center gap-1.5 border-t bg-muted/30 p-2">
        <Palette.Back className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-accent" />
        <Palette.Search className={field} ref={searchRef} />
      </Palette.Header>
    </>
  );
}

/**
 * Rows in a collapsed section are `disabled` in the store (see
 * `useCollapsibleSections`), so "what the user can see" is the enabled rows.
 */
function useVisibleCount(store: CommandStore): number {
  return useCommandSelector(store, (state) => state.list().filter((item) => !item.disabled).length);
}

function ResultCount({ store }: { readonly store: CommandStore }) {
  const search = useCommandSearch(store);
  const count = useVisibleCount(store);
  // On a form page `list()` still reports the root commands, so the count would be a lie.
  if (search.page.kind !== "list") return null;
  return (
    <span className="font-mono text-[11px] text-muted-foreground tabular-nums">
      {search.query.length > 0 ? `${count} found` : `${count} commands`}
    </span>
  );
}

/** The part's own text counts every row, hidden ones included. Say what is on screen. */
function VisibleStatus({ store }: { readonly store: CommandStore }) {
  const count = useVisibleCount(store);
  return <Palette.Status>{count === 0 ? "No matches" : `${count} results`}</Palette.Status>;
}

/**
 * The form's select opens into this surface, and its keys bubble to the surface's
 * handler: Escape would pop the form page and Enter would submit it, both while
 * the user only meant to close or use the select. Part handlers run after ours,
 * so opting out here (Base UI's `preventBaseUIHandler`) leaves the key to the popup.
 */
function leaveSelectPopupAlone(event: KeyboardEvent<HTMLElement>) {
  if (event.target instanceof Element && event.target.closest("[data-slot=select-popup]")) {
    (event as unknown as { preventBaseUIHandler(): void }).preventBaseUIHandler();
  }
}

/**
 * The panel lives inline, so nothing traps focus the way a dialog does. When the
 * actions popover closes, its input unmounts and focus falls to `<body>`; give it
 * back to the search field so typing and arrow keys keep working.
 */
function useReturnFocus(store: CommandStore, target: RefObject<HTMLElement | null>) {
  const open = useCommandSelector(store, (state) => state.actionsOpen());
  const wasOpen = useRef(false);
  useEffect(() => {
    if (wasOpen.current && !open) target.current?.focus();
    wasOpen.current = open;
  }, [open, target]);
}

const formControl = cn(
  field,
  "min-h-20 py-2 [&:not(textarea)]:min-h-9 [&:not(textarea)]:py-0 data-[slot=field-control]:flex data-[slot=field-control]:items-center data-[slot=field-control]:justify-between data-[slot=field-control]:text-left",
);

/** The form page, written as the elements it renders. */
function DockedForm(): ReactNode {
  return (
    <Palette.FormPage>
      <Palette.Header className="flex items-center gap-1 border-b px-2 py-2">
        <Palette.Back className="inline-flex size-8 items-center justify-center rounded-md text-muted-foreground outline-none hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/40" />
      </Palette.Header>
      <Palette.Form className="min-h-0 flex-1 space-y-4 px-4 py-4">
        <Palette.FormHeader className="space-y-1">
          <Palette.FormTitle className="text-base font-semibold tracking-tight" />
          <Palette.FormDescription className="text-xs leading-5 text-muted-foreground" />
        </Palette.FormHeader>
        <Palette.Fields>
          <Palette.Field className="space-y-1.5">
            <Palette.FieldLabel className="inline-flex items-center gap-2 text-xs font-medium text-muted-foreground" />
            <Palette.FieldControl
              className={formControl}
              iconClassName="text-xs text-muted-foreground"
              itemClassName="flex min-h-8 cursor-default items-center rounded-md px-2.5 text-sm outline-none data-highlighted:bg-accent"
              popupClassName="z-50 min-w-(--anchor-width) rounded-lg border bg-popover p-1 text-sm shadow-lg outline-none"
            />
            <Palette.FieldError className="text-xs font-medium text-destructive-foreground" />
          </Palette.Field>
        </Palette.Fields>
      </Palette.Form>
    </Palette.FormPage>
  );
}

export function DockedPalette(): ReactNode {
  const [workspace] = useState(createWorkspace);
  const { store, commands } = workspace;
  const searchRef = useRef<HTMLInputElement>(null);
  // Here, not in the list page: the page unmounts while a form is open, and the
  // collapsed state has to survive that because the store keeps the disabled rows.
  const sections = useCollapsibleSections(store, commands);
  useReturnFocus(store, searchRef);
  return (
    <Palette.Root labels={{ searchPlaceholder: "Search commands…" }} store={store}>
      <Palette.Surface
        className="h-full min-h-0 bg-card text-card-foreground"
        onKeyDown={leaveSelectPopupAlone}
      >
        <div className="flex h-11 shrink-0 items-center justify-between border-b px-4">
          <span className="text-sm font-semibold tracking-tight">Command panel</span>
          <ResultCount store={store} />
        </div>
        <div className="flex min-h-0 flex-1 flex-col">
          <Palette.Page
            form={
              <>
                <DockedForm />
                <FooterBar />
              </>
            }
            list={<ListLayout searchRef={searchRef} sections={sections} store={store} />}
          />
        </div>
        <Palette.Notice className="mx-2 mb-2 rounded-md border border-destructive/30 bg-destructive/8 px-3 py-2 text-sm text-destructive-foreground" />
        <Palette.Actions className="absolute right-3 bottom-28 z-20 w-64 overflow-hidden rounded-xl border bg-popover text-popover-foreground shadow-xl">
          {(actions) => <ActionsMenu actions={actions} store={store} />}
        </Palette.Actions>
      </Palette.Surface>
      <Palette.Confirmation
        backdropClassName="z-60 bg-foreground/10"
        className="w-full max-w-sm space-y-2 rounded-2xl border bg-popover p-6 shadow-lg"
        viewportClassName="z-60 p-4"
      >
        <Palette.ConfirmationTitle className="text-lg font-semibold tracking-tight" />
        <Palette.ConfirmationDescription className="text-sm text-muted-foreground" />
        <Palette.ConfirmationActions className="flex justify-end gap-2 pt-3">
          <Palette.ConfirmationCancel className="h-9 rounded-lg border px-3 text-sm hover:bg-accent" />
          <Palette.ConfirmationAccept className="h-9 rounded-lg bg-foreground px-3 text-sm text-background" />
        </Palette.ConfirmationActions>
      </Palette.Confirmation>
    </Palette.Root>
  );
}
