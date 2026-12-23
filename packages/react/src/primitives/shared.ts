import type { CmdKeySurface } from "@cmdkey/core";

export interface SurfaceProps {
  readonly surface?: CmdKeySurface;
}

export type BindingRef<Element> = (element: Element | null) => void;
export type BoundProps<Element, Props> = Props & { readonly ref: BindingRef<Element> };
