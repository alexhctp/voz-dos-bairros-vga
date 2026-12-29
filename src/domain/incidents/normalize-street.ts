export const STREET_NORMALIZATION_RULE_VERSION = "street-norm-v1";

const STREET_PREFIX_PATTERN =
  /^(?:rua|r\.?|avenida|av\.?|travessa|tv\.?|alameda|al\.?|praca|pca\.?|rodovia|rod\.?|estrada|est\.?|largo|lg\.?|beco|viela)\s+/i;

/**
 * Normalizes a Brazilian street name deterministically for deduplication and search:
 * - removes diacritics (NFKD)
 * - lowercases
 * - strips punctuation (commas, periods, hyphens, slashes)
 * - collapses whitespace
 * - strips common thoroughfare prefixes (Rua, R., Av., Avenida, etc.)
 */
export function normalizeStreetName(input: string): string {
  const stripped = input
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[.,;:/\\\-_'"()[\]]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  const withoutPrefix = stripped.replace(STREET_PREFIX_PATTERN, "").trim();
  return withoutPrefix || stripped;
}
