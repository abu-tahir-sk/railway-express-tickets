import { Suspense } from "react"

import { SearchView } from "./SearchView"

export const metadata = {
  title: "Plan your journey",
  description: "Choose stations and a travel date to start planning a train journey.",
}

function SearchFallback() {
  return (
    <div className="container-page py-10">
      <div className="h-28 animate-pulse rounded-2xl bg-white shadow-card" />
      <div className="mt-6 h-64 animate-pulse rounded-2xl bg-white shadow-card" />
    </div>
  )
}

export default function SearchPage() {
  return (
    <Suspense fallback={<SearchFallback />}>
      <SearchView />
    </Suspense>
  )
}
