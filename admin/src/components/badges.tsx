import { Badge } from "@/components/ui"
import { BOOKING_STATUS_LABELS, ROLE_LABELS, TRAIN_TYPE_LABELS } from "@/lib/format"
import type { BookingStatus, Role, TrainType, TripStatus } from "@/lib/types"

const bookingTones = {
  pending: "amber",
  confirmed: "green",
  cancelled: "red",
  expired: "slate",
} as const

export function BookingStatusBadge({ status }: { status: BookingStatus }) {
  return <Badge tone={bookingTones[status]}>{BOOKING_STATUS_LABELS[status]}</Badge>
}

const roleTones = {
  passenger: "blue",
  operator: "amber",
  admin: "purple",
} as const

export function RoleBadge({ role }: { role: Role }) {
  return <Badge tone={roleTones[role] ?? "slate"}>{ROLE_LABELS[role] ?? role}</Badge>
}

const tripTones = {
  scheduled: "blue",
  departed: "amber",
  completed: "green",
  cancelled: "red",
} as const

export function TripStatusBadge({ status }: { status: TripStatus }) {
  return <Badge tone={tripTones[status]}>{status}</Badge>
}

export function TrainTypeBadge({ type }: { type: TrainType }) {
  return <Badge tone="slate">{TRAIN_TYPE_LABELS[type]}</Badge>
}
