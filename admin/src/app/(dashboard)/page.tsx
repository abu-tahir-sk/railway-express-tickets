"use client"

import Link from "next/link"
import { useEffect, useState } from "react"
import {
  ArrowUpRight,
  Banknote,
  CalendarDays,
  Clock,
  MapPin,
  RefreshCw,
  Ticket,
  TrainFront,
  Users,
} from "lucide-react"

import { api, ApiError } from "@/lib/api"
import { useAuth } from "@/lib/auth-context"
import { formatDateTime, formatMoney } from "@/lib/format"
import type { DashboardStats } from "@/lib/types"
import { Alert, Badge, Button, Card, EmptyState, PageHeader, Spinner } from "@/components/ui"
import { BookingStatusBadge } from "@/components/badges"

const statusRows = [
  { key: "confirmed", label: "Confirmed", bar: "bg-emerald-500" },
  { key: "pending", label: "Pending", bar: "bg-amber-400" },
  { key: "cancelled", label: "Cancelled", bar: "bg-rose-500" },
  { key: "expired", label: "Expired", bar: "bg-slate-400" },
] as const

export default function DashboardPage() {
  const { user, logout } = useAuth()
  const isAdmin = user?.role === "admin"
  const [stats, setStats] = useState<DashboardStats | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    if (!user) return
    const controller = new AbortController()
    setLoading(true)
    setError("")

    api<DashboardStats>("/admin/stats", { signal: controller.signal })
      .then((response) => setStats(response.data))
      .catch((err: unknown) => {
        if (controller.signal.aborted) return
        if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
          logout()
          return
        }
        setError(err instanceof ApiError ? err.message : "Could not load dashboard stats")
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })

    return () => controller.abort()
  }, [user, logout, reloadKey])

  return (
    <div>
      <PageHeader
        eyebrow="Overview"
        title="Dashboard"
        description="Live operational snapshot of the booking platform."
        actions={
          <Button variant="outline" onClick={() => setReloadKey((key) => key + 1)}>
            <RefreshCw className="size-4" /> Refresh
          </Button>
        }
      />

      {error ? (
        <div className="mb-4">
          <Alert tone="error" title="Could not load the dashboard">
            {error}
          </Alert>
        </div>
      ) : null}

      {loading && !stats ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[0, 1, 2, 3].map((item) => (
            <div key={item} className="h-32 animate-pulse rounded-2xl bg-white shadow-card" />
          ))}
        </div>
      ) : stats ? (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-brand-800 via-brand-900 to-brand-950 p-5 text-white shadow-card">
              <div className="sidebar-grid absolute inset-0 opacity-60" aria-hidden="true" />
              <div className="relative">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold uppercase tracking-wider text-brand-200">Revenue</p>
                  <span className="grid size-9 place-items-center rounded-xl bg-white/10 text-sun-400">
                    <Banknote className="size-4.5" />
                  </span>
                </div>
                <p className="mt-4 text-3xl font-extrabold tracking-tight">{formatMoney(stats.revenue.total)}</p>
                <p className="mt-1 text-xs text-brand-300">Confirmed bookings only</p>
              </div>
            </div>

            <StatCard
              icon={<Ticket className="size-4.5" />}
              label="Confirmed bookings"
              value={String(stats.bookings.confirmed)}
              sub={`${stats.bookings.total} bookings in total`}
              href="/bookings"
            />
            <StatCard
              icon={<Users className="size-4.5" />}
              label="Registered users"
              value={String(stats.users.total)}
              sub={`${stats.users.passengers} passengers · ${stats.users.operators} operators · ${stats.users.admins} admins`}
              href={isAdmin ? "/users" : undefined}
            />
            <StatCard
              icon={<CalendarDays className="size-4.5" />}
              label="Active trips"
              value={String(stats.catalog.trips)}
              sub={`${stats.catalog.trains} trains · ${stats.catalog.stations} stations`}
              href="/trips"
            />
          </div>

          <div className="mt-4 grid gap-4 sm:grid-cols-3">
            <MiniStat
              icon={<Clock className="size-4" />}
              label="Pending payments"
              value={stats.bookings.pending}
              tone="text-amber-600"
            />
            <MiniStat
              icon={<TrainFront className="size-4" />}
              label="Active trains"
              value={stats.catalog.trains}
              tone="text-brand-700"
            />
            <MiniStat
              icon={<MapPin className="size-4" />}
              label="Active stations"
              value={stats.catalog.stations}
              tone="text-sky-600"
            />
          </div>

          <div className="mt-6 grid items-start gap-4 lg:grid-cols-[1.45fr_1fr]">
            <Card>
              <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
                <div>
                  <h2 className="text-sm font-bold text-slate-900">Recent bookings</h2>
                  <p className="text-xs text-slate-500">Latest five bookings across the network</p>
                </div>
                <Link
                  href="/bookings"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-brand-800 hover:text-brand-950"
                >
                  View all <ArrowUpRight className="size-3.5" />
                </Link>
              </div>

              {stats.recentBookings.length === 0 ? (
                <div className="p-5">
                  <EmptyState
                    icon={<Ticket className="size-6" />}
                    title="No bookings yet"
                    description="Bookings made in the passenger app will show up here."
                  />
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="table-base">
                    <thead className="table-head">
                      <tr>
                        <th>PNR</th>
                        <th>Passenger</th>
                        <th>Travel date</th>
                        <th>Amount</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {stats.recentBookings.map((booking) => (
                        <tr key={booking._id} className="table-row">
                          <td>
                            <span className="font-mono text-xs font-bold tracking-wider text-slate-900">
                              {booking.pnr}
                            </span>
                          </td>
                          <td>
                            <p className="font-medium text-slate-800">{booking.user?.name ?? "Unknown"}</p>
                            <p className="text-xs text-slate-500">{booking.user?.email ?? "—"}</p>
                          </td>
                          <td className="whitespace-nowrap text-xs text-slate-600">
                            {booking.trip?.departureAt ? formatDateTime(booking.trip.departureAt) : "—"}
                          </td>
                          <td className="whitespace-nowrap font-semibold text-slate-800">
                            {formatMoney(booking.totalFare)}
                          </td>
                          <td>
                            <BookingStatusBadge status={booking.status} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Card>

            <div className="space-y-4">
              <Card className="p-5">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-bold text-slate-900">Booking pipeline</h2>
                  <Badge tone="slate">{stats.bookings.total} total</Badge>
                </div>

                <div className="mt-4 space-y-3">
                  {statusRows.map((row) => {
                    const count = stats.bookings[row.key]
                    const percent = stats.bookings.total === 0 ? 0 : Math.round((count / stats.bookings.total) * 100)
                    return (
                      <div key={row.key}>
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-medium text-slate-600">{row.label}</span>
                          <span className="text-slate-500">
                            {count} · {percent}%
                          </span>
                        </div>
                        <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-100">
                          <div className={`h-full rounded-full ${row.bar}`} style={{ width: `${percent}%` }} />
                        </div>
                      </div>
                    )
                  })}
                </div>

                <div className="mt-5 border-t border-dashed border-slate-200 pt-4">
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Quick actions</p>
                  <div className="mt-2 grid gap-2">
                    {isAdmin ? (
                      <QuickLink href="/stations" icon={<MapPin className="size-4" />} label="Add a station" />
                    ) : null}
                    <QuickLink href="/trains" icon={<TrainFront className="size-4" />} label="Manage trains" />
                    <QuickLink href="/trips" icon={<CalendarDays className="size-4" />} label="Schedule a trip" />
                  </div>
                </div>
              </Card>
            </div>
          </div>
        </>
      ) : null}
    </div>
  )
}

function StatCard({
  icon,
  label,
  value,
  sub,
  href,
}: {
  icon: React.ReactNode
  label: string
  value: string
  sub: string
  href?: string
}) {
  const body = (
    <>
      <div className="flex items-center justify-between">
        <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">{label}</p>
        <span className="grid size-9 place-items-center rounded-xl bg-brand-50 text-brand-700">{icon}</span>
      </div>
      <p className="mt-4 text-3xl font-extrabold tracking-tight text-slate-900">{value}</p>
      <p className="mt-1 flex items-center gap-1 text-xs text-slate-500">
        {sub}
        {href ? <ArrowUpRight className="size-3 opacity-0 transition group-hover:opacity-100" /> : null}
      </p>
    </>
  )

  const className = "rounded-2xl border border-slate-200 bg-white p-5 shadow-card"

  if (!href) {
    return <div className={className}>{body}</div>
  }

  return (
    <Link
      href={href}
      className={`${className} group transition hover:-translate-y-0.5 hover:border-brand-300`}
    >
      {body}
    </Link>
  )
}

function MiniStat({
  icon,
  label,
  value,
  tone,
}: {
  icon: React.ReactNode
  label: string
  value: number
  tone: string
}) {
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-card">
      <span className={`grid size-9 place-items-center rounded-xl bg-slate-50 ${tone}`}>{icon}</span>
      <div>
        <p className="text-[11px] font-medium uppercase tracking-wider text-slate-400">{label}</p>
        <p className="text-lg font-extrabold text-slate-900">{value}</p>
      </div>
    </div>
  )
}

function QuickLink({ href, icon, label }: { href: string; icon: React.ReactNode; label: string }) {
  return (
    <Link
      href={href}
      className="flex items-center justify-between rounded-xl border border-slate-200 px-3 py-2 text-sm font-medium text-slate-600 transition hover:border-brand-300 hover:bg-brand-50 hover:text-brand-900"
    >
      <span className="flex items-center gap-2">
        {icon} {label}
      </span>
      <ArrowUpRight className="size-3.5" />
    </Link>
  )
}
