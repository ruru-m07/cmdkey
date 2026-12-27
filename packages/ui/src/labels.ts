/** Every string the shell renders. Override the ones your product words differently. */
export interface CommandPaletteLabels {
  readonly palette: string;
  readonly searchPlaceholder: string;
  readonly searchPage: (title: string) => string;
  readonly searchPagePlaceholder: (title: string) => string;
  readonly back: string;
  readonly emptyTitle: string;
  readonly emptyHint: string;
  readonly loading: string;
  readonly error: string;
  readonly loadMore: string;
  readonly actions: string;
  readonly actionsPanel: string;
  readonly actionsSearch: string;
  readonly actionsEmpty: string;
  readonly submitting: string;
  readonly keepEditing: string;
  readonly discard: string;
  readonly discardDescription: string;
  readonly cancel: string;
  readonly confirm: string;
  readonly destructiveDescription: string;
  readonly statusLoading: string;
  readonly statusEmpty: string;
  readonly statusResults: (count: number) => string;
}

export const defaultLabels: CommandPaletteLabels = {
  palette: "Command palette",
  searchPlaceholder: "Type a command or search…",
  searchPage: (title) => `Search ${title}`,
  searchPagePlaceholder: (title) => `Search ${title.toLowerCase()}…`,
  back: "Back",
  emptyTitle: "No matches",
  emptyHint: "Try a broader search.",
  loading: "Loading results…",
  error: "Results could not be loaded.",
  loadMore: "Load more",
  actions: "Actions",
  actionsPanel: "Contextual actions",
  actionsSearch: "Search actions…",
  actionsEmpty: "No actions found",
  submitting: "Submitting…",
  keepEditing: "Keep editing",
  discard: "Discard changes",
  discardDescription: "Your unsaved form changes will be discarded.",
  cancel: "Cancel",
  confirm: "Confirm action",
  destructiveDescription: "This action cannot be undone. Confirm only if you want to continue.",
  statusLoading: "Loading results",
  statusEmpty: "No matches",
  statusResults: (count) => `${count} ${count === 1 ? "result" : "results"}`,
};
