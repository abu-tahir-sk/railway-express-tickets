import type { BookingStatus, Role, SeatClass, TrainType } from "./types"

export const ROLE_LABELS: Record<Role, string> = {
  passenger: "Passenger",
  operator: "Operator",
  admin: "Admin",
}

export const SEAT_CLASS_LABELS: Record<SeatClass, string> = {
  ac: "AC",
  non_ac: "Non-AC",
  sleeper: "Sleeper",
}

export const TRAIN_TYPE_LABELS: Record<TrainType, string> = {
  intercity: "Intercity",
  express: "Express",
  mail: "Mail",
  local: "Local",
}

export const BOOKING_STATUS_LABELS: Record<BookingStatus, string> = {
  pending: "Pending",
  confirmed: "Confirmed",
  cancelled: "Cancelled",
  expired: "Expired",
}

export const PAYMENT_METHODS = [
  { value: "bkash", label: "bKash" },
  { value: "nagad", label: "Nagad" },
  { value: "card", label: "Card" },
  { value: "cash", label: "Cash" },
  { value: "mock", label: "Mock" },
] as const

const DHAKA_TZ = "Asia/Dhaka"

export function formatMoney(amount: number): string {
  return `৳${new Intl.NumberFormat("en-BD", { maximumFractionDigits: 0 }).format(amount)}`
}

export function formatDate(iso: string): string {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: DHAKA_TZ,
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date(iso))
}

export function formatTime(iso: string): string {
  return new Intl.DateTimeFormat("en-US", {
    timeZone: DHAKA_TZ,
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }).format(new Date(iso))
}

export function formatDateTime(iso: string): string {
  return `${formatDate(iso)}, ${formatTime(iso)}`
}

export function formatDuration(fromIso: string, toIso: string): string {
  const minutes = Math.max(0, Math.round((new Date(toIso).getTime() - new Date(fromIso).getTime()) / 60_000))
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  if (hours === 0) return `${rest}m`
  return rest === 0 ? `${hours}h` : `${hours}h ${rest}m`
}

export function todayDhaka(offsetDays = 0): string {
  const now = new Date()
  now.setUTCDate(now.getUTCDate() + offsetDays)
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: DHAKA_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now)
}

/** Converts an ISO timestamp into a value usable by <input type="datetime-local"> in Dhaka time. */
export function toDhakaInput(iso: string): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: DHAKA_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(new Date(iso))

  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? "00"
  const hour = get("hour") === "24" ? "00" : get("hour")
  return `${get("year")}-${get("month")}-${get("day")}T${hour}:${get("minute")}`
}

/** Parses a datetime-local value as Dhaka wall-clock time and returns an ISO string. */
export function dhakaInputToIso(value: string): string {
  return new Date(`${value}:00+06:00`).toISOString()
}

export function classLabel(value: SeatClass): string {
  return SEAT_CLASS_LABELS[value] ?? value
}

export function paymentMethodLabel(value?: string): string {
  return PAYMENT_METHODS.find((method) => method.value === value)?.label ?? value ?? "—"
}
