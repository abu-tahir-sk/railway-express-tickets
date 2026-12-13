"use client"

import { useCallback, useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { ChevronLeft, ChevronRight, Eye, RefreshCw, Search, Ticket, XCircle } from "lucide-react"

import { api, ApiError, buildQuery } from "@/lib/api"
import { useAuth } from "@/lib/auth-context"
import {
  BOOKING_STATUS_LABELS,
  classLabel,
  formatDateTime,
  formatMoney,
  paymentMethodLabel,
} from "@/lib/format"
import type { Booking, BookingStatus, PaginationMeta } from "@/lib/types"
import {
  Alert,
  Badge,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  Input,
  Modal,
  PageHeader,
  Select,
  Spinner,
} from "@/components/ui"
import { BookingStatusBadge } from "@/components/badges"

export default function BookingsPage() {
  const router = useRouter()
  const { user, logout } = useAuth()
  const isAdmin = user?.role === "admin"

  const [bookings, setBookings] = useState<Booking[]>([])
  const [meta, setMeta] = useState<PaginationMeta | null>(null)
  const [status, setStatus] = useState<"" | BookingStatus>("")
  const [pnr, setPnr] = useState("")
  const [appliedPnr, setAppliedPnr] = useState("")
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [success, setSuccess] = useState("")
  const [reloadKey, setReloadKey] = useState(0)

  const [detail, setDetail] = useState<Booking | null>(null)
  const [cancelling, setCancelling] = useState<Booking | null>(null)
  const [cancelLoading, setCancelLoading] = useState(false)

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
        const response = await api<Booking[]>(
          `/bookings${buildQuery({ status: status || undefined, pnr: appliedPnr || undefined, page, limit: 15 })}`,
          { signal },
        )
        setBookings(response.data)
        setMeta(response.meta ?? null)
      } catch (err) {
        if (signal?.aborted) return
        if (handleAuthError(err)) return
        setError(err instanceof ApiError ? err.message : "Could not load bookings")
      } finally {
        if (!signal?.aborted) setLoading(false)
      }
    },
    [user, status, appliedPnr, page, handleAuthError],
  )

  useEffect(() => {
    const controller = new AbortController()
    void load(controller.signal)
    return () => controller.abort()
  }, [load, reloadKey])

  async function handleCancel() {
    if (!user || !cancelling) return
    setCancelLoading(true)

    try {
      await api<Booking>(`/bookings/${cancelling._id}/cancel`, {
        method: "POST",
        body: { reason: "Cancelled by operator" },
      })
      setSuccess(`Booking ${cancelling.pnr} cancelled and seats released.`)
      setCancelling(null)
      setDetail(null)
      setReloadKey((key) => key + 1)
    } catch (err) {
      if (handleAuthError(err)) return
      setError(err instanceof ApiError ? err.message : "Could not cancel the booking")
      setCancelling(null)
    } finally {
      setCancelLoading(false)
    }
  }

  return (
    <div>
      <PageHeader
        eyebrow="Sales"
        title="Bookings"
        description="Every booking on the platform. Cancel a booking to release its seats immediately."
      />

      {success ? (
        <div className="mb-4">
          <Alert tone="success">{success}</Alert>
        </div>
      ) : null}
      {error ? (
        <div className="mb-4">
          <Alert tone="error" title="Could not load bookings">
            {error}
          </Alert>
        </div>
      ) : null}

      <Card className="mb-4">
        <form
          onSubmit={(event) => {
            event.preventDefault()
            setAppliedPnr(pnr.trim().toUpperCase())
            setPage(1)
          }}
          className="flex flex-wrap items-end gap-3 p-4"
        >
          <div className="w-full sm:w-52">
            <label htmlFor="booking-status" className="mb-1.5 block text-sm font-medium text-slate-700">
              Status
            </label>
            <Select
              id="booking-status"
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
          <div className="w-full sm:w-64">
            <label htmlFor="booking-pnr" className="mb-1.5 block text-sm font-medium text-slate-700">
              PNR
            </label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
              <Input
                id="booking-pnr"
                value={pnr}
                onChange={(event) => setPnr(event.target.value.toUpperCase())}
                placeholder="e.g. REX123456"
                className="pl-9"
              />
            </div>
          </div>
          <Button type="submit" variant="outline">
            <Search className="size-4" /> Apply
          </Button>
          <Button
            type="button"
            variant="ghost"
            onClick={() => {
              setStatus("")
              setPnr("")
              setAppliedPnr("")
              setPage(1)
            }}
          >
            <RefreshCw className="size-4" /> Reset
          </Button>
          <p className="ml-auto pb-2.5 text-xs text-slate-500">
            {loading ? "Loading…" : `${meta?.total ?? bookings.length} booking${(meta?.total ?? bookings.length) === 1 ? "" : "s"}`}
          </p>
        </form>
      </Card>

      <Card>
        {loading ? (
          <div className="grid place-items-center py-16">
            <Spinner />
          </div>
        ) : bookings.length === 0 ? (
          <div className="p-5">
            <EmptyState
              icon={<Ticket className="size-6" />}
              title="No bookings found"
              description="Try a different status or PNR filter."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="table-base">
              <thead className="table-head">
                <tr>
                  <th>PNR</th>
                  <th>Passenger</th>
                  <th>Route</th>
                  <th>Travel</th>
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
                      <p className="font-medium text-slate-800">{booking.user?.name ?? "—"}</p>
                      <p className="text-[11px] text-slate-500">{booking.user?.email ?? ""}</p>
                    </td>
                    <td className="whitespace-nowrap">
                      <p className="font-medium text-slate-800">
                        {booking.trip.from.code} <span className="text-slate-300">→</span> {booking.trip.to.code}
                      </p>
                      <p className="text-[11px] text-slate-500">{booking.trip.train.number}</p>
                    </td>
                    <td className="whitespace-nowrap text-xs text-slate-600">
                      {formatDateTime(booking.trip.departureAt)}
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
                        <button
                          type="button"
                          onClick={() => setDetail(booking)}
                          className="grid size-8 place-items-center rounded-lg text-slate-500 transition hover:bg-brand-50 hover:text-brand-800"
                          aria-label={`View booking ${booking.pnr}`}
                          title="View details"
                        >
                          <Eye className="size-4" />
                        </button>
                        {isAdmin && (booking.status === "pending" || booking.status === "confirmed") ? (
                          <button
                            type="button"
                            onClick={() => setCancelling(booking)}
                            className="grid size-8 place-items-center rounded-lg text-slate-500 transition hover:bg-rose-50 hover:text-rose-600"
                            aria-label={`Cancel booking ${booking.pnr}`}
                            title="Cancel booking"
                          >
                            <XCircle className="size-4" />
                          </button>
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
              <Button variant="outline" size="sm" disabled={meta.page <= 1} onClick={() => setPage(meta.page - 1)}>
                <ChevronLeft className="size-4" /> Previous
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={meta.page >= meta.totalPages}
                onClick={() => setPage(meta.page + 1)}
              >
                Next <ChevronRight className="size-4" />
              </Button>
            </div>
          </div>
        ) : null}
      </Card>

      <Modal
        open={Boolean(detail)}
        onClose={() => setDetail(null)}
        title={detail ? `Booking ${detail.pnr}` : "Booking"}
        description={detail ? `${detail.trip.from.city} → ${detail.trip.to.city}` : undefined}
        size="lg"
        footer={
          detail ? (
            <>
              <Button variant="outline" onClick={() => setDetail(null)}>
                Close
              </Button>
              {isAdmin && (detail.status === "pending" || detail.status === "confirmed") ? (
                <Button variant="danger" onClick={() => setCancelling(detail)}>
                  <XCircle className="size-4" /> Cancel booking
                </Button>
              ) : null}
            </>
          ) : null
        }
      >
        {detail ? (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-slate-50 px-4 py-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Status</p>
                <div className="mt-1">
                  <BookingStatusBadge status={detail.status} />
                </div>
              </div>
              <div className="text-right">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Total fare</p>
                <p className="text-lg font-extrabold text-brand-800">{formatMoney(detail.totalFare)}</p>
              </div>
              <div className="text-right">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Booked at</p>
                <p className="text-sm font-medium text-slate-700">{formatDateTime(detail.createdAt)}</p>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-xl border border-slate-200 p-3">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Journey</p>
                <p className="mt-1 text-sm font-semibold text-slate-800">
                  {detail.trip.train.name} ({detail.trip.train.number})
                </p>
                <p className="text-xs text-slate-500">
                  {detail.trip.from.name} → {detail.trip.to.name}
                </p>
                <p className="mt-1 text-xs text-slate-600">Departs {formatDateTime(detail.trip.departureAt)}</p>
              </div>
              <div className="rounded-xl border border-slate-200 p-3">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Customer</p>
                <p className="mt-1 text-sm font-semibold text-slate-800">{detail.user?.name ?? "—"}</p>
                <p className="text-xs text-slate-500">{detail.user?.email ?? "—"}</p>
                <p className="mt-1 text-xs text-slate-600">
                  Contact: {detail.contactPhone || detail.user?.phone || "—"}
                </p>
              </div>
            </div>

            <div>
              <p className="text-sm font-bold text-slate-900">Passengers</p>
              <div className="mt-2 overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full min-w-[520px] text-left text-sm">
                  <thead className="bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="px-3 py-2 font-semibold">Name</th>
                      <th className="px-3 py-2 font-semibold">Age / Gender</th>
                      <th className="px-3 py-2 font-semibold">Seat</th>
                      <th className="px-3 py-2 font-semibold">Class</th>
                      <th className="px-3 py-2 text-right font-semibold">Fare</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {detail.passengers.map((passenger) => (
                      <tr key={passenger.seatNumber}>
                        <td className="px-3 py-2 font-medium text-slate-800">{passenger.name}</td>
                        <td className="px-3 py-2 capitalize text-slate-600">
                          {passenger.age} · {passenger.gender}
                        </td>
                        <td className="px-3 py-2">
                          <span className="rounded bg-brand-50 px-1.5 py-0.5 text-xs font-bold text-brand-800">
                            {passenger.seatNumber}
                          </span>
                        </td>
                        <td className="px-3 py-2 text-slate-600">{classLabel(passenger.class)}</td>
                        <td className="px-3 py-2 text-right font-semibold text-slate-700">
                          {formatMoney(passenger.fare)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-xl border border-slate-200 p-3">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Payment</p>
                <dl className="mt-2 space-y-1.5 text-xs">
                  <div className="flex justify-between gap-3">
                    <dt className="text-slate-500">Method</dt>
                    <dd className="font-semibold text-slate-800">{paymentMethodLabel(detail.payment?.method)}</dd>
                  </div>
                  {detail.payment?.provider === "sslcommerz" ? (
                    <div className="flex justify-between gap-3">
                      <dt className="text-slate-500">Gateway</dt>
                      <dd className="font-semibold text-slate-800">
                        SSLCommerz{detail.payment.gatewayMethod ? ` · ${detail.payment.gatewayMethod}` : ""}
                      </dd>
                    </div>
                  ) : null}
                  <div className="flex justify-between gap-3">
                    <dt className="text-slate-500">Transaction</dt>
                    <dd className="max-w-[10rem] truncate font-mono font-semibold text-slate-800">
                      {detail.payment?.transactionId ?? "—"}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-slate-500">Paid at</dt>
                    <dd className="font-semibold text-slate-800">
                      {detail.payment?.paidAt ? formatDateTime(detail.payment.paidAt) : "—"}
                    </dd>
                  </div>
                </dl>
              </div>
              <div className="rounded-xl border border-slate-200 p-3">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Seat hold</p>
                <dl className="mt-2 space-y-1.5 text-xs">
                  <div className="flex justify-between gap-3">
                    <dt className="text-slate-500">Expires at</dt>
                    <dd className="font-semibold text-slate-800">
                      {detail.expiresAt ? formatDateTime(detail.expiresAt) : "—"}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-slate-500">Cancelled at</dt>
                    <dd className="font-semibold text-slate-800">
                      {detail.cancelledAt ? formatDateTime(detail.cancelledAt) : "—"}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-slate-500">Refund</dt>
                    <dd className="font-semibold text-slate-800">
                      {detail.payment?.refundedAt ? formatDateTime(detail.payment.refundedAt) : "—"}
                    </dd>
                  </div>
                </dl>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              {detail.seatNumbers.map((seatNumber) => (
                <Badge key={seatNumber} tone="blue">
                  {seatNumber}
                </Badge>
              ))}
            </div>
          </div>
        ) : null}
      </Modal>

      <ConfirmDialog
        open={Boolean(cancelling)}
        title="Cancel this booking?"
        description={`Booking ${cancelling?.pnr ?? ""} will be cancelled, its seats released and any payment marked as refunded. This cannot be undone.`}
        confirmLabel="Cancel booking"
        loading={cancelLoading}
        onCancel={() => setCancelling(null)}
        onConfirm={handleCancel}
      />
    </div>
  )
}
