/**
 * Escapes user supplied text before it is used inside a RegExp so a search
 * like "Dhaka (Kamalapur)" cannot break the query.
 */
export function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
}
