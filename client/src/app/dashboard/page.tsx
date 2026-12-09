"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { useCallback, useEffect, useState } from "react"
import { ArrowRight, CalendarDays, Mail, Phone, ShieldCheck, Ticket, TrainFront } from "lucide-react"

import { api, ApiError } from "@/lib/api"
import { useAuth } from "@/lib/auth-context"
import { formatDate, formatDateTime, formatMoney } from "@/lib/format"
import type { Booking, PaginationMeta } from "@/lib/types"
import { Alert, Badge, EmptyState, Spinner } from "@/components/ui"
import { BookingStatusBadge } from "@/components/BookingStatusBadge"
import { UserAvatar } from "@/components/UserAvatar"

const ADMIN_URL = process.env.NEXT_PUBLIC_ADMIN_URL ?? "http://localhost:3000/admin"

export default function DashboardPage() {
  const router = useRouter()
  const { user, ready, logout } = useAuth()

  const [bookings, setBookings] = useState<Booking[]>([])
  const [meta, setMeta] = useState<PaginationMeta | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")

  useEffect(() => {
    if (ready && !user) router.replace("/login?next=%2Fdashboard")
  }, [ready, user, router])

  const load = useCallback(
    async (signal?: AbortSignal) => {
      if (!user) return
      setLoading(true)
      setError("")

      try {
        const response = await api<Booking[]>("/bookings/my?limit=3", { signal })
        setBookings(response.data)
        setMeta(response.meta ?? null)
      } catch (err) {
        if (signal?.aborted) return
        if (err instanceof ApiError && err.status === 401) {
          void logout()
          router.replace("/login?next=%2Fdashboard")
          return
        }
        setError(err instanceof ApiError ? err.message : "Could not load your bookings")
      } finally {
        if (!signal?.aborted) setLoading(false)
      }
    },
    [user, logout, router],
  )

  useEffect(() => {
    const controller = new AbortController()
    void load(controller.signal)
    return () => controller.abort()
  }, [load])

  if (!ready || !user) {
    return (
      <div className="container-page py-16">
        <div className="mx-auto flex max-w-md flex-col items-center gap-3 text-slate-500">
          <Spinner />
          <p className="text-sm">Checking your session…</p>
        </div>
      </div>
    )
  }

  const firstName = user.name.trim().split(/\s+/)[0] || user.name

  return (
    <div className="container-page py-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-brand-700">Your account</p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">Dashboard</h1>
          <p className="mt-1 text-sm text-slate-500">Welcome back, {firstName}. Here is your travel overview.</p>
        </div>
        <Link
          href="/trips"
          className="inline-flex h-10 items-center gap-2 rounded-xl bg-brand-700 px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-800"
        >
          <TrainFront className="size-4" /> Book a trip
        </Link>
      </div>

      <div className="mt-6 grid gap-5 lg:grid-cols-[340px_1fr]">
        <aside className="space-y-5">
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card">
            <div className="flex items-center gap-4">
              <UserAvatar user={user} className="size-16 text-xl" />
              <div className="min-w-0">
                <h2 className="truncate text-lg font-extrabold tracking-tight text-slate-900">{user.name}</h2>
                <p className="truncate text-sm text-slate-500">{user.email}</p>
                <div className="mt-1.5">
                  <Badge tone={user.role === "admin" ? "purple" : "green"}>
                    {user.role === "admin" ? "Administrator" : "Passenger"}
                  </Badge>
                </div>
              </div>
            </div>

            <dl className="mt-5 space-y-3 border-t border-slate-100 pt-4">
              <div className="flex items-start gap-2.5">
                <Mail className="mt-0.5 size-4 shrink-0 text-slate-400" />
                <div className="min-w-0">
                  <dt className="text-xs font-medium text-slate-400">Email</dt>
                  <dd className="truncate text-sm font-medium text-slate-700">{user.email}</dd>
                </div>
              </div>

              {user.phone ? (
                <div className="flex items-start gap-2.5">
                  <Phone className="mt-0.5 size-4 shrink-0 text-slate-400" />
                  <div className="min-w-0">
                    <dt className="text-xs font-medium text-slate-400">Phone</dt>
                    <dd className="truncate text-sm font-medium text-slate-700">{user.phone}</dd>
                  </div>
                </div>
              ) : null}

              {user.createdAt ? (
                <div className="flex items-start gap-2.5">
                  <CalendarDays className="mt-0.5 size-4 shrink-0 text-slate-400" />
                  <div className="min-w-0">
                    <dt className="text-xs font-medium text-slate-400">Member since</dt>
                    <dd className="text-sm font-medium text-slate-700">{formatDate(user.createdAt)}</dd>
                  </div>
                </div>
              ) : null}
            </dl>

            {user.role === "admin" ? (
              <a
                href={ADMIN_URL}
                target="_blank"
                rel="noreferrer"
                className="mt-5 inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white text-sm font-semibold text-slate-700 shadow-sm transition hover:border-brand-300 hover:text-brand-800"
              >
                Open admin dashboard <ArrowRight className="size-4" />
              </a>
            ) : null}
          </section>

          <section className="rounded-2xl border border-brand-200 bg-brand-50 p-5">
            <p className="flex items-center gap-2 text-sm font-bold text-brand-900">
              <ShieldCheck className="size-4" /> Profile picture
            </p>
            <p className="mt-1.5 text-xs leading-relaxed text-brand-800/80">
              {user.image
                ? "Your profile picture is shown in the navbar and on this page."
                : "You do not have a profile picture yet, so a placeholder avatar is shown instead."}
            </p>
          </section>
        </aside>

        <div className="space-y-5">
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-extrabold tracking-tight text-slate-900">Recent bookings</h2>
                <p className="mt-0.5 text-sm text-slate-500">
                  {meta
                    ? `${meta.total} booking${meta.total === 1 ? "" : "s"} on this account`
                    : "Your latest tickets and trips"}
                </p>
              </div>
              <Link
                href="/bookings"
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-800 transition hover:text-brand-950"
              >
                View all <ArrowRight className="size-4" />
              </Link>
            </div>

            <div className="mt-4 space-y-3">
              {loading ? (
                <div className="grid place-items-center rounded-xl border border-slate-200 bg-white py-12">
                  <div className="flex flex-col items-center gap-2 text-slate-500">
                    <Spinner />
                    <p className="text-sm">Loading your bookings…</p>
                  </div>
                </div>
              ) : error ? (
                <Alert tone="error" title="Could not load bookings">
                  {error}
                </Alert>
              ) : bookings.length === 0 ? (
                <EmptyState
                  icon={<Ticket className="size-6" />}
                  title="No bookings yet"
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
                bookings.map((booking) => <RecentBooking key={booking._id} booking={booking} />)
              )}
            </div>
          </section>

          <section className="grid gap-3 sm:grid-cols-2">
            <Link
              href="/trips"
              className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-card transition hover:border-brand-200 hover:shadow-soft"
            >
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-700">
                <TrainFront className="size-5" />
              </span>
              <span>
                <span className="block text-sm font-bold text-slate-900">Search trains</span>
                <span className="block text-xs text-slate-500">Find your next journey</span>
              </span>
            </Link>
            <Link
              href="/bookings"
              className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-card transition hover:border-brand-200 hover:shadow-soft"
            >
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-700">
                <Ticket className="size-5" />
              </span>
              <span>
                <span className="block text-sm font-bold text-slate-900">My bookings</span>
                <span className="block text-xs text-slate-500">Tickets, payments and cancellations</span>
              </span>
            </Link>
          </section>
        </div>
      </div>
    </div>
  )
}

function RecentBooking({ booking }: { booking: Booking }) {
  return (
    <Link
      href={`/bookings/${booking._id}`}
      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 transition hover:border-brand-200 hover:shadow-soft"
    >
      <div className="min-w-0">
        <p className="font-mono text-xs font-bold tracking-wider text-slate-500">{booking.pnr}</p>
        <p className="mt-1 text-sm font-bold text-slate-900">
          {booking.trip.from.city}
          <span className="px-1.5 text-slate-300">→</span>
          {booking.trip.to.city}
        </p>
        <p className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-500">
          <CalendarDays className="size-3.5" /> {formatDateTime(booking.trip.departureAt)}
        </p>
      </div>
      <div className="flex items-center gap-3">
        <div className="text-right">
          <p className="text-sm font-extrabold text-brand-800">{formatMoney(booking.totalFare)}</p>
          <p className="text-xs text-slate-500">{booking.passengers.length} passenger(s)</p>
        </div>
        <BookingStatusBadge status={booking.status} />
      </div>
    </Link>
  )
}
