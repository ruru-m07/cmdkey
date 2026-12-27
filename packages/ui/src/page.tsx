"use client";

import { useCommandSelector } from "@cmdkey/react";
import type { ReactNode } from "react";
import { usePalette } from "./context.js";
import { DetailPage } from "./detail.js";
import { FormPage } from "./form.js";
import { Empty, ErrorState, List, Loading, LoadMore } from "./list.js";
import { Back, Header, Search, Status } from "./search.js";

/** The list page: header, search, live status, annotation, results and their empty, loading and error states. */
export function ListPage() {
  const { store, renderAnnotation } = usePalette();
  const query = useCommandSelector(store, (state) => state.mainPage().query);
  return (
    <>
      <Header>
        <Back />
        <Search />
      </Header>
      <Status />
      {renderAnnotation?.(query)}
      <List />
      <Empty />
      <Loading />
      <ErrorState />
      <LoadMore />
    </>
  );
}

export interface PageProps {
  /** Replaces the list page. */
  readonly list?: ReactNode;
  /** Replaces the form page. */
  readonly form?: ReactNode;
  /** Replaces the detail and custom pages. */
  readonly detail?: ReactNode;
}

/** The current page: a list, a form, or a detail. Each can be replaced with your own. */
export function Page({ list, form, detail }: PageProps) {
  const { store } = usePalette();
  const kind = useCommandSelector(store, (state) => state.mainPage().kind);
  if (kind === "form") return form ?? <FormPage />;
  if (kind === "detail" || kind === "custom") return detail ?? <DetailPage />;
  return list ?? <ListPage />;
}
