"use client";

import { Actions } from "./actions.js";
import { Confirmation } from "./confirmation.js";
import { Dialog } from "./dialog.js";
import { Footer } from "./footer.js";
import { Notice } from "./notice.js";
import { Page } from "./page.js";
import { Root, type RootProps } from "./root.js";

export type CommandPaletteProps = Omit<RootProps, "children">;

/**
 * The command palette in its usual arrangement: a dialog holding the current
 * page, a notice, the footer, the actions panel and the confirmation.
 *
 * It is a composition of the public parts in `Palette`. To change the layout,
 * use those parts directly; to change the look, pass `classNames`.
 */
export function CommandPalette(props: CommandPaletteProps) {
  return (
    <Root {...props}>
      <Dialog>
        <Page />
        <Notice />
        <Footer />
        <Actions />
        <Confirmation />
      </Dialog>
    </Root>
  );
}
