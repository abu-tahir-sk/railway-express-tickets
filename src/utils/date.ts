const DHAKA_OFFSET_MINUTES = 6 * 60

/**
 * Returns the UTC window [start, end) for a YYYY-MM-DD calendar day in
 * Bangladesh time (UTC+6). Trips are stored in UTC, so the API converts
 * a plain date into the correct range.
 */
export function dayRange(date: string): { start: Date; end: Date } {
  const [year, month, day] = date.split("-").map(Number)

  if (!year || !month || !day) {
    throw new Error(`Invalid date: ${date}`)
  }

  const start = new Date(Date.UTC(year, month - 1, day, 0, 0, 0, 0) - DHAKA_OFFSET_MINUTES * 60_000)
  const end = new Date(start.getTime() + 24 * 60 * 60_000)

  return { start, end }
}

/**
 * Parses a YYYY-MM-DD date as midnight in Dhaka time.
 */
export function parseDhakaDate(date: string): Date {
  return dayRange(date).start
}
