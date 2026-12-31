"use client";

import { useCommandSelector } from "@cmdkey/react";
import type { CommandItem, CommandStore } from "@cmdkey/react/store";
import { Palette } from "@cmdkey/ui";
import { type ReactNode, useMemo } from "react";

import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const itemClass =
  "group flex min-h-10 touch-manipulation select-none items-center gap-2.5 rounded-md px-2.5 py-1.5 text-foreground data-active:bg-input/70 data-disabled:cursor-not-allowed data-disabled:opacity-50 not-data-active:not-data-disabled:hover:bg-input/45 forced-colors:data-active:outline forced-colors:data-active:outline-1 [@media(pointer:coarse)]:min-h-11";

const labelClass =
  "flex h-8 items-center px-(--panel-x-inner-gutter) text-xs text-muted-foreground";

const input =
  "h-9 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground outline-none ring-ring/24 focus-visible:border-ring focus-visible:ring-[3px] data-invalid:border-destructive/40 disabled:opacity-60 dark:bg-input/32";

export interface CommandPaletteProps {
  readonly store: CommandStore;
  readonly renderIcon?: (item: CommandItem) => ReactNode;
  readonly renderActionIcon?: (item: CommandItem) => ReactNode;
  readonly renderAnnotation?: (query: string) => ReactNode;
  /** One list with no section headings, for long lists. */
  readonly flat?: boolean;
  /** Mount only the rows in view. For lists of thousands. Rows are a fixed 40px. */
  readonly virtual?: boolean;
}

const colors = [
  "#f87171",
  "#fbbf24",
  "#34d399",
  "#60a5fa",
  "#a78bfa",
  "#f472b6",
  "#f87171",
  "#fbbf24",
  "#34d399",
  "#60a5fa",
  "#a78bfa",
  "#f472b6",
];

/**
 * The app's palette, written as the markup it renders. `@cmdkey/ui` supplies the
 * behavior and the accessibility; every class here sits on the element it styles.
 */
export function CommandPalette({
  store,
  renderIcon,
  renderActionIcon,
  renderAnnotation,
  flat = false,
  virtual = false,
}: CommandPaletteProps) {
  const sections = useCommandSelector(store, (state) => state.sections());
  // Each row's position in the list, for its swatch color. One pass per list change. Looking
  // it up per row with `flatMap` + `findIndex` copied the whole list once for every mounted row.
  const indexById = useMemo(() => {
    const indexes = new Map<string, number>();
    let index = 0;
    for (const section of sections) {
      for (const item of section.items) indexes.set(item.id, index++);
    }
    return indexes;
  }, [sections]);
  const itemIndex = (item: CommandItem) => indexById.get(item.id) ?? 0;

  const row = (item: CommandItem, index: number) => (
    <>
      <span
        aria-hidden="true"
        className="grid shrink-0 rounded-sm text-sm text-muted-foreground size-6 group-data-active:text-foreground"
        style={{
          // get next color from the list.
          backgroundColor: colors[index % colors.length],
        }}
      ></span>
      <span className="min-w-0 flex-1 truncate text-sm">{item.title}</span>
    </>
  );
  return (
    <Palette.Root store={store}>
      <Palette.Dialog
        backdropClassName="z-50 bg-foreground/5"
        viewportClassName="z-50 p-0 pt-3 sm:pt-[10dvh]"
        className="max-h-[calc(100dvh-1.5rem)] w-[calc(100vw-0.75rem)] max-w-170 overflow-hidden rounded-xl border border-border bg-canvas text-left text-foreground shadow-sm outline-none sm:max-h-[80dvh] sm:w-[calc(100vw-1.75rem)] [--panel-x-inner-gutter:--spacing(3)] [--panel-x-min-gutter:--spacing(1.5)]"
      >
        <Palette.Page
          list={
            <>
              <Palette.Header className="flex items-center px-(--panel-x-min-gutter)">
                <Palette.Back className="ml-2 inline-flex size-8 shrink-0 items-center justify-center rounded-md text-sm hover:bg-accent" />
                <Palette.Search className="min-w-0 flex-1 border-0 bg-transparent px-(--panel-x-inner-gutter) pt-4 pb-3 text-sm text-foreground outline-none placeholder:text-muted-foreground/70" />
              </Palette.Header>
              <Palette.Status />
              <Annotation store={store} render={renderAnnotation} />
              <Palette.List
                className="max-h-[min(45dvh,24rem)] **:data-[slot='scrollbar']:data-[orientation=vertical]:w-0.5 **:data-[slot='scrollbar']:hover:data-[orientation=vertical]:w-1.5 **:data-[slot='scrollbar']:hover:data-[orientation=vertical]:transition-all gap-50 flex flex-col w-full"
                viewportClassName="max-h-[min(45dvh,24rem)] overscroll-contain px-(--panel-x-min-gutter) pb-1.5"
                scrollbarClassName="m-1 flex opacity-0 transition-opacity delay-300 data-hovering:opacity-100 data-scrolling:opacity-100 data-hovering:delay-0 data-scrolling:delay-0 data-hovering:duration-100 data-scrolling:duration-100 data-[orientation=vertical]:w-1.5"
                thumbClassName="relative flex-1 translate-x-0.5 rounded-full bg-foreground/20"
              >
                {virtual ? (
                  <Palette.VirtualItems
                    label={flat ? undefined : <Palette.GroupLabel className={labelClass} />}
                    labelHeight={32}
                    gap={2}
                    rowHeight={40}
                  >
                    <Palette.Item className={itemClass}>
                      {(renderedItem) => row(renderedItem, itemIndex(renderedItem))}
                    </Palette.Item>
                  </Palette.VirtualItems>
                ) : flat ? (
                  (list) =>
                    list.sections
                      .flatMap((section) => section.items)
                      .map((item, index) => (
                        <Palette.Item className={itemClass} item={item} key={item.id}>
                          {(renderedItem) => row(renderedItem, index)}
                        </Palette.Item>
                      ))
                ) : (
                  <Palette.Groups className="flex w-full flex-col gap-0.5">
                    <Palette.Group className="gap-0.5 flex flex-col w-full">
                      <Palette.GroupLabel className={labelClass} />
                      <Palette.Items>
                        <Palette.Item className={itemClass}>
                          {(renderedItem) => row(renderedItem, itemIndex(renderedItem))}
                        </Palette.Item>
                      </Palette.Items>
                    </Palette.Group>
                  </Palette.Groups>
                )}
              </Palette.List>
              <Palette.Empty className="px-5 py-10 text-center text-sm text-muted-foreground **:data-[slot=empty-hint]:mt-1 **:data-[slot=empty-hint]:block **:data-[slot=empty-title]:block **:data-[slot=empty-title]:font-medium **:data-[slot=empty-title]:text-foreground" />
              <Palette.Loading className="px-5 py-8 text-center text-sm text-muted-foreground" />
              <Palette.Error className="mx-3 mb-3 rounded-md border border-border-strong border-l-2 border-l-foreground bg-panel-raised p-3 text-xs text-foreground" />
              <Palette.LoadMore className="mx-3 my-2 min-h-9 self-end rounded-md border border-border-strong bg-panel px-3 text-xs font-medium hover:bg-panel-raised" />
            </>
          }
          form={
            <Palette.FormPage>
              <Palette.Header className="flex items-center px-(--panel-x-min-gutter) pt-3">
                <Palette.Back className="ml-2 inline-flex size-8 shrink-0 items-center justify-center rounded-md text-sm hover:bg-accent" />
              </Palette.Header>
              <Palette.Form className="max-h-[min(65dvh,38rem)] space-y-4 px-4 pb-4 sm:px-5">
                <Palette.FormHeader className="space-y-1.5 pt-1">
                  <Palette.FormTitle className="text-pretty text-xl font-semibold tracking-tight text-foreground" />
                  <Palette.FormDescription className="text-pretty text-xs leading-5 text-muted-foreground" />
                </Palette.FormHeader>
                <Palette.Fields>
                  <Palette.Field className="space-y-1.5">
                    <Palette.FieldLabel className="inline-flex items-center gap-2 text-sm font-medium text-foreground" />
                    <Palette.FieldControl
                      className={cn(
                        input,
                        "min-h-18 py-2 [&:not(textarea)]:min-h-9 [&:not(textarea)]:py-0 data-[slot=field-control]:flex data-[slot=field-control]:items-center data-[slot=field-control]:justify-between data-[slot=field-control]:text-left",
                      )}
                      iconClassName="text-xs text-muted-foreground"
                      popupClassName="z-50 min-w-(--anchor-width) rounded-lg border bg-popover p-1 text-sm text-foreground shadow-md outline-none"
                      itemClassName="flex min-h-8 cursor-default items-center rounded-md px-2.5 text-sm outline-none data-highlighted:bg-accent"
                    />
                    <Palette.FieldError className="text-xs leading-5 font-medium text-foreground" />
                  </Palette.Field>
                </Palette.Fields>
              </Palette.Form>
            </Palette.FormPage>
          }
          detail={
            <Palette.DetailPage className="space-y-2 p-5 sm:p-6">
              {(page, commands) => (
                <>
                  <Palette.Back className="mb-2 inline-flex size-8 items-center justify-center rounded-md text-sm hover:bg-accent" />
                  <Palette.DetailTitle className="text-pretty text-xl font-semibold tracking-tight text-foreground" />
                  <Palette.DetailDescription className="max-w-prose text-pretty text-sm leading-6 text-muted-foreground" />
                  {page.kind === "detail" ? (
                    <button
                      className={cn(buttonVariants({ size: "sm" }), "mt-4")}
                      type="button"
                      onClick={() => commands.pop()}
                    >
                      Mark Reviewed
                    </button>
                  ) : null}
                </>
              )}
            </Palette.DetailPage>
          }
        />
        <Palette.Notice className="mx-(--panel-x-min-gutter) mb-2 rounded-md border border-destructive/30 bg-destructive/8 px-3 py-2 text-sm text-destructive-foreground" />
        <Palette.Footer className="flex items-center justify-end gap-1 border-t px-(--panel-x-min-gutter) py-2">
          <Palette.FooterActions separator={<span className="h-4 w-px bg-border" />}>
            <Palette.FooterAction className={footerButton}>
              {(action) => (
                <>
                  <span className="max-w-40 truncate text-sm">{action.title}</span>
                  <Kbd
                    shortcut={
                      action.role === "primary" || action.role === "submit"
                        ? "enter"
                        : action.shortcut
                    }
                  />
                </>
              )}
            </Palette.FooterAction>
          </Palette.FooterActions>
          <Palette.FooterMore className={footerButton}>
            <span className="max-w-40 truncate text-sm">Actions</span>
            <Kbd shortcut="mod+k" />
          </Palette.FooterMore>
        </Palette.Footer>
        <Palette.Actions className="absolute inset-x-2 bottom-14 z-20 rounded-xl border bg-[color-mix(in_oklab,var(--color-foreground)_5%,var(--color-canvas))] pt-1 sm:right-3 sm:left-auto sm:w-88">
          <Palette.ActionsSearch className="w-full border-0 bg-transparent px-3 pt-4 pb-3 text-sm text-foreground outline-none placeholder:text-muted-foreground/70" />
          <Palette.ActionsList className="max-h-64 rounded-xl border bg-popover p-1">
            <Palette.ActionItems>
              <Palette.ActionItem className="flex w-full cursor-default items-center justify-between gap-3 rounded-md px-2.5 py-1.5 text-left text-sm data-active:bg-accent data-disabled:cursor-not-allowed data-disabled:opacity-50 not-data-active:not-data-disabled:hover:bg-accent/50 [&_svg]:size-4 [&_svg]:shrink-0">
                {(item) => (
                  <>
                    <span className="flex min-w-0 items-center gap-2">
                      {renderActionIcon?.(item)}
                      <span className="truncate">{item.title}</span>
                    </span>
                    {item.shortcut ? <Kbd shortcut={item.shortcut} /> : null}
                  </>
                )}
              </Palette.ActionItem>
            </Palette.ActionItems>
          </Palette.ActionsList>
          <Palette.ActionsEmpty className="px-4 py-8 text-center text-xs text-muted-foreground" />
        </Palette.Actions>
        <Palette.Confirmation
          backdropClassName="z-60 bg-foreground/10"
          viewportClassName="z-60 p-4"
          className="w-full max-w-sm space-y-2 rounded-2xl border bg-popover p-6 text-popover-foreground shadow-lg"
        >
          <Palette.ConfirmationTitle className="text-lg font-semibold tracking-tight" />
          <Palette.ConfirmationDescription className="text-sm text-muted-foreground" />
          <Palette.ConfirmationActions className="flex flex-col-reverse gap-2 pt-3 sm:flex-row sm:justify-end">
            <Palette.ConfirmationCancel className={buttonVariants({ variant: "outline" })} />
            <Palette.ConfirmationAccept className={buttonVariants({ variant: "default" })} />
          </Palette.ConfirmationActions>
        </Palette.Confirmation>
      </Palette.Dialog>
    </Palette.Root>
  );
}

const footerButton = cn(buttonVariants({ variant: "ghost", size: "sm" }), "text-muted-foreground");

function Kbd({ shortcut }: { readonly shortcut?: string | undefined }) {
  return (
    <Palette.Kbd
      className="pointer-events-none inline-flex h-5 min-w-5 select-none items-center justify-center rounded-[.25rem] bg-muted px-1 font-sans text-xs font-medium text-muted-foreground"
      shortcut={shortcut}
    />
  );
}

/** A custom region under the search field, drawn from the current query. */
function Annotation({
  store,
  render,
}: {
  readonly store: CommandStore;
  readonly render?: (query: string) => ReactNode;
}) {
  const query = useCommandSelector(store, (state) => state.query());
  return render?.(query) ?? null;
}
