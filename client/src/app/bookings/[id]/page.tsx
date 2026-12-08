import type { Metadata } from "next"

import { BookingDetailView } from "./BookingDetailView"

export const metadata: Metadata = {
  title: "Booking details",
}

export default async function BookingDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>
  searchParams: Promise<{ new?: string }>
}) {
  const { id } = await params
  const { new: isNew } = await searchParams
  return <BookingDetailView bookingId={id} isNew={isNew === "1"} />
}
