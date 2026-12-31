import { mergeProps } from "@base-ui/react/merge-props";
import { useRender } from "@base-ui/react/use-render";
import type { ElementType, ReactElement, Ref } from "react";

/**
 * Props every part accepts: the element's own props, `className`, and `render`
 * to swap the element or compose another component (the Base UI convention).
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
  readonly render: useRender.RenderProp<State> | undefined;
  readonly ref?: Ref<never> | Ref<never>[] | undefined;
  readonly state?: State;
  /** Props the part supplies. The caller's `rest` wins over them, and handlers are merged. */
  readonly props?: Record<string, unknown>;
  /** The caller's props, `className` included. */
  readonly rest: Record<string, unknown>;
}

/** Renders a part's element: tag, `data-slot`, state attributes, merged props. */
export function useSlot<State extends Record<string, unknown> = Record<string, never>>(
  options: SlotOptions<State>,
): ReactElement {
  return useRender({
    defaultTagName: options.tag,
    render: options.render,
    ref: options.ref,
    state: options.state,
    props: mergeProps<"div">(
      { "data-slot": options.slot } as never,
      (options.props ?? {}) as never,
      options.rest as never,
    ) as Record<string, unknown>,
  });
}
