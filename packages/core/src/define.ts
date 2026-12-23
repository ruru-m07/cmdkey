import type {
  CmdKeyActionDefinition,
  CmdKeyActionOutcome,
  CmdKeyActionRunInput,
  CmdKeyCommandDefinition,
  CmdKeyExtensionDefinition,
  CmdKeyFormField,
  CmdKeyFormViewDefinition,
  CmdKeyResultSource,
  CmdKeyRunActionDefinition,
  CmdKeyViewDefinition,
} from "./contracts/definitions.js";

type DefaultContext = Record<string, never>;

type FormFieldValue<TField> = TField extends { readonly type: "checkbox" }
  ? boolean
  : TField extends { readonly type: "number" }
    ? number
    : TField extends { readonly type: "multi-select" }
      ? readonly string[]
      : TField extends { readonly type: "select" | "text" | "password" | "email" | "textarea" }
        ? string
        : never;

export type InferCmdKeyFormValues<
  TFields extends readonly { readonly id: string; readonly type: string }[],
> = Readonly<{
  [TField in TFields[number] as TField["id"]]: FormFieldValue<TField>;
}>;

type TypedFormSubmit<
  TContext,
  TData,
  TFields extends readonly CmdKeyFormField<TContext, TData>[],
> = Omit<CmdKeyRunActionDefinition<TContext, TData>, "run"> & {
  readonly run: (
    input: Omit<CmdKeyActionRunInput<TContext, TData>, "values"> & {
      readonly values: InferCmdKeyFormValues<TFields>;
    },
  ) =>
    | void
    | CmdKeyActionOutcome<TContext, TData>
    // biome-ignore lint/suspicious/noConfusingVoidType: Async action handlers intentionally support Promise<void>.
    | Promise<void | CmdKeyActionOutcome<TContext, TData>>;
};

export type TypedFormViewDefinition<
  TContext,
  TData,
  TFields extends readonly CmdKeyFormField<TContext, TData>[],
> = Omit<CmdKeyFormViewDefinition<TContext, TData>, "fields" | "submit"> & {
  readonly fields: TFields;
  readonly submit: TypedFormSubmit<TContext, TData, TFields>;
};

export function createDefinitions<TContext = DefaultContext, TData = unknown>() {
  return {
    command<const TCommand extends CmdKeyCommandDefinition<TContext, TData>>(command: TCommand) {
      return command;
    },
    commands<const TCommands extends readonly CmdKeyCommandDefinition<TContext, TData>[]>(
      commands: TCommands,
    ) {
      return commands;
    },
    action<const TAction extends CmdKeyActionDefinition<TContext, TData>>(action: TAction) {
      return action;
    },
    source<const TSource extends CmdKeyResultSource<TContext, TData>>(source: TSource) {
      return source;
    },
    extension<const TExtension extends CmdKeyExtensionDefinition<TContext, TData>>(
      extension: TExtension,
    ) {
      return extension;
    },
    view<const TView extends CmdKeyViewDefinition<TContext, TData>>(view: TView) {
      return view;
    },
    form<const TFields extends readonly CmdKeyFormField<TContext, TData>[]>(
      view: TypedFormViewDefinition<TContext, TData, TFields>,
    ): CmdKeyFormViewDefinition<TContext, TData> & { readonly fields: TFields } {
      return view as CmdKeyFormViewDefinition<TContext, TData> & { readonly fields: TFields };
    },
  };
}

export function defineCommand<
  TContext = DefaultContext,
  TData = unknown,
  const TCommand extends CmdKeyCommandDefinition<TContext, TData> = CmdKeyCommandDefinition<
    TContext,
    TData
  >,
>(command: TCommand): TCommand {
  return command;
}

export function defineCommands<
  TContext = DefaultContext,
  TData = unknown,
  const TCommands extends readonly CmdKeyCommandDefinition<
    TContext,
    TData
  >[] = readonly CmdKeyCommandDefinition<TContext, TData>[],
>(commands: TCommands): TCommands {
  return commands;
}

export function defineAction<
  TContext = DefaultContext,
  TData = unknown,
  const TAction extends CmdKeyActionDefinition<TContext, TData> = CmdKeyActionDefinition<
    TContext,
    TData
  >,
>(action: TAction): TAction {
  return action;
}

export function defineSource<
  TContext = DefaultContext,
  TData = unknown,
  const TSource extends CmdKeyResultSource<TContext, TData> = CmdKeyResultSource<TContext, TData>,
>(source: TSource): TSource {
  return source;
}

export function defineExtension<
  TContext = DefaultContext,
  TData = unknown,
  const TExtension extends CmdKeyExtensionDefinition<TContext, TData> = CmdKeyExtensionDefinition<
    TContext,
    TData
  >,
>(extension: TExtension): TExtension {
  return extension;
}

export function defineView<
  TContext = DefaultContext,
  TData = unknown,
  const TView extends CmdKeyViewDefinition<TContext, TData> = CmdKeyViewDefinition<TContext, TData>,
>(view: TView): TView {
  return view;
}

export function defineForm<
  TContext = DefaultContext,
  TData = unknown,
  const TFields extends readonly CmdKeyFormField<TContext, TData>[] = readonly CmdKeyFormField<
    TContext,
    TData
  >[],
>(
  view: TypedFormViewDefinition<TContext, TData, TFields>,
): CmdKeyFormViewDefinition<TContext, TData> & { readonly fields: TFields } {
  return view as CmdKeyFormViewDefinition<TContext, TData> & { readonly fields: TFields };
}
