export interface SelectionCache<T> {
  ready: boolean;
  value: T | undefined;
}

/**
 * Returns the previous selection when `Object.is` or `isEqual` says it is unchanged.
 *
 * `ready` distinguishes a cached `undefined` from an empty cache. Without it, an
 * equality function that treats `undefined` as equal to the first value would
 * keep returning the empty cache.
 */
export function readSelection<T>(
  cache: SelectionCache<T>,
  next: T,
  isEqual?: (left: T, right: T) => boolean,
): T {
  if (cache.ready && (Object.is(cache.value, next) || isEqual?.(cache.value as T, next))) {
    return cache.value as T;
  }
  cache.ready = true;
  cache.value = next;
  return next;
}
