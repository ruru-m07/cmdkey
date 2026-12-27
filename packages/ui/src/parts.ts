import { ActionItem, Actions } from "./actions.js";
import { Confirmation } from "./confirmation.js";
import { DetailPage } from "./detail.js";
import { Dialog } from "./dialog.js";
import { Footer } from "./footer.js";
import { Field, Form, FormPage } from "./form.js";
import {
  Empty,
  ErrorState,
  Group,
  GroupLabel,
  Item,
  List,
  Listbox,
  Loading,
  LoadMore,
  Scroll,
} from "./list.js";
import { Notice } from "./notice.js";
import { ListPage, Page } from "./page.js";
import { Root, Surface } from "./root.js";
import { Back, Header, Search, Status } from "./search.js";

/**
 * Every piece of the palette. Compose them in any order, inside any element.
 * `CommandPalette` is exactly this, in one arrangement.
 */
export const Palette = {
  // context and surfaces
  Root,
  Dialog,
  Surface,
  Confirmation,
  Notice,
  // pages
  Page,
  ListPage,
  FormPage,
  DetailPage,
  // search
  Header,
  Back,
  Search,
  Status,
  // results
  List,
  Scroll,
  Listbox,
  Group,
  GroupLabel,
  Item,
  Empty,
  Loading,
  Error: ErrorState,
  LoadMore,
  // form
  Form,
  Field,
  // footer and actions
  Footer,
  Actions,
  ActionItem,
};
