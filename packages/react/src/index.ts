"use client";

export type {
  CandidateId,
  CmdKey,
  CmdKeyActionDefinition,
  CmdKeyActionEvaluation,
  CmdKeyActionOutcome,
  CmdKeyActionRunInput,
  CmdKeyActionSnapshot,
  CmdKeyAvailability,
  CmdKeyCommandDefinition,
  CmdKeyConfirmationSnapshot,
  CmdKeyContextStore,
  CmdKeyDiagnosticEvent,
  CmdKeyExecutionResult,
  CmdKeyExecutionSnapshot,
  CmdKeyExtensionDefinition,
  CmdKeyFieldValue,
  CmdKeyFinalResultBatch,
  CmdKeyFormField,
  CmdKeyFormSnapshot,
  CmdKeyFormSubmitSnapshot,
  CmdKeyFormValues,
  CmdKeyFrameSnapshot,
  CmdKeyInvokeOptions,
  CmdKeyKeybinding,
  CmdKeyOptions,
  CmdKeyRendererDescriptor,
  CmdKeyResolvedItem,
  CmdKeyResultBatch,
  CmdKeyResultSource,
  CmdKeySearchRequest,
  CmdKeySnapshot,
  CmdKeySourceSnapshot,
  CmdKeySurface,
  CmdKeySurfaceAddress,
  CmdKeyViewDefinition,
  CmdKeyViewSnapshot,
  InferCmdKeyFormValues,
  TypedFormViewDefinition,
} from "@cmdkey/core";
export {
  createCmdKey,
  createDefinitions,
  defineAction,
  defineCommand,
  defineCommands,
  defineExtension,
  defineForm,
  defineSource,
  defineView,
} from "@cmdkey/core";
export type { DomControllerOptions } from "@cmdkey/dom";
export type { ElementBinding } from "./bindings.js";
export { useElementBinding } from "./bindings.js";
export type { AdvancedRootProps, ManagedRootProps, RootProps } from "./context.js";
export { Root } from "./context.js";
export { useCommandSelector, useCommandStore } from "./hooks.js";
export type { ElementProps } from "./merge-props.js";
export { composeRefs, mergeProps } from "./merge-props.js";
export * from "./primitives/index.js";
export type { PrimitiveRender } from "./render.js";
export {
  useActiveItem,
  useCmdKey,
  useCmdKeySelector,
  useCmdkey,
  useCommandFrame,
} from "./selectors.js";
