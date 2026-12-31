// A frozen copy of the v1 matcher, from before the prepared fast path.
// The fast path must return exactly what this returns.
import type { MatchableItem, MatchResult } from "../src/ranking-types.js";

export function normalizeQueryV1(input: string): string {
  return input.normalize("NFKC").trim().replace(/\s+/gu, " ").toLowerCase();
}

function words(input: string): string[] {
  return input.split(/[^\p{L}\p{N}]+/u).filter(Boolean);
}

function ratio(numerator: number, denominator: number): number {
  return Math.floor((numerator * 100) / Math.max(1, denominator));
}

function prefixQuality(query: string, text: string): number {
  return 900 + ratio(Array.from(query).length, Array.from(text).length);
}

function fuzzyQuality(query: string, text: string): number | null {
  const needle = Array.from(query);
  const haystack = Array.from(text);
  let cursor = 0;
  let first = -1;
  let last = -1;
  for (const character of needle) {
    const at = haystack.indexOf(character, cursor);
    if (at < 0) return null;
    if (first === -1) first = at;
    last = at;
    cursor = at + 1;
  }
  if (first < 0) return 0;
  const compactness = ratio(needle.length, last - first + 1);
  const coverage = ratio(needle.length, haystack.length);
  const start = ratio(haystack.length - first, haystack.length);
  return compactness * 6 + coverage * 3 + start;
}

function tokenPrefixMatch(query: string, title: string): boolean {
  const queryWords = words(query);
  const titleWords = words(title);
  if (queryWords.length === 0) return false;
  let cursor = 0;
  for (const word of queryWords) {
    const index = titleWords.findIndex(
      (candidate, at) => at >= cursor && candidate.startsWith(word),
    );
    if (index < 0) return false;
    cursor = index + 1;
  }
  return true;
}

/** The fixed v1 tiers and 100-point quality bands are part of the ranking contract. */
export function referenceMatchItem(rawQuery: string, item: MatchableItem): MatchResult | null {
  const query = normalizeQueryV1(rawQuery);
  if (!query) return { tier: 0, quality: 0 };
  const title = normalizeQueryV1(item.title);
  const aliases = item.aliases?.map(normalizeQueryV1) ?? [];
  if (aliases.includes(query)) return { tier: 0, quality: 1_000 };
  const aliasPrefixes = aliases.filter((alias) => alias.startsWith(query));
  if (aliasPrefixes.length > 0) {
    return {
      tier: 1,
      quality: Math.max(...aliasPrefixes.map((alias) => prefixQuality(query, alias))),
    };
  }
  if (title === query) return { tier: 2, quality: 1_000 };
  if (title.startsWith(query)) return { tier: 3, quality: prefixQuality(query, title) };
  const acronym = words(title)
    .map((word) => Array.from(word)[0] ?? "")
    .join("");
  if (acronym.startsWith(query))
    return { tier: 3, quality: 850 + ratio(query.length, acronym.length) };
  if (tokenPrefixMatch(query, title)) {
    return { tier: 3, quality: 800 + ratio(Array.from(query).length, Array.from(title).length) };
  }
  const titleQuality = fuzzyQuality(query, title);
  if (titleQuality !== null) return { tier: 4, quality: titleQuality };
  const metadata = [...(item.keywords ?? []), item.subtitle ?? ""].map(normalizeQueryV1);
  if (metadata.includes(query)) return { tier: 5, quality: 1_000 };
  const metadataPrefixes = metadata.filter((text) => text.startsWith(query));
  if (metadataPrefixes.length > 0) {
    return {
      tier: 5,
      quality: Math.max(...metadataPrefixes.map((text) => prefixQuality(query, text))),
    };
  }
  const metadataMatches = metadata
    .map((text) => fuzzyQuality(query, text))
    .filter((quality): quality is number => quality !== null);
  if (metadataMatches.length > 0) return { tier: 6, quality: Math.max(...metadataMatches) };
  return null;
}
