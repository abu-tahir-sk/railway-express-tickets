"use client"

import { useCallback, useEffect, useState } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { Ticket } from "lucide-react"

import { api, ApiError, buildQuery } from "@/lib/api"
import { useAuth } from "@/lib/auth-context"
import { BOOKING_STATUS_LABELS, formatDateTime, formatMoney } from "@/lib/format"
import type { Booking, BookingStatus, PaginationMeta, Train } from "@/lib/types"
import {
  Alert,
  Button,
  Card,
  EmptyState,
  PageHeader,
  Select,
  Spinner,
} from "@/components/ui"
import { BookingStatusBadge } from "@/components/badges"

export default function TrainTicketsPage() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const trainId = searchParams.get("trainId")
  const { user, logout } = useAuth()
  const isAdmin = user?.role === "admin"

  const [bookings, setBookings] = useState<Booking[]>([])
  const [meta, setMeta] = useState<PaginationMeta | null>(null)
  const [status, setStatus] = useState<"" | BookingStatus>("")
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(Boolean(trainId))
  const [error, setError] = useState("")

  const [allTrains, setAllTrains] = useState<Train[]>([])

  const handleAuthError = useCallback(
    (err: unknown): boolean => {
      if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
        logout()
        router.replace("/login")
        return true
      }
      return false
    },
    [logout, router],
  )

  const load = useCallback(
    async (signal?: AbortSignal) => {
      if (!user) return
      setLoading(true)
      setError("")

      try {
        const params: Record<string, string | number | undefined> = { page, limit: 15 }
        if (trainId) params.trainId = trainId
        if (status) params.status = status

        const response = await api<Booking[]>(`/bookings${buildQuery(params)}`, { signal })
        setBookings(response.data)
        setMeta(response.meta ?? null)
      } catch (err) {
        if (signal?.aborted) return
        if (handleAuthError(err)) return
        setError(err instanceof ApiError ? err.message : "Could not load tickets")
      } finally {
        if (!signal?.aborted) setLoading(false)
      }
    },
    [user, trainId, status, page, handleAuthError],
  )

  useEffect(() => {
    const controller = new AbortController()
    void load(controller.signal)
    return () => controller.abort()
  }, [load])

  useEffect(() => {
    if (!user) return
    let active = true
    api<Train[]>("/trains?limit=100")
      .then((response) => {
        if (active) setAllTrains(response.data)
      })
      .catch((err: unknown) => {
        if (active) handleAuthError(err)
      })
    return () => {
      active = false
    }
  }, [user, handleAuthError])

  const train = allTrains.find((option) => option._id === trainId)

  function switchTrain(id: string) {
    setPage(1)
    const params = new URLSearchParams(searchParams)
    if (id) params.set("trainId", id)
    else params.delete("trainId")
    const query = params.toString()
    router.push(query ? `${window.location.pathname}?${query}` : window.location.pathname)
  }

  return (
    <div>
      <PageHeader
        eyebrow="Trains"
        title="Train tickets"
        description="Bookings issued on trips of the selected train."
      />

      {error ? (
        <div className="mb-4">
          <Alert tone="error" title="Could not load tickets">
            {error}
          </Alert>
        </div>
      ) : null}

      <Card className="mb-4">
        <div className="flex flex-wrap items-end gap-3 p-4">
          <div className="w-full sm:w-72">
            <label htmlFor="ticket-train" className="mb-1.5 block text-sm font-medium text-slate-700">
              Train
            </label>
            <Select id="ticket-train" value={trainId ?? ""} onChange={(event) => switchTrain(event.target.value)}>
              <option value="">All trains</option>
              {allTrains.map((option) => (
                <option key={option._id} value={option._id}>
                  {option.name} ({option.number})
                </option>
              ))}
            </Select>
          </div>
          <div className="w-full sm:w-48">
            <label htmlFor="ticket-status" className="mb-1.5 block text-sm font-medium text-slate-700">
              Status
            </label>
            <Select
              id="ticket-status"
              value={status}
              onChange={(event) => {
                setStatus(event.target.value as "" | BookingStatus)
                setPage(1)
              }}
            >
              <option value="">All statuses</option>
              {Object.entries(BOOKING_STATUS_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </Select>
          </div>
          <p className="ml-auto pb-2.5 text-xs text-slate-500">
            {loading ? "Loading…" : `${meta?.total ?? bookings.length} ticket${(meta?.total ?? bookings.length) === 1 ? "" : "s"}`}
          </p>
        </div>
      </Card>

      {train ? (
        <p className="mb-4 text-xs text-slate-500">
          {train.name} ({train.number}) ·{" "}
          {train.coaches.reduce((sum, coach) => sum + coach.seats, 0)} seats · {train.operator || "Indian Railways"}
        </p>
      ) : null}

      <Card>
        {loading ? (
          <div className="grid place-items-center py-16">
            <Spinner />
          </div>
        ) : bookings.length === 0 ? (
          <div className="p-5">
            <EmptyState
              icon={<Ticket className="size-6" />}
              title="No tickets found"
              description={
                trainId ? "No bookings were made on trips of this train yet." : "Pick a train to see its tickets."
              }
              action={trainId ? <Button variant="outline" onClick={() => switchTrain("")}>Show all trains</Button> : undefined}
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="table-base">
              <thead className="table-head">
                <tr>
                  <th>PNR</th>
                  <th>Passenger</th>
                  <th>Train</th>
                  <th>Route</th>
                  <th>Seats</th>
                  <th>Amount</th>
                  <th>Status</th>
                  <th>Booked</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {bookings.map((booking) => (
                  <tr key={booking._id} className="table-row">
                    <td>
                      <span className="font-mono text-xs font-bold tracking-wider text-slate-900">
                        {booking.pnr}
                      </span>
                    </td>
                    <td>
                      <p className="font-medium text-slate-800">{booking.passengers[0]?.name ?? "—"}</p>
                      {booking.passengers.length > 1 ? (
                        <p className="text-[11px] text-slate-500">
                          +{booking.passengers.length - 1} more
                        </p>
                      ) : null}
                    </td>
                    <td>
                      <p className="font-medium text-slate-800">{booking.trip.train.name}</p>
                      <p className="font-mono text-xs text-slate-500">#{booking.trip.train.number}</p>
                    </td>
                    <td className="whitespace-nowrap">
                      <p className="font-medium text-slate-800">
                        {booking.trip.from.code} <span className="text-slate-300">→</span> {booking.trip.to.code}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {formatDateTime(booking.trip.departureAt)}
                      </p>
                    </td>
                    <td className="max-w-[10rem]">
                      <span className="text-xs text-slate-600">{booking.seatNumbers.join(", ")}</span>
                    </td>
                    <td className="whitespace-nowrap font-semibold text-slate-800">
                      {formatMoney(booking.totalFare)}
                    </td>
                    <td>
                      <BookingStatusBadge status={booking.status} />
                    </td>
                    <td className="whitespace-nowrap text-xs text-slate-500">
                      {formatDateTime(booking.createdAt)}
                    </td>
                    <td>
                      <div className="flex items-center justify-end gap-1">
                        {isAdmin ? (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => router.push(`/bookings?pnr=${booking.pnr}`)}
                          >
                            View
                          </Button>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {meta && meta.totalPages > 1 ? (
          <div className="flex items-center justify-between gap-3 border-t border-slate-200 px-4 py-3">
            <p className="text-xs text-slate-500">
              Page {meta.page} of {meta.totalPages}
            </p>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={meta.page <= 1}
                onClick={() => setPage((value) => Math.max(1, value - 1))}
              >
                Previous
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={meta.page >= meta.totalPages}
                onClick={() => setPage((value) => value + 1)}
              >
                Next
              </Button>
            </div>
          </div>
        ) : null}
      </Card>
    </div>
  )
}