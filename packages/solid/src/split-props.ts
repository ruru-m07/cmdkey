import { omit } from "solid-js";

/**
 * Solid 2 removed `splitProps`. Local keys stay live by reading through the
 * source props object; `omit` forwards everything else without copying it.
 */
export function splitProps<T extends object, const K extends readonly (keyof T)[]>(
  props: T,
  keys: K,
): [Pick<T, K[number]>, Omit<T, K[number]>] {
  const local = {} as Pick<T, K[number]>;
  for (const key of keys) {
    Object.defineProperty(local, key, {
      enumerable: true,
      configurable: true,
      get() {
        return props[key];
      },
    });
  }

  const rest = omit(
    props as Record<string, unknown>,
    ...(keys as unknown as [string, ...string[]]),
  );
  return [local, rest as unknown as Omit<T, K[number]>];
}
