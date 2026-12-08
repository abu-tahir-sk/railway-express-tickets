import { Suspense } from "react"

import { TripsView } from "./TripsView"

export const metadata = {
  title: "Search trains",
}

function TripsFallback() {
  return (
    <div className="container-page py-10">
      <div className="h-24 animate-pulse rounded-2xl bg-white shadow-card" />
      <div className="mt-6 grid gap-4">
        {[0, 1, 2].map((item) => (
          <div key={item} className="h-56 animate-pulse rounded-2xl bg-white shadow-card" />
        ))}
      </div>
    </div>
  )
}

export default function TripsPage() {
  return (
    <Suspense fallback={<TripsFallback />}>
      <TripsView />
    </Suspense>
  )
}
