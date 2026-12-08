import { Badge } from "@/components/ui"
import { BOOKING_STATUS_LABELS } from "@/lib/format"
import type { BookingStatus } from "@/lib/types"

const tones = {
  pending: "amber",
  confirmed: "green",
  cancelled: "red",
  expired: "slate",
} as const

export function BookingStatusBadge({ status }: { status: BookingStatus }) {
  return <Badge tone={tones[status]}>{BOOKING_STATUS_LABELS[status]}</Badge>
}
