import type { BookingStatus, PaymentProvider, PaymentStatus, Role, SeatClass, TrainType } from "./types"

const IST_TZ = "Asia/Kolkata"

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

export const BOOKING_STATUS_LABELS: Record<BookingStatus, string> = {
  pending: "Pending",
  confirmed: "Confirmed",
  cancelled: "Cancelled",
  expired: "Expired",
}

export const TRAIN_TYPE_LABELS: Record<TrainType, string> = {
  intercity: "Intercity",
  express: "Express",
  mail: "Mail",
  local: "Local",
}

export const PAYMENT_METHODS = [
  { value: "upi", label: "UPI" },
  { value: "card", label: "Card" },
  { value: "netbanking", label: "Net banking" },
  { value: "wallet", label: "Wallet" },
  { value: "cash", label: "Pay at station" },
] as const

export const PAYMENT_PROVIDER_LABELS: Record<PaymentProvider, string> = {
  sslcommerz: "SSLCommerz",
  demo: "Demo gateway",
}

export const PAYMENT_STATUS_LABELS: Record<PaymentStatus, string> = {
  initiated: "Initiated",
  paid: "Paid",
  failed: "Failed",
  cancelled: "Cancelled",
  refunded: "Refunded",
}

export function classLabel(value: SeatClass): string {
  return SEAT_CLASS_LABELS[value] ?? value
}

export function paymentMethodLabel(value?: string): string {
  return PAYMENT_METHODS.find((method) => method.value === value)?.label ?? value ?? "—"
}

export function formatMoney(amount: number): string {
  return `₹${new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 }).format(amount)}`
}

export function formatDateTime(value: string | Date): string {
  const date = typeof value === "string" ? new Date(value) : value
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: IST_TZ,
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }).format(date)
}

export function formatTime(value: string | Date): string {
  const date = typeof value === "string" ? new Date(value) : value
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: IST_TZ,
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }).format(date)
}

export function formatDate(value: string | Date): string {
  const date = typeof value === "string" ? new Date(value) : value
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: IST_TZ,
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date)
}

export function durationBetween(start: string | Date, end: string | Date): string {
  const a = typeof start === "string" ? new Date(start) : start
  const b = typeof end === "string" ? new Date(end) : end
  const minutes = Math.max(0, Math.round((b.getTime() - a.getTime()) / 60000))
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  return rest === 0 ? `${hours}h` : `${hours}h ${rest}m`
}

export function formatDuration(start: string | Date, end: string | Date): string {
  return durationBetween(start, end)
}

export function todayIst(offsetDays = 0): string {
  const base = new Date()
  base.setUTCDate(base.getUTCDate() + offsetDays)
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: IST_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(base)
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? ""
  return `${get("year")}-${get("month")}-${get("day")}`
}

/** Converts an ISO timestamp into a value usable by <input type="datetime-local"> in IST. */
export function toIstInput(iso: string): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: IST_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(new Date(iso))
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? ""
  return `${get("year")}-${get("month")}-${get("day")}T${get("hour")}:${get("minute")}`
}

/** Parses a datetime-local value as IST wall-clock time and returns an ISO string. */
export function istInputToIso(value: string): string {
  const [datePart, timePart] = value.split("T")
  const [year, month, day] = (datePart ?? "").split("-").map(Number)
  const [hour, minute] = (timePart ?? "").split(":").map(Number)
  const utcGuess = Date.UTC(year, (month ?? 1) - 1, day, hour ?? 0, minute ?? 0)
  return new Date(utcGuess - 5.5 * 60 * 60 * 1000).toISOString()
}
