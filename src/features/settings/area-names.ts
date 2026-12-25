import type { TaxonRow } from "@/features/places/types"

// The server's limits for a neighborhood's other names.
export const MAX_OTHER_NAMES = 20
export const MAX_OTHER_NAME_LENGTH = 60

/** "Adey Abeba, አደይ አበባ" -> each name once, split on Latin or Amharic commas. */
export function parseOtherNames(text: string): string[] {
  const seen = new Set<string>()
  return text
    .split(/[,،፣\n]/)
    .map((name) => name.trim())
    .filter((name) => {
      const key = name.toLowerCase()
      if (!name || seen.has(key)) return false
      seen.add(key)
      return true
    })
}

// Close to how the server compares area names: spacing, punctuation, doubled
// letters and z/s don't count. The server also folds Amharic sound-alikes.
const nameKey = (name: string) =>
  name
    .toLowerCase()
    .replace(/[^a-z0-9\u1200-\u135f]/g, "")
    .replace(/z/g, "s")
    .replace(/(.)\1+/g, "$1")

/**
 * What's wrong with these other names, in words for the editor, or null. A
 * name that already means another neighborhood would send new places to
 * whichever of the two comes first, so it's refused.
 */
export function otherNamesProblem(
  names: string[],
  row: TaxonRow,
  all: TaxonRow[]
): string | null {
  if (names.length > MAX_OTHER_NAMES)
    return `That's ${names.length} names. The most is ${MAX_OTHER_NAMES}.`
  for (const name of names) {
    if (name.length > MAX_OTHER_NAME_LENGTH)
      return `“${name.slice(0, 30)}…” is too long. The most is ${MAX_OTHER_NAME_LENGTH} letters.`
    const key = nameKey(name)
    if (!key) return `“${name}” has no letters or numbers in it.`
    const other = all.find(
      (area) =>
        area.id !== row.id &&
        [area.name, ...(area.aliases ?? [])].some((n) => nameKey(n) === key)
    )
    if (other) return `“${name}” already means ${other.name}.`
  }
  return null
}
