// Every piece of the palette, as a namespace: `import { Palette } from "@cmdkey/ui"`.
// Compose them in any order, inside any element, and put `className` on each one.
// `CommandPalette` is exactly this, in one arrangement. Unused parts drop out of a bundle.
export {
  ActionItem,
  ActionItems,
  Actions,
  ActionsEmpty,
  ActionsList,
  ActionsSearch,
} from "./actions.js";
export {
  Confirmation,
  ConfirmationAccept,
  ConfirmationActions,
  ConfirmationCancel,
  ConfirmationDescription,
  ConfirmationTitle,
} from "./confirmation.js";
export { DetailDescription, DetailPage, DetailTitle } from "./detail.js";
export { Dialog } from "./dialog.js";
export { Footer, FooterAction, FooterActions, FooterMore, Kbd } from "./footer.js";
export {
  Field,
  FieldControl,
  FieldError,
  FieldLabel,
  Fields,
  Form,
  FormDescription,
  FormHeader,
  FormPage,
  FormTitle,
} from "./form.js";
export {
  Empty,
  ErrorState as Error,
  Group,
  GroupLabel,
  Groups,
  Item,
  Items,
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
export { VirtualItems } from "./virtual.js";
