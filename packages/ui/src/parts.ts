// Every piece of the palette, as a namespace: `import { Palette } from "@cmdkey/ui"`.
// Compose them in any order, inside any element. `CommandPalette` is exactly
// this, in one arrangement. Unused parts drop out of a bundle.
export { ActionItem, Actions } from "./actions.js";
export { Confirmation } from "./confirmation.js";
export { DetailPage } from "./detail.js";
export { Dialog } from "./dialog.js";
export { Footer } from "./footer.js";
export { Field, Form, FormPage } from "./form.js";
export {
  Empty,
  ErrorState as Error,
  Group,
  GroupLabel,
  Item,
  List,
  Listbox,
  Loading,
  LoadMore,
  Scroll,
} from "./list.js";
export { Notice } from "./notice.js";
export { ListPage, Page } from "./page.js";
export { Root, Surface } from "./root.js";
export { Back, Header, Search, Status } from "./search.js";
