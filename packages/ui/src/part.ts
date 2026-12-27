import { mergeProps } from "@base-ui/react/merge-props";
import { useRender } from "@base-ui/react/use-render";
import type { ElementType, ReactElement, Ref } from "react";

/**
 * Props every part accepts: the element's own props, `className`, and `render`
 * to swap the element or compose another component (the Base UI convention).
 * An explicit `className` replaces the theme's `classNames` entry for that part.
 */
export type PartProps<Tag extends ElementType, State = Record<string, never>> = Omit<
  useRender.ComponentProps<Tag, State>,
  "children"
> & { readonly children?: React.ReactNode };

export const SR_ONLY = {
  position: "absolute",
  width: 1,
  height: 1,
  margin: -1,
  padding: 0,
  overflow: "hidden",
  clip: "rect(0 0 0 0)",
  whiteSpace: "nowrap",
  border: 0,
} as const;

interface SlotOptions<State extends Record<string, unknown>> {
  readonly tag: keyof React.JSX.IntrinsicElements;
  /** Becomes `data-slot`, the stable hook for CSS and tests. */
  readonly slot: string;
  /** The part's own `className` prop. Wins over `fallback`. */
  readonly className: string | undefined;
  /** The theme's entry from `classNames`. */
  readonly fallback: string | undefined;
  readonly render: useRender.RenderProp<State> | undefined;
  readonly ref?: Ref<never> | undefined;
  readonly state?: State;
  /** Props the part supplies. The caller's `rest` wins over them, and handlers are merged. */
  readonly props?: Record<string, unknown>;
  readonly rest: Record<string, unknown>;
}

/** Renders a part's element: tag, theme class, state attributes, merged props. */
export function useSlot<State extends Record<string, unknown> = Record<string, never>>(
  options: SlotOptions<State>,
): ReactElement {
  const { className: _ignored, ...rest } = options.rest;
  return useRender({
    defaultTagName: options.tag,
    render: options.render,
    ref: options.ref,
    state: options.state,
    props: mergeProps<"div">(
      { "data-slot": options.slot, className: options.className ?? options.fallback } as never,
      (options.props ?? {}) as never,
      rest as never,
    ) as Record<string, unknown>,
  });
}
