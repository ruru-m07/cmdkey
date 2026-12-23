import type { CmdKey, CmdKeyOptions } from "./contracts/flow.js";
import { createCmdKeyRuntime } from "./runtime/create-runtime.js";

/**
 * Creates an isolated CmdKey state machine.
 *
 * Construction is render- and SSR-safe: external subscriptions are activated only when the
 * returned instance is subscribed to or explicitly opened.
 */
export function createCmdKey<TContext = Record<string, never>, TData = unknown>(
  options: CmdKeyOptions<TContext, TData> = {},
): CmdKey<TContext, TData> {
  return createCmdKeyRuntime(options);
}
