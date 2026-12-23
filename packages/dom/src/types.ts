import type {
  CandidateId,
  CmdKeyFieldValue,
  CmdKeyKeybinding,
  CmdKeySnapshot,
  CmdKeySurface,
  CmdKeySurfaceAddress,
} from "@cmdkey/core";

export type Address = CmdKeySurface | CmdKeySurfaceAddress;
export type Cleanup = () => void;
export type InputElement = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;
export type EventMode = "props" | "delegate";

export interface DomControllerOptions {
  readonly id?: string;
  readonly eventMode?: EventMode;
  readonly scope?: Document | ShadowRoot;
  readonly label?: string;
  readonly searchLabel?: string;
  readonly actionsLabel?: string;
  readonly backspaceToPop?: boolean;
  readonly openShortcut?: CmdKeyKeybinding | false;
  readonly actionShortcut?: CmdKeyKeybinding | false;
  readonly shortcutPriority?: number;
  readonly restoreFocus?: () => HTMLElement | null;
  readonly announcementDelay?: number;
  readonly onDiagnostic?: (message: string) => void;
}

interface DialogProps {
  readonly "data-cmdkey-root": "";
  readonly "data-state": "open" | "closed";
  readonly "aria-label": string;
  readonly role: "dialog";
  readonly "aria-modal": true | undefined;
  readonly tabIndex: -1;
  readonly onClick: (event: Event) => void;
  readonly onKeyDown: (event: KeyboardEvent) => void;
}

interface InputProps {
  readonly id: string;
  readonly "data-cmdkey-part": "input";
  readonly "data-cmdkey-surface": CmdKeySurface;
  readonly "data-cmdkey-frame": string;
  readonly role: "combobox";
  readonly type: "text";
  readonly autoComplete: "off";
  readonly autoCorrect: "off";
  readonly spellCheck: false;
  readonly "aria-label": string;
  readonly "aria-autocomplete": "list";
  readonly "aria-expanded": boolean;
  readonly "aria-controls": string;
  readonly "aria-activedescendant": string | undefined;
  readonly value: string;
  readonly onInput: (event: Event) => void;
  readonly onCompositionStart: (event: Event) => void;
  readonly onCompositionEnd: (event: Event) => void;
  readonly onKeyDown: (event: KeyboardEvent) => void;
}

interface ListProps {
  readonly id: string;
  readonly "data-cmdkey-part": "list";
  readonly role: "listbox";
  readonly "aria-label": string;
  readonly "aria-busy": boolean;
  readonly "data-loading": string;
  readonly "aria-multiselectable": true | undefined;
}

interface ItemProps {
  readonly id: string;
  readonly role: "option";
  readonly "data-cmdkey-part": "item";
  readonly "data-cmdkey-id": CandidateId;
  readonly "data-cmdkey-surface": CmdKeySurface;
  readonly "data-cmdkey-frame": string;
  readonly "data-state": "active" | "inactive";
  readonly "data-disabled": string;
  readonly "aria-disabled": true | undefined;
  readonly "aria-description": string | undefined;
  readonly "aria-selected": boolean | undefined;
  readonly "aria-posinset": number | undefined;
  readonly "aria-setsize": number | undefined;
  readonly onClick: (event: Event) => void;
  readonly onPointerMove: (event: PointerEvent) => void;
  readonly onPointerDown: (event: PointerEvent) => void;
}

interface GroupProps {
  readonly id: string;
  readonly "data-cmdkey-part": "group";
  readonly role: "group";
  readonly "aria-label": string;
}

interface ActionsTriggerProps {
  readonly type: "button";
  readonly "data-cmdkey-part": "actions-trigger";
  readonly "aria-label": "Actions";
  readonly "aria-haspopup": "dialog";
  readonly "aria-expanded": boolean;
  readonly "aria-keyshortcuts": string | undefined;
  readonly onClick: (event: Event) => void;
}

interface ButtonProps {
  readonly type: "button";
  readonly "data-cmdkey-part": "close" | "back";
  readonly "aria-label": string;
  readonly onClick: (event: Event) => void;
}

interface FormProps {
  readonly "data-cmdkey-part": "form";
  readonly "aria-label": string;
  readonly "aria-busy": boolean;
  readonly onSubmit: (event: Event) => void;
}

interface FieldProps {
  readonly id: string;
  readonly name: string;
  readonly "data-cmdkey-part": "field";
  readonly type: "text" | "password" | "email" | "number" | "checkbox" | undefined;
  readonly "aria-label": string;
  readonly "aria-invalid": true | undefined;
  readonly "aria-describedby": string | undefined;
  readonly required: boolean | undefined;
  readonly value: CmdKeyFieldValue | undefined;
  readonly checked: boolean | undefined;
  readonly onInput: (event: Event) => void;
}

interface FieldErrorProps {
  readonly id: string;
  readonly "data-cmdkey-part": "field-error";
}

interface StatusProps {
  readonly "data-cmdkey-part": "status";
  readonly role: "status";
  readonly "aria-live": "polite";
  readonly "aria-atomic": true;
}

interface ConfirmationProps {
  readonly "data-cmdkey-part": "confirmation";
  readonly role: "alertdialog";
  readonly "aria-label": string;
  readonly "aria-modal": true | undefined;
  readonly tabIndex: -1;
}

export interface DomPropBindings {
  getDialogProps(snapshot?: CmdKeySnapshot): DialogProps;
  getInputProps(address?: Address, snapshot?: CmdKeySnapshot): InputProps;
  getListProps(address?: Address, snapshot?: CmdKeySnapshot): ListProps;
  getItemProps(id: CandidateId, address?: Address, snapshot?: CmdKeySnapshot): ItemProps;
  getGroupProps(label: string, address?: Address, snapshot?: CmdKeySnapshot): GroupProps;
  getActionsTriggerProps(snapshot?: CmdKeySnapshot): ActionsTriggerProps;
  getCloseProps(snapshot?: CmdKeySnapshot): ButtonProps;
  getBackProps(address?: Address, snapshot?: CmdKeySnapshot): ButtonProps;
  getFormProps(address?: Address, snapshot?: CmdKeySnapshot): FormProps;
  getFieldProps(fieldId: string, address?: Address, snapshot?: CmdKeySnapshot): FieldProps;
  getFieldErrorProps(
    fieldId: string,
    address?: Address,
    snapshot?: CmdKeySnapshot,
  ): FieldErrorProps;
  getStatusProps(snapshot?: CmdKeySnapshot): StatusProps;
  getConfirmationProps(snapshot?: CmdKeySnapshot): ConfirmationProps;
}

export interface DomElementBindings {
  bindDialog(element: HTMLElement): Cleanup;
  bindInput(element: HTMLInputElement, address?: Address): Cleanup;
  bindList(element: HTMLElement, address?: Address): Cleanup;
  registerItem(id: CandidateId, element: HTMLElement, address?: Address): Cleanup;
  bindForm(element: HTMLFormElement, address?: Address): Cleanup;
  bindField(fieldId: string, element: HTMLElement, address?: Address): Cleanup;
  bindStatus(element: HTMLElement): Cleanup;
  bindConfirmation(element: HTMLElement): Cleanup;
}

export interface CmdKeyDomController extends DomPropBindings, DomElementBindings {
  sync(snapshot?: CmdKeySnapshot): void;
  destroy(): void;
}
