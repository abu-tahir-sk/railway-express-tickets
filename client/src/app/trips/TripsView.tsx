"use client"

import { useEffect, useState } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { ChevronLeft, ChevronRight, SearchX, SlidersHorizontal } from "lucide-react"

import { api, ApiError, buildQuery } from "@/lib/api"
import { formatDate } from "@/lib/format"
import type { PaginationMeta, SeatClass, Trip } from "@/lib/types"
import { Alert, Button, EmptyState, Spinner } from "@/components/ui"
import { SearchForm } from "@/components/SearchForm"
import { TripCard } from "@/components/TripCard"

export function TripsView() {
  const router = useRouter()
  const searchParams = useSearchParams()

  const from = searchParams.get("from") ?? ""
  const to = searchParams.get("to") ?? ""
  const date = searchParams.get("date") ?? ""
  const seatClass = (searchParams.get("class") ?? "") as SeatClass | ""
  const page = Math.max(1, Number(searchParams.get("page")) || 1)

  const [trips, setTrips] = useState<Trip[]>([])
  const [meta, setMeta] = useState<PaginationMeta | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    setLoading(true)
    setError("")

    const query = buildQuery({
      from: from || undefined,
      to: to || undefined,
      date: date || undefined,
      class: seatClass || undefined,
      page,
      limit: 8,
    })

    api<Trip[]>(`/trips${query}`, { signal: controller.signal })
      .then((response) => {
        setTrips(response.data)
        setMeta(response.meta ?? null)
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return
        setError(err instanceof ApiError ? err.message : "Could not load trips")
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })

    return () => controller.abort()
  }, [from, to, date, seatClass, page, reloadKey])

  function goToPage(nextPage: number) {
    const params = new URLSearchParams(searchParams.toString())
    params.set("page", String(nextPage))
    router.push(`/trips?${params.toString()}`)
  }

  const routeTitle =
    trips.length > 0
      ? `${trips[0].from.city} → ${trips[0].to.city}`
      : from && to
        ? `${from} → ${to}`
        : "All upcoming trips"

  return (
    <div className="container-page py-8">
      <div className="mb-6">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-brand-700">Search trains</p>
        <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">{routeTitle}</h1>
        <p className="mt-1 text-sm text-slate-500">
          {date ? `Departing ${formatDate(`${date}T00:00:00+06:00`)}` : "Showing upcoming departures"}
          {seatClass ? ` · ${seatClass === "non_ac" ? "Non-AC" : seatClass === "ac" ? "AC" : "Sleeper"} only` : ""}
        </p>
      </div>

      <SearchForm
        variant="compact"
        initial={{ from: from || undefined, to: to || undefined, date: date || undefined, seatClass }}
      />

      <div className="mt-6 flex items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-700">
          <SlidersHorizontal className="size-4 text-slate-400" />
          {loading ? "Searching…" : `${meta?.total ?? trips.length} trip${(meta?.total ?? trips.length) === 1 ? "" : "s"} found`}
        </h2>
        {meta && meta.totalPages > 1 ? (
          <p className="text-xs text-slate-500">
            Page {meta.page} of {meta.totalPages}
          </p>
        ) : null}
      </div>

      <div className="mt-4 space-y-4">
        {loading ? (
          <div className="grid place-items-center rounded-2xl border border-slate-200 bg-white py-20 shadow-card">
            <div className="flex flex-col items-center gap-3">
              <Spinner />
              <p className="text-sm text-slate-500">Checking live seat availability…</p>
            </div>
          </div>
        ) : error ? (
          <Alert tone="error" title="Could not load trips">
            {error}{" "}
            <button type="button" onClick={() => setReloadKey((key) => key + 1)} className="font-semibold underline">
              Try again
            </button>
          </Alert>
        ) : trips.length === 0 ? (
          <EmptyState
            icon={<SearchX className="size-6" />}
            title="No trips match this search"
            description="Try a different date or remove the class filter. Schedules are seeded for the next seven days."
            action={
              <Button variant="outline" onClick={() => router.push("/trips")}>
                Clear filters
              </Button>
            }
          />
        ) : (
          trips.map((trip) => <TripCard key={trip._id} trip={trip} highlightClass={seatClass} />)
        )}
      </div>

      {meta && meta.totalPages > 1 ? (
        <div className="mt-6 flex items-center justify-center gap-3">
          <Button variant="outline" size="sm" disabled={meta.page <= 1} onClick={() => goToPage(meta.page - 1)}>
            <ChevronLeft className="size-4" /> Previous
          </Button>
          <span className="text-sm text-slate-600">
            {meta.page} / {meta.totalPages}
          </span>
          <Button
            variant="outline"
            size="sm"
            disabled={meta.page >= meta.totalPages}
            onClick={() => goToPage(meta.page + 1)}
          >
            Next <ChevronRight className="size-4" />
          </Button>
        </div>
      ) : null}
    </div>
  )
}
