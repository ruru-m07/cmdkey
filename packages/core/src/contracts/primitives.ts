declare const candidateIdBrand: unique symbol;

/** Stable, collision-safe identity for one command candidate. */
export type CandidateId = string & { readonly [candidateIdBrand]: true };

export type CmdKeySurface = "main" | "actions";

export interface CmdKeySurfaceAddress {
  readonly surface: CmdKeySurface;
  readonly frameId: string;
}

export interface CmdKeyClock {
  now(): number;
}

export interface CmdKeyContextStore<TContext> {
  getSnapshot(): TContext;
  subscribe(listener: () => void): () => void;
}

export interface MutableCmdKeyContextStore<TContext> extends CmdKeyContextStore<TContext> {
  set(value: TContext): void;
}

export type CmdKeyAvailability = boolean | { readonly reason: string };

export interface CmdKeyKeybinding {
  readonly key: string;
  readonly mod?: boolean;
  readonly ctrl?: boolean;
  readonly meta?: boolean;
  readonly alt?: boolean;
  readonly shift?: boolean;
}

/** @deprecated Use {@link CmdKeySurface}. */
export type Surface = CmdKeySurface;
/** @deprecated Use {@link CmdKeySurfaceAddress}. */
export type SurfaceAddress = CmdKeySurfaceAddress;
/** @deprecated Use {@link CmdKeyClock}. */
export type Clock = CmdKeyClock;
/** @deprecated Use {@link CmdKeyContextStore}. */
export type ContextStore<TContext> = CmdKeyContextStore<TContext>;
/** @deprecated Use {@link MutableCmdKeyContextStore}. */
export type MutableContextStore<TContext> = MutableCmdKeyContextStore<TContext>;
/** @deprecated Use {@link CmdKeyAvailability}. */
export type Availability = CmdKeyAvailability;
/** @deprecated Use {@link CmdKeyKeybinding}. */
export type Keybinding = CmdKeyKeybinding;
