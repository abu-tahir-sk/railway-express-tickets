"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { useCallback, useEffect, useState } from "react"
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Clock,
  LogIn,
  Plus,
  Search,
  Ticket,
  TrainFront,
  Users,
} from "lucide-react"

import { api, ApiError, buildQuery } from "@/lib/api"
import { formatDateTime, formatMoney, formatTime } from "@/lib/format"
import { useAuth } from "@/lib/auth-context"
import type { Booking, BookingStatus, PaginationMeta } from "@/lib/types"
import { Alert, Badge, Button, EmptyState, Input, Spinner } from "@/components/ui"
import { BookingStatusBadge } from "@/components/BookingStatusBadge"
import { cn } from "@/lib/cn"

const tabs: { value: "" | BookingStatus; label: string }[] = [
  { value: "", label: "All" },
  { value: "pending", label: "Pending" },
  { value: "confirmed", label: "Confirmed" },
  { value: "cancelled", label: "Cancelled" },
  { value: "expired", label: "Expired" },
]

export default function BookingsPage() {
  const router = useRouter()
  const { user, token, ready, logout } = useAuth()

  const [status, setStatus] = useState<"" | BookingStatus>("")
  const [page, setPage] = useState(1)
  const [bookings, setBookings] = useState<Booking[]>([])
  const [meta, setMeta] = useState<PaginationMeta | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [reloadKey, setReloadKey] = useState(0)

  const [pnr, setPnr] = useState("")
  const [lookupError, setLookupError] = useState("")
  const [lookingUp, setLookingUp] = useState(false)

  useEffect(() => {
    if (ready && !user) {
      router.replace("/login?next=%2Fbookings")
    }
  }, [ready, user, router])

  const load = useCallback(
    async (signal?: AbortSignal) => {
      if (!token) return
      setLoading(true)
      setError("")

      try {
        const query = buildQuery({ status: status || undefined, page, limit: 6 })
        const response = await api<Booking[]>(`/bookings/my${query}`, { token, signal })
        setBookings(response.data)
        setMeta(response.meta ?? null)
      } catch (err) {
        if (signal?.aborted) return
        if (err instanceof ApiError && err.status === 401) {
          logout()
          router.replace("/login?next=%2Fbookings")
          return
        }
        setError(err instanceof ApiError ? err.message : "Could not load your bookings")
      } finally {
        if (!signal?.aborted) setLoading(false)
      }
    },
    [token, status, page, logout, router],
  )

  useEffect(() => {
    const controller = new AbortController()
    void load(controller.signal)
    return () => controller.abort()
  }, [load, reloadKey])

  async function handleLookup(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!token) return

    const value = pnr.trim().toUpperCase()
    if (!value) {
      setLookupError("Enter a PNR to look up a booking.")
      return
    }

    setLookingUp(true)
    setLookupError("")

    try {
      const response = await api<Booking>(`/bookings/pnr/${encodeURIComponent(value)}`, { token })
      router.push(`/bookings/${response.data._id}`)
    } catch (err) {
      setLookupError(err instanceof ApiError ? err.message : "Could not find that booking")
      setLookingUp(false)
    }
  }

  if (!ready || (!user && ready)) {
    return (
      <div className="container-page py-16">
        <div className="mx-auto flex max-w-md flex-col items-center gap-3 text-slate-500">
          <Spinner />
          <p className="text-sm">Checking your session…</p>
        </div>
      </div>
    )
  }

  return (
    <div className="container-page py-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-brand-700">Your travel</p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">My bookings</h1>
          <p className="mt-1 text-sm text-slate-500">
            Signed in as <span className="font-medium text-slate-700">{user?.email}</span>
          </p>
        </div>
        <Link
          href="/trips"
          className="inline-flex h-10 items-center gap-2 rounded-xl bg-brand-700 px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-800"
        >
          <Plus className="size-4" /> New booking
        </Link>
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-[1fr_340px]">
        <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-slate-200 bg-white p-1.5 shadow-card">
          {tabs.map((tab) => (
            <button
              key={tab.value || "all"}
              type="button"
              onClick={() => {
                setStatus(tab.value)
                setPage(1)
              }}
              className={cn(
                "rounded-lg px-3.5 py-2 text-sm font-semibold transition",
                status === tab.value ? "bg-brand-700 text-white shadow-sm" : "text-slate-600 hover:bg-slate-100",
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <form onSubmit={handleLookup} className="rounded-xl border border-slate-200 bg-white p-2 shadow-card">
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
              <Input
                value={pnr}
                onChange={(event) => setPnr(event.target.value)}
                placeholder="Find by PNR, e.g. REX123456"
                className="h-9 border-0 pl-9 shadow-none focus:ring-0"
                aria-label="PNR lookup"
              />
            </div>
            <Button type="submit" size="sm" loading={lookingUp}>
              Find
            </Button>
          </div>
          {lookupError ? <p className="px-2 pb-1 pt-1.5 text-xs font-medium text-rose-600">{lookupError}</p> : null}
        </form>
      </div>

      <div className="mt-5 space-y-4">
        {loading ? (
          <div className="grid place-items-center rounded-2xl border border-slate-200 bg-white py-20 shadow-card">
            <div className="flex flex-col items-center gap-3">
              <Spinner />
              <p className="text-sm text-slate-500">Loading your bookings…</p>
            </div>
          </div>
        ) : error ? (
          <Alert tone="error" title="Could not load bookings">
            {error}{" "}
            <button type="button" onClick={() => setReloadKey((key) => key + 1)} className="font-semibold underline">
              Try again
            </button>
          </Alert>
        ) : bookings.length === 0 ? (
          <EmptyState
            icon={<Ticket className="size-6" />}
            title={status ? `No ${status} bookings` : "No bookings yet"}
            description="Search for a train, select your seats and your first ticket will appear here."
            action={
              <Link
                href="/trips"
                className="inline-flex h-10 items-center gap-2 rounded-xl bg-brand-700 px-5 text-sm font-semibold text-white"
              >
                <TrainFront className="size-4" /> Find a train
              </Link>
            }
          />
        ) : (
          bookings.map((booking) => <BookingCard key={booking._id} booking={booking} />)
        )}
      </div>

      {meta && meta.totalPages > 1 ? (
        <div className="mt-6 flex items-center justify-center gap-3">
          <Button variant="outline" size="sm" disabled={meta.page <= 1} onClick={() => setPage(meta.page - 1)}>
            <ChevronLeft className="size-4" /> Previous
          </Button>
          <span className="text-sm text-slate-600">
            {meta.page} / {meta.totalPages}
          </span>
          <Button variant="outline" size="sm" disabled={meta.page >= meta.totalPages} onClick={() => setPage(meta.page + 1)}>
            Next <ChevronRight className="size-4" />
          </Button>
        </div>
      ) : null}
    </div>
  )
}

function BookingCard({ booking }: { booking: Booking }) {
  const trip = booking.trip

  return (
    <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card transition hover:border-brand-200 hover:shadow-soft">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="grid size-10 place-items-center rounded-xl bg-brand-50 text-brand-700">
            <Ticket className="size-5" />
          </span>
          <div>
            <p className="font-mono text-sm font-bold tracking-wider text-slate-900">{booking.pnr}</p>
            <p className="text-xs text-slate-500">Booked {formatDateTime(booking.createdAt)}</p>
          </div>
        </div>
        <BookingStatusBadge status={booking.status} />
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="flex items-center gap-2 text-base font-bold text-slate-900">
            {trip.from.city}
            <span className="text-slate-300">→</span>
            {trip.to.city}
          </p>
          <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
            <span className="flex items-center gap-1">
              <TrainFront className="size-3.5" /> {trip.train.name} ({trip.train.number})
            </span>
            <span className="flex items-center gap-1">
              <CalendarDays className="size-3.5" /> {formatDateTime(trip.departureAt)}
            </span>
          </p>
        </div>
        <div className="text-right">
          <p className="text-xs text-slate-500">{booking.passengers.length} passenger(s)</p>
          <p className="text-lg font-extrabold text-brand-800">{formatMoney(booking.totalFare)}</p>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-dashed border-slate-200 pt-4">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="blue">
            <Users className="size-3.5" /> {booking.seatNumbers.join(", ")}
          </Badge>
          {booking.status === "pending" && booking.expiresAt ? (
            <Badge tone="amber">
              <Clock className="size-3.5" /> Pay by {formatTime(booking.expiresAt)}
            </Badge>
          ) : null}
        </div>
        <Link
          href={`/bookings/${booking._id}`}
          className="text-sm font-semibold text-brand-800 transition hover:text-brand-950"
        >
          View details →
        </Link>
      </div>
    </article>
  )
}
