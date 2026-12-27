/**
 * One class name per region. Nothing is styled by default, so every key is optional.
 * State is on data attributes: `data-active`, `data-disabled`, `data-page`, `data-invalid`.
 */
export interface CommandPaletteClassNames {
  readonly backdrop?: string;
  /** Positions the popup. Fixed `padding-top` here keeps the search field from moving. */
  readonly viewport?: string;
  readonly popup?: string;
  /** The surface of an inline palette, in place of the dialog popup. */
  readonly surface?: string;
  readonly header?: string;
  readonly back?: string;
  readonly search?: string;
  readonly annotation?: string;
  /** Wraps the list and its scrollbar. Set the max height here. */
  readonly scrollArea?: string;
  /** The scrolling viewport of the list. Padding goes here. */
  readonly list?: string;
  readonly scrollbar?: string;
  readonly scrollThumb?: string;
  readonly group?: string;
  readonly groupLabel?: string;
  readonly item?: string;
  readonly itemTitle?: string;
  readonly itemSubtitle?: string;
  readonly empty?: string;
  readonly emptyTitle?: string;
  readonly emptyHint?: string;
  readonly loading?: string;
  readonly error?: string;
  readonly loadMore?: string;
  readonly notice?: string;
  readonly footer?: string;
  readonly footerAction?: string;
  readonly footerTitle?: string;
  readonly footerSeparator?: string;
  readonly kbd?: string;
  readonly actionPanel?: string;
  readonly actionSearch?: string;
  readonly actionList?: string;
  readonly actionItem?: string;
  readonly actionEmpty?: string;
  readonly form?: string;
  readonly formHeader?: string;
  readonly formTitle?: string;
  readonly formDescription?: string;
  readonly field?: string;
  readonly fieldLabel?: string;
  readonly fieldControl?: string;
  readonly fieldError?: string;
  readonly checkbox?: string;
  readonly checkboxIndicator?: string;
  readonly selectTrigger?: string;
  readonly selectIcon?: string;
  readonly selectPopup?: string;
  readonly selectItem?: string;
  readonly detail?: string;
  readonly detailTitle?: string;
  readonly detailDescription?: string;
  readonly confirmBackdrop?: string;
  readonly confirmViewport?: string;
  readonly confirmPopup?: string;
  readonly confirmTitle?: string;
  readonly confirmDescription?: string;
  readonly confirmActions?: string;
  readonly confirmCancel?: string;
  readonly confirmAccept?: string;
}
