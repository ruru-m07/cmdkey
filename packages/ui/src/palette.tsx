"use client";

import type { ReactNode } from "react";

import { Actions } from "./actions.js";
import { Confirmation } from "./confirmation.js";
import { Dialog } from "./dialog.js";
import { Footer } from "./footer.js";
import { Notice } from "./notice.js";
import { Page } from "./page.js";
import { Root, type RootProps } from "./root.js";

export interface CommandPaletteProps extends Omit<RootProps, "children"> {
  /** The dialog's popup. */
  readonly className?: string;
  /** Replaces the default arrangement. Compose `Palette.*` parts. */
  readonly children?: ReactNode;
}

/**
 * The command palette in its usual arrangement: a dialog holding the current
 * page, a notice, the footer, the actions panel and the confirmation.
 *
 * It is a composition of the public parts in `Palette`. Import
 * `@cmdkey/ui/styles.css` for a default look, or style the parts yourself.
 */
export function CommandPalette({ className, children, ...root }: CommandPaletteProps) {
  return (
    <Root {...root}>
      <Dialog className={className}>
        {children ?? (
          <>
            <Page />
            <Notice />
            <Footer />
            <Actions />
            <Confirmation />
          </>
        )}
      </Dialog>
    </Root>
  );
}
