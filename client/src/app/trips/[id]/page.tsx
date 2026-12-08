import type { Metadata } from "next"

import { TripDetailView } from "./TripDetailView"

export const metadata: Metadata = {
  title: "Choose seats",
}

export default async function TripDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return <TripDetailView tripId={id} />
}
