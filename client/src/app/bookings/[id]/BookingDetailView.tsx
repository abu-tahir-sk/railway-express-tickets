"use client"

import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { useCallback, useEffect, useState } from "react"
import {
  AlertTriangle,
  ArrowLeft,
  CalendarDays,
  CheckCircle2,
  Clock,
  CreditCard,
  MapPin,
  Printer,
  ShieldCheck,
  Ticket,
  TrainFront,
  Users,
} from "lucide-react"

import { api, ApiError } from "@/lib/api"
import {
  classLabel,
  formatDate,
  formatDateTime,
  formatDuration,
  formatMoney,
  formatTime,
  PAYMENT_METHODS,
} from "@/lib/format"
import { useAuth } from "@/lib/auth-context"
import type { Booking, PaymentMethod } from "@/lib/types"
import { Alert, Badge, Button, Input, Spinner } from "@/components/ui"
import { BookingStatusBadge } from "@/components/BookingStatusBadge"
import { cn } from "@/lib/cn"

export function BookingDetailView({ bookingId, isNew }: { bookingId: string; isNew: boolean }) {
  const router = useRouter()
  const pathname = usePathname()
  const { user, ready, logout } = useAuth()

  const [booking, setBooking] = useState<Booking | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [actionError, setActionError] = useState("")
  const [actionSuccess, setActionSuccess] = useState("")

  const [method, setMethod] = useState<PaymentMethod>("upi")
  const [paying, setPaying] = useState(false)
  const [payingGateway, setPayingGateway] = useState(false)
  const [verifying, setVerifying] = useState(false)
  const [showCancel, setShowCancel] = useState(false)
  const [cancelReason, setCancelReason] = useState("")
  const [cancelling, setCancelling] = useState(false)

  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    if (ready && !user) {
      router.replace(`/login?next=${encodeURIComponent(pathname)}`)
    }
  }, [ready, user, router, pathname])

  const load = useCallback(
    async (signal?: AbortSignal) => {
      if (!user) return
      setLoading(true)

      try {
        const response = await api<Booking>(`/bookings/${bookingId}`, { signal })
        setBooking(response.data)
        setError("")
      } catch (err) {
        if (signal?.aborted) return
        if (err instanceof ApiError && err.status === 401) {
          logout()
          router.replace(`/login?next=${encodeURIComponent(pathname)}`)
          return
        }
        setError(err instanceof ApiError ? err.message : "Could not load this booking")
      } finally {
        if (!signal?.aborted) setLoading(false)
      }
    },
    [bookingId, user, logout, router, pathname],
  )

  useEffect(() => {
    const controller = new AbortController()
    void load(controller.signal)
    return () => controller.abort()
  }, [load])

  useEffect(() => {
    if (booking?.status !== "pending") return
    setNow(Date.now())
    const timer = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [booking?.status, booking?.expiresAt])

  useEffect(() => {
    // SSLCommerz redirects back to /bookings/:id?payment=success|failed|cancelled
    const params = new URLSearchParams(window.location.search)
    const outcome = params.get("payment")
    if (!outcome) return

    const reason = params.get("reason")
    const simulated = params.get("simulated") === "1"

    if (outcome === "success") {
      setActionSuccess(
        simulated
          ? "Sandbox simulator payment completed. Your seats are confirmed (no real money was charged)."
          : "Payment received via SSLCommerz. Your seats are confirmed and the e-ticket is ready.",
      )
    } else if (outcome === "cancelled") {
      setActionError("You cancelled the payment on SSLCommerz. Your seats stay held until the timer runs out.")
    } else if (outcome === "expired") {
      setActionError(reason || "The payment arrived after the seat lock expired. Please book again.")
    } else {
      setActionError(reason || "The payment was not completed. You can try again before the timer runs out.")
    }

    window.history.replaceState({}, "", window.location.pathname)
  }, [])

  const remainingMs = booking?.expiresAt ? Math.max(0, new Date(booking.expiresAt).getTime() - now) : 0
  const totalSeconds = Math.ceil(remainingMs / 1000)
  const countdown = `${String(Math.floor(totalSeconds / 60)).padStart(2, "0")}:${String(totalSeconds % 60).padStart(2, "0")}`
  const lockExpired = booking?.status === "pending" && remainingMs <= 0

  useEffect(() => {
    if (!lockExpired || loading) return
    const timeout = window.setTimeout(() => {
      void load()
    }, 500)
    return () => window.clearTimeout(timeout)
  }, [lockExpired, loading, load])

  async function handlePay() {
    if (!user || !booking) return
    setPaying(true)
    setActionError("")
    setActionSuccess("")

    try {
      const response = await api<Booking>(`/bookings/${booking._id}/pay`, {
        method: "POST",
        body: { method },
      })
      setBooking(response.data)
      setActionSuccess("Payment confirmed. Your seats are booked and the e-ticket is ready.")
    } catch (err) {
      if (err instanceof ApiError) {
        setActionError(err.message)
        if (err.status === 410) {
          await load()
        }
      } else {
        setActionError("Could not complete the payment. Please try again.")
      }
    } finally {
      setPaying(false)
    }
  }

  async function handleGatewayPay() {
    if (!user || !booking) return
    setPayingGateway(true)
    setActionError("")
    setActionSuccess("")

    try {
      const response = await api<{ gatewayPageUrl: string; sessionKey: string }>(
        "/payments/sslcommerz/init",
        {
          method: "POST",
          body: { bookingId: booking._id },
        },
      )

      window.location.assign(response.data.gatewayPageUrl)
    } catch (err) {
      setActionError(err instanceof ApiError ? err.message : "Could not start the payment. Please try again.")
      setPayingGateway(false)
    }
  }

  async function handleVerifyGateway() {
    if (!user || !booking) return
    setVerifying(true)
    setActionError("")
    setActionSuccess("")

    try {
      const response = await api<{ outcome: string; reason?: string; bookingStatus: string }>(
        `/payments/sslcommerz/verify/${booking._id}`,
        { method: "POST" },
      )
      await load()
      if (response.data.outcome === "success") {
        setActionSuccess("Payment verified with SSLCommerz. Your seats are confirmed!")
      } else {
        setActionError(response.data.reason || "Payment is not completed yet.")
      }
    } catch (err) {
      setActionError(err instanceof ApiError ? err.message : "Could not verify the payment status.")
    } finally {
      setVerifying(false)
    }
  }

  async function handleCancel() {
    if (!user || !booking) return
    setCancelling(true)
    setActionError("")
    setActionSuccess("")

    try {
      const response = await api<Booking>(`/bookings/${booking._id}/cancel`, {
        method: "POST",
        body: { reason: cancelReason.trim() || undefined },
      })
      setBooking(response.data)
      setShowCancel(false)
      setCancelReason("")
      setActionSuccess("Booking cancelled. The seats have been released.")
    } catch (err) {
      setActionError(err instanceof ApiError ? err.message : "Could not cancel the booking. Please try again.")
    } finally {
      setCancelling(false)
    }
  }

  if (!ready || (loading && !booking)) {
    return (
      <div className="container-page py-16">
        <div className="mx-auto flex max-w-md flex-col items-center gap-3 text-slate-500">
          <Spinner />
          <p className="text-sm">Loading your booking…</p>
        </div>
      </div>
    )
  }

  if (error || !booking) {
    return (
      <div className="container-page py-16">
        <div className="mx-auto max-w-md text-center">
          <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-rose-50 text-rose-600">
            <AlertTriangle className="size-7" />
          </span>
          <h1 className="mt-4 text-xl font-bold text-slate-900">Booking unavailable</h1>
          <p className="mt-2 text-sm text-slate-500">{error || "This booking could not be found."}</p>
          <Link
            href="/bookings"
            className="mt-6 inline-flex h-10 items-center gap-2 rounded-xl bg-brand-700 px-5 text-sm font-semibold text-white"
          >
            <ArrowLeft className="size-4" /> Back to my bookings
          </Link>
        </div>
      </div>
    )
  }

  const trip = booking.trip
  const paymentMethod = PAYMENT_METHODS.find((item) => item.value === booking.payment?.method)?.label
  const subtotal = booking.passengers.reduce((sum, passenger) => sum + passenger.fare, 0)

  return (
    <div className="container-page py-8">
      <Link
        href="/bookings"
        className="no-print inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 transition hover:text-brand-800"
      >
        <ArrowLeft className="size-4" /> Back to my bookings
      </Link>

      {isNew && booking.status === "pending" ? (
        <div className="mt-4">
          <Alert tone="success" title="Booking created — seats locked!">
            Your PNR is <span className="font-mono font-bold">{booking.pnr}</span>. Complete the payment within 10
            minutes to confirm your seats.
          </Alert>
        </div>
      ) : null}

      {booking.status === "cancelled" ? (
        <div className="mt-4">
          <Alert tone="warning" title="This booking is cancelled">
            Cancelled on {booking.cancelledAt ? formatDateTime(booking.cancelledAt) : "—"}
            {booking.cancellationReason ? ` · ${booking.cancellationReason}` : ""}
            {booking.payment?.refundedAt ? " · Refund recorded." : ""}
          </Alert>
        </div>
      ) : null}

      {booking.status === "expired" ? (
        <div className="mt-4">
          <Alert tone="warning" title="The payment window expired">
            The seats were released automatically. Search again to book fresh seats.
          </Alert>
        </div>
      ) : null}

      {actionError ? (
        <div className="mt-4">
          <Alert tone="error">{actionError}</Alert>
        </div>
      ) : null}

      {actionSuccess ? (
        <div className="mt-4">
          <Alert tone="success">{actionSuccess}</Alert>
        </div>
      ) : null}

      <div className="mt-4 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_330px]">
        <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-card">
          <div className="relative bg-gradient-to-br from-brand-900 via-brand-800 to-brand-900 p-6 text-white">
            <div className="hero-grid absolute inset-0" aria-hidden="true" />
            <div className="relative">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-brand-300">
                    Railway Express · E-ticket
                  </p>
                  <p className="mt-1 font-mono text-2xl font-extrabold tracking-wider">{booking.pnr}</p>
                </div>
                <BookingStatusBadge status={booking.status} />
              </div>

              <div className="mt-5 flex flex-wrap items-center gap-3 text-sm text-brand-100">
                <span className="flex items-center gap-1.5">
                  <TrainFront className="size-4 text-sun-400" /> {trip.train.name} ({trip.train.number})
                </span>
                <span className="hidden h-4 w-px bg-white/20 sm:block" />
                <span className="flex items-center gap-1.5">
                  <CalendarDays className="size-4 text-sun-400" /> {formatDate(trip.departureAt)}
                </span>
              </div>

              <div className="mt-6 grid grid-cols-[1fr_auto_1fr] items-center gap-3">
                <div>
                  <p className="text-2xl font-extrabold">{formatTime(trip.departureAt)}</p>
                  <p className="text-sm font-bold text-sun-300">{trip.from.city}</p>
                  <p className="text-xs text-brand-300">{trip.from.name}</p>
                </div>
                <div className="flex flex-col items-center">
                  <span className="rounded-full bg-white/10 px-2.5 py-1 text-[11px] font-semibold text-brand-100">
                    {formatDuration(trip.departureAt, trip.arrivalAt)}
                  </span>
                  <div className="mt-1.5 flex w-16 items-center gap-1 text-white/25 sm:w-24">
                    <span className="size-1 rounded-full bg-current" />
                    <span className="h-px flex-1 bg-current" />
                    <TrainFront className="size-3" />
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-2xl font-extrabold">{formatTime(trip.arrivalAt)}</p>
                  <p className="text-sm font-bold text-sun-300">{trip.to.city}</p>
                  <p className="text-xs text-brand-300">{trip.to.name}</p>
                </div>
              </div>
            </div>
          </div>

          <div className="p-6">
            <dl className="grid gap-4 rounded-2xl bg-stone-50 p-4 sm:grid-cols-3">
              <div>
                <dt className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Journey date</dt>
                <dd className="mt-1 text-sm font-semibold text-slate-800">{formatDateTime(trip.departureAt)}</dd>
              </div>
              <div>
                <dt className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Seats</dt>
                <dd className="mt-1 text-sm font-semibold text-slate-800">{booking.seatNumbers.join(", ")}</dd>
              </div>
              <div>
                <dt className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Passengers</dt>
                <dd className="mt-1 text-sm font-semibold text-slate-800">{booking.passengers.length} traveller(s)</dd>
              </div>
            </dl>

            <h2 className="mt-6 flex items-center gap-2 text-base font-extrabold text-slate-900">
              <Users className="size-4 text-brand-700" /> Passengers
            </h2>

            <div className="mt-3 overflow-x-auto">
              <table className="w-full min-w-[560px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-400">
                    <th className="py-2.5 pr-3 font-semibold">#</th>
                    <th className="py-2.5 pr-3 font-semibold">Name</th>
                    <th className="py-2.5 pr-3 font-semibold">Age</th>
                    <th className="py-2.5 pr-3 font-semibold">Seat</th>
                    <th className="py-2.5 pr-3 font-semibold">Class</th>
                    <th className="py-2.5 text-right font-semibold">Fare</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {booking.passengers.map((passenger, index) => (
                    <tr key={passenger.seatNumber} className="text-slate-700">
                      <td className="py-3 pr-3 text-slate-400">{index + 1}</td>
                      <td className="py-3 pr-3 font-semibold text-slate-900">{passenger.name}</td>
                      <td className="py-3 pr-3 capitalize">{passenger.age} · {passenger.gender}</td>
                      <td className="py-3 pr-3">
                        <span className="rounded-md bg-brand-50 px-2 py-1 text-xs font-bold text-brand-800">
                          {passenger.seatNumber}
                        </span>
                      </td>
                      <td className="py-3 pr-3">{classLabel(passenger.class)}</td>
                      <td className="py-3 text-right font-semibold">{formatMoney(passenger.fare)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="mt-5 flex flex-col items-end gap-1.5 border-t border-dashed border-slate-200 pt-4">
              <div className="flex w-full max-w-xs justify-between text-sm text-slate-500">
                <span>Subtotal ({booking.passengers.length} seats)</span>
                <span>{formatMoney(subtotal)}</span>
              </div>
              <div className="flex w-full max-w-xs justify-between text-base font-extrabold text-slate-900">
                <span>Total {booking.status === "confirmed" ? "paid" : "fare"}</span>
                <span>{formatMoney(booking.totalFare)}</span>
              </div>
            </div>

            <p className="mt-5 flex items-start gap-2 rounded-xl bg-brand-50 px-4 py-3 text-xs leading-relaxed text-brand-900">
              <ShieldCheck className="mt-0.5 size-4 shrink-0" />
              Carry a printed or digital copy of this ticket and a valid photo ID when boarding. Contact the operator
              for schedule changes.
            </p>
          </div>
        </div>

        <aside className="no-print space-y-4 lg:sticky lg:top-24">
          {booking.status === "pending" ? (
            <div className="rounded-2xl border border-amber-200 bg-gradient-to-b from-amber-50 to-white p-5 shadow-card">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-amber-700">Payment pending</p>
                <Clock className="size-4 text-amber-600" />
              </div>

              <div className="mt-3 flex items-baseline justify-between">
                <span className="text-sm text-slate-600">Seats held for</span>
                <span
                  className={cn(
                    "font-mono text-2xl font-extrabold",
                    lockExpired ? "text-rose-600" : "text-amber-800",
                  )}
                >
                  {countdown}
                </span>
              </div>

              <p className="mt-2 text-xs leading-relaxed text-amber-700">
                {lockExpired
                  ? "The lock has expired. This payment will be rejected — please book again."
                  : "Complete the payment before the timer runs out or the seats are released."}
              </p>

              {!lockExpired && (booking.payment?.status === "failed" || booking.payment?.status === "cancelled") ? (
                <p className="mt-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
                  {booking.payment.status === "cancelled"
                    ? "Your previous payment attempt was cancelled. You can retry below."
                    : "Your previous payment attempt failed. You can retry below."}
                </p>
              ) : null}

              <Button
                className="mt-4 w-full"
                size="lg"
                loading={payingGateway}
                disabled={lockExpired}
                onClick={handleGatewayPay}
              >
                <ShieldCheck className="size-4" /> Pay {formatMoney(booking.totalFare)} with SSLCommerz
              </Button>

              <p className="mt-2 text-center text-[11px] text-slate-500">
                Cards, mobile banking, net banking & wallets · secured by SSLCommerz
              </p>

              {booking.payment?.provider === "sslcommerz" &&
              booking.payment?.status === "initiated" &&
              booking.payment?.sessionKey !== "LOCAL-SIMULATOR" ? (
                <Button
                  variant="outline"
                  size="sm"
                  className="mt-2.5 w-full"
                  loading={verifying}
                  onClick={handleVerifyGateway}
                >
                  Check SSLCommerz payment status
                </Button>
              ) : null}

              <div className="mt-4 flex items-center gap-3">
                <span className="h-px flex-1 bg-amber-200" />
                <span className="text-[10px] font-semibold uppercase tracking-wider text-amber-700/70">
                  or demo payment
                </span>
                <span className="h-px flex-1 bg-amber-200" />
              </div>

              <div className="mt-3 grid grid-cols-2 gap-2">
                {PAYMENT_METHODS.map((item) => (
                  <button
                    key={item.value}
                    type="button"
                    onClick={() => setMethod(item.value)}
                    className={cn(
                      "rounded-xl border px-3 py-2.5 text-sm font-semibold transition",
                      method === item.value
                        ? "border-brand-600 bg-brand-50 text-brand-800 ring-2 ring-brand-600/15"
                        : "border-slate-200 bg-white text-slate-600 hover:border-slate-300",
                    )}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              <Button
                variant="outline"
                className="mt-3 w-full"
                loading={paying}
                disabled={lockExpired}
                onClick={handlePay}
              >
                <CreditCard className="size-4" /> Simulate {PAYMENT_METHODS.find((item) => item.value === method)?.label ?? "payment"}
              </Button>

              <p className="mt-2 text-center text-[11px] text-slate-400">Demo payment · no real money is charged</p>

              {showCancel ? (
                <div className="mt-4 rounded-xl border border-slate-200 bg-white p-3">
                  <label htmlFor="cancel-reason" className="text-xs font-semibold text-slate-600">
                    Reason (optional)
                  </label>
                  <Input
                    id="cancel-reason"
                    value={cancelReason}
                    onChange={(event) => setCancelReason(event.target.value)}
                    placeholder="Why are you cancelling?"
                    className="mt-1.5 h-9 text-sm"
                  />
                  <div className="mt-2 flex gap-2">
                    <Button variant="danger" size="sm" loading={cancelling} onClick={handleCancel}>
                      Confirm cancel
                    </Button>
                    <Button variant="outline" size="sm" onClick={() => setShowCancel(false)}>
                      Keep it
                    </Button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setShowCancel(true)}
                  className="mt-4 w-full text-center text-xs font-semibold text-rose-600 hover:underline"
                >
                  Cancel this booking
                </button>
              )}
            </div>
          ) : null}

          {booking.status === "confirmed" ? (
            <div className="rounded-2xl border border-emerald-200 bg-white p-5 shadow-card">
              <span className="grid size-10 place-items-center rounded-xl bg-emerald-50 text-emerald-700">
                <CheckCircle2 className="size-5" />
              </span>
              <h2 className="mt-3 text-base font-extrabold text-slate-900">Payment complete</h2>
              <p className="mt-1 text-xs text-slate-500">Your seats are booked. Have a safe journey!</p>

              <dl className="mt-4 space-y-2 text-sm">
                <div className="flex justify-between gap-3">
                  <dt className="text-slate-500">Method</dt>
                  <dd className="font-semibold text-slate-800">{paymentMethod ?? "—"}</dd>
                </div>
                {booking.payment?.provider === "sslcommerz" ? (
                  <div className="flex justify-between gap-3">
                    <dt className="text-slate-500">Gateway</dt>
                    <dd className="font-semibold text-slate-800">
                      SSLCommerz{booking.payment.gatewayMethod ? ` · ${booking.payment.gatewayMethod}` : ""}
                    </dd>
                  </div>
                ) : null}
                <div className="flex justify-between gap-3">
                  <dt className="text-slate-500">Transaction</dt>
                  <dd className="max-w-[10rem] truncate font-mono text-xs font-semibold text-slate-800">
                    {booking.payment?.transactionId ?? "—"}
                  </dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-slate-500">Paid at</dt>
                  <dd className="font-semibold text-slate-800">
                    {booking.payment?.paidAt ? formatDateTime(booking.payment.paidAt) : "—"}
                  </dd>
                </div>
                <div className="flex justify-between gap-3 border-t border-slate-100 pt-2">
                  <dt className="text-slate-500">Amount</dt>
                  <dd className="font-extrabold text-brand-800">{formatMoney(booking.totalFare)}</dd>
                </div>
              </dl>

              <Button variant="outline" className="mt-4 w-full" onClick={() => window.print()}>
                <Printer className="size-4" /> Print / save ticket
              </Button>

              {showCancel ? (
                <div className="mt-3 rounded-xl border border-slate-200 bg-white p-3">
                  <label htmlFor="cancel-reason" className="text-xs font-semibold text-slate-600">
                    Cancellation reason (optional)
                  </label>
                  <Input
                    id="cancel-reason"
                    value={cancelReason}
                    onChange={(event) => setCancelReason(event.target.value)}
                    placeholder="Why are you cancelling?"
                    className="mt-1.5 h-9 text-sm"
                  />
                  <div className="mt-2 flex gap-2">
                    <Button variant="danger" size="sm" loading={cancelling} onClick={handleCancel}>
                      Confirm cancel
                    </Button>
                    <Button variant="outline" size="sm" onClick={() => setShowCancel(false)}>
                      Keep it
                    </Button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setShowCancel(true)}
                  className="mt-4 w-full text-center text-xs font-semibold text-rose-600 hover:underline"
                >
                  Cancel this booking
                </button>
              )}
            </div>
          ) : null}

          {booking.status === "cancelled" || booking.status === "expired" ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card">
              <span className="grid size-10 place-items-center rounded-xl bg-slate-100 text-slate-500">
                <Ticket className="size-5" />
              </span>
              <h2 className="mt-3 text-base font-extrabold text-slate-900">
                {booking.status === "cancelled" ? "Booking cancelled" : "Seats released"}
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-slate-500">
                {booking.status === "cancelled"
                  ? booking.payment?.refundedAt
                    ? `Your payment has been marked as refunded${booking.payment.provider === "demo" ? " (demo)" : ""} on ${formatDateTime(booking.payment.refundedAt)}.`
                    : "No payment was taken for this booking."
                  : "The payment window closed before payment was received."}
              </p>
              {booking.status === "cancelled" && booking.payment?.transactionId ? (
                <p className="mt-2 font-mono text-[11px] text-slate-500">
                  Txn: {booking.payment.transactionId}
                </p>
              ) : null}
              <Link
                href={`/trips?from=${trip.from.code}&to=${trip.to.code}`}
                className="mt-4 inline-flex h-10 w-full items-center justify-center rounded-xl bg-brand-700 text-sm font-semibold text-white transition hover:bg-brand-800"
              >
                Book again
              </Link>
            </div>
          ) : null}

          <div className="rounded-2xl border border-slate-200 bg-white p-5 text-sm shadow-card">
            <p className="flex items-center gap-2 font-semibold text-slate-800">
              <MapPin className="size-4 text-brand-700" /> Boarding point
            </p>
            <p className="mt-2 text-slate-600">{trip.from.name}</p>
            <p className="mt-1 text-xs text-slate-500">
              Arrive at least 30 minutes before departure. Departure {formatDateTime(trip.departureAt)}.
            </p>
          </div>
        </aside>
      </div>
    </div>
  )
}
