import {
  type CmdKey,
  type CmdKeyCommandDefinition,
  type CmdKeySnapshot,
  createCmdKey,
} from "@cmdkey/core";
import {
  type CmdKeyDomController,
  createDomController,
  type DomControllerOptions,
} from "@cmdkey/dom";
import { isServer, type JSX } from "@solidjs/web";
import {
  type Accessor,
  createComponent,
  createContext,
  createEffect,
  createSignal,
  createUniqueId,
  onCleanup,
  onSettled,
  useContext,
} from "solid-js";

type AnyFlow = CmdKey<unknown, unknown>;

interface CommandContextValue {
  readonly flow: AnyFlow;
  readonly controller: CmdKeyDomController;
  readonly snapshot: Accessor<CmdKeySnapshot>;
}

export const CommandContext = createContext<CommandContextValue | null>(null);
export const SurfaceContext = createContext<"main" | "actions">("main");

export function useCommandContext(): CommandContextValue {
  const context = useContext(CommandContext);
  if (!context) throw new Error("CmdKey primitives must be inside Command.Root.");
  return context;
}

function createSnapshot(flow: AnyFlow): Accessor<CmdKeySnapshot> {
  const [snapshot, setSnapshot] = createSignal(
    isServer ? flow.getServerSnapshot() : flow.getSnapshot(),
  );

  onSettled(() => {
    if (isServer) return;
    const update = (): void => {
      setSnapshot(() => flow.getSnapshot());
    };
    const unsubscribe = flow.subscribe(update);
    update();
    return unsubscribe;
  });

  return snapshot;
}

function liveDomOptions(
  current: () => Omit<DomControllerOptions, "eventMode"> | undefined,
  id: string,
): DomControllerOptions {
  return {
    id,
    eventMode: "props",
    get scope() {
      return current()?.scope;
    },
    get label() {
      return current()?.label;
    },
    get searchLabel() {
      return current()?.searchLabel;
    },
    get actionsLabel() {
      return current()?.actionsLabel;
    },
    get backspaceToPop() {
      return current()?.backspaceToPop;
    },
    get openShortcut() {
      return current()?.openShortcut;
    },
    get actionShortcut() {
      return current()?.actionShortcut;
    },
    get shortcutPriority() {
      return current()?.shortcutPriority;
    },
    get restoreFocus() {
      return current()?.restoreFocus;
    },
    get announcementDelay() {
      return current()?.announcementDelay;
    },
    get onDiagnostic() {
      return current()?.onDiagnostic;
    },
  };
}

function createFlowBinding(
  flow: AnyFlow,
  domOptions: () => Omit<DomControllerOptions, "eventMode"> | undefined,
): CommandContextValue {
  const snapshot = createSnapshot(flow);
  const controllerId = domOptions()?.id ?? createUniqueId();
  const controller = createDomController(flow, liveDomOptions(domOptions, controllerId));
  const context: CommandContextValue = { flow, controller, snapshot };

  createEffect(
    () => snapshot(),
    (value) => {
      controller.sync(value);
    },
  );
  onCleanup(() => controller.destroy());

  return context;
}

function provideFlow(context: CommandContextValue, children: () => JSX.Element): JSX.Element {
  return createComponent(CommandContext, {
    value: context,
    get children() {
      return children();
    },
  });
}

interface RootPresentationProps {
  readonly children?: JSX.Element;
  readonly domOptions?: Omit<DomControllerOptions, "eventMode">;
}

export type ManagedRootProps<
  TContext = Record<string, never>,
  TData = unknown,
> = RootPresentationProps & {
  readonly commands: readonly CmdKeyCommandDefinition<TContext, TData>[];
  readonly flow?: never;
  readonly open?: boolean;
  readonly defaultOpen?: boolean;
  readonly onOpenChange?: (open: boolean) => void;
  readonly query?: string;
  readonly defaultQuery?: string;
  readonly onQueryChange?: (query: string) => void;
};

export interface AdvancedRootProps<TContext = unknown, TData = unknown>
  extends RootPresentationProps {
  readonly flow: CmdKey<TContext, TData>;
  readonly commands?: never;
  readonly open?: never;
  readonly defaultOpen?: never;
  readonly onOpenChange?: never;
  readonly query?: never;
  readonly defaultQuery?: never;
  readonly onQueryChange?: never;
}

export type RootProps<TContext = Record<string, never>, TData = unknown> =
  ManagedRootProps<TContext, TData> | AdvancedRootProps<TContext, TData>;

function ManagedRoot<TContext, TData>(props: ManagedRootProps<TContext, TData>): JSX.Element {
  let flow: CmdKey<TContext, TData>;
  flow = createCmdKey<TContext, TData>({
    commands: props.commands,
    initialOpen: props.open ?? props.defaultOpen,
    initialQuery: props.query ?? props.defaultQuery,
    controlledOpen: props.open !== undefined,
    controlledQuery: props.query !== undefined,
    onOpenChange(open) {
      props.onOpenChange?.(open);
    },
    onQueryChange(query, address) {
      if (address.surface === "actions") {
        flow.syncQuery(query, address);
        return;
      }
      props.onQueryChange?.(query);
    },
  });
  onCleanup(() => flow.destroy());

  const binding = createFlowBinding(flow as AnyFlow, () => props.domOptions);

  createEffect(
    () => props.open,
    (open) => {
      if (open !== undefined) flow.setOpen(open);
    },
  );
  createEffect(
    () => {
      const query = props.query;
      if (query === undefined) return undefined;
      return {
        query,
        frameId: binding.snapshot().mainFrame.id,
      };
    },
    (next) => {
      if (!next) return;
      flow.syncQuery(next.query, {
        surface: "main",
        frameId: next.frameId,
      });
    },
  );

  return provideFlow(binding, () => props.children);
}

function AdvancedRoot<TContext, TData>(props: AdvancedRootProps<TContext, TData>): JSX.Element {
  const binding = createFlowBinding(props.flow as AnyFlow, () => props.domOptions);
  return provideFlow(binding, () => props.children);
}

export function Root<TContext = Record<string, never>, TData = unknown>(
  props: RootProps<TContext, TData>,
): JSX.Element {
  if (props.flow) return AdvancedRoot(props as AdvancedRootProps<TContext, TData>);
  return ManagedRoot(props as ManagedRootProps<TContext, TData>);
}
