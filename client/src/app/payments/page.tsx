"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { useCallback, useEffect, useState } from "react"
import {
  ArrowRight,
  Banknote,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  Receipt,
  RotateCcw,
  Search,
  ShieldCheck,
  TrainFront,
  XCircle,
} from "lucide-react"

import { api, ApiError, buildQuery } from "@/lib/api"
import { useAuth } from "@/lib/auth-context"
import {
  formatDateTime,
  formatMoney,
  PAYMENT_METHODS,
  PAYMENT_PROVIDER_LABELS,
  PAYMENT_STATUS_LABELS,
} from "@/lib/format"
import type { Booking, PaginationMeta, PaymentStats, PaymentStatus } from "@/lib/types"
import { Alert, Badge, Button, EmptyState, Input, Spinner } from "@/components/ui"
import { cn } from "@/lib/cn"

const statusTabs: { value: "" | PaymentStatus; label: string }[] = [
  { value: "", label: "All" },
  { value: "paid", label: "Paid" },
  { value: "refunded", label: "Refunded" },
  { value: "initiated", label: "Initiated" },
  { value: "failed", label: "Failed" },
  { value: "cancelled", label: "Cancelled" },
]

function paymentTone(status?: PaymentStatus) {
  switch (status) {
    case "paid":
      return "green" as const
    case "refunded":
      return "blue" as const
    case "initiated":
      return "amber" as const
    case "failed":
    case "cancelled":
      return "red" as const
    default:
      return "slate" as const
  }
}

export default function PaymentsPage() {
  const router = useRouter()
  const { user, ready, logout } = useAuth()

  const [stats, setStats] = useState<PaymentStats | null>(null)
  const [status, setStatus] = useState<"" | PaymentStatus>("")
  const [search, setSearch] = useState("")
  const [appliedSearch, setAppliedSearch] = useState("")
  const [page, setPage] = useState(1)
  const [payments, setPayments] = useState<Booking[]>([])
  const [meta, setMeta] = useState<PaginationMeta | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    if (ready && !user) {
      router.replace("/login?next=%2Fpayments")
    }
  }, [ready, user, router])

  const load = useCallback(
    async (signal?: AbortSignal) => {
      if (!user) return
      setLoading(true)
      setError("")

      try {
        const query = buildQuery({
          status: status || undefined,
          search: appliedSearch || undefined,
          page,
          limit: 8,
        })
        const [listRes, statsRes] = await Promise.all([
          api<Booking[]>(`/payments/my${query}`, { signal }),
          api<PaymentStats>("/payments/my/stats", { signal }),
        ])
        setPayments(listRes.data)
        setMeta(listRes.meta ?? null)
        setStats(statsRes.data)
      } catch (err) {
        if (signal?.aborted) return
        if (err instanceof ApiError && err.status === 401) {
          void logout()
          router.replace("/login?next=%2Fpayments")
          return
        }
        setError(err instanceof ApiError ? err.message : "Could not load your payments")
      } finally {
        if (!signal?.aborted) setLoading(false)
      }
    },
    [user, status, appliedSearch, page, logout, router],
  )

  useEffect(() => {
    const controller = new AbortController()
    void load(controller.signal)
    return () => controller.abort()
  }, [load, reloadKey])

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
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-brand-700">Billing & receipts</p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">Payment history</h1>
          <p className="mt-1 text-sm text-slate-500">
            Track transactions, gateway references and refunds for your bookings.
          </p>
        </div>
        <Link
          href="/bookings"
          className="inline-flex h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 shadow-sm transition hover:border-brand-300 hover:text-brand-800"
        >
          My bookings <ArrowRight className="size-4" />
        </Link>
      </div>

      {stats ? (
        <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-card">
            <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-slate-400">
              <span>Total paid</span>
              <Banknote className="size-4 text-emerald-600" />
            </div>
            <p className="mt-2 text-2xl font-extrabold text-slate-900">{formatMoney(stats.totalCollected)}</p>
            <p className="mt-0.5 text-xs text-slate-500">{stats.counts.paid} active paid ticket(s)</p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-card">
            <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-slate-400">
              <span>Refunded</span>
              <RotateCcw className="size-4 text-sky-600" />
            </div>
            <p className="mt-2 text-2xl font-extrabold text-slate-900">{formatMoney(stats.totalRefunded)}</p>
            <p className="mt-0.5 text-xs text-slate-500">{stats.counts.refunded} cancelled & refunded</p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-card">
            <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-slate-400">
              <span>Success rate</span>
              <CheckCircle2 className="size-4 text-brand-700" />
            </div>
            <p className="mt-2 text-2xl font-extrabold text-slate-900">{stats.successRate}%</p>
            <p className="mt-0.5 text-xs text-slate-500">{stats.counts.total} total attempts</p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-card">
            <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-slate-400">
              <span>Failed / cancelled</span>
              <XCircle className="size-4 text-rose-600" />
            </div>
            <p className="mt-2 text-2xl font-extrabold text-slate-900">
              {stats.counts.failed + stats.counts.cancelled}
            </p>
            <p className="mt-0.5 text-xs text-slate-500">{stats.counts.initiated} pending completion</p>
          </div>
        </div>
      ) : null}

      <div className="mt-5 grid gap-4 lg:grid-cols-[1fr_320px]">
        <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-slate-200 bg-white p-1.5 shadow-card">
          {statusTabs.map((tab) => (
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

        <form
          onSubmit={(event) => {
            event.preventDefault()
            setAppliedSearch(search.trim())
            setPage(1)
          }}
          className="rounded-xl border border-slate-200 bg-white p-2 shadow-card"
        >
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
              <Input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="PNR or transaction ID"
                className="h-9 border-0 pl-9 shadow-none focus:ring-0"
                aria-label="Search payments"
              />
            </div>
            <Button type="submit" size="sm">
              Find
            </Button>
          </div>
        </form>
      </div>

      <div className="mt-5 space-y-4">
        {loading ? (
          <div className="grid place-items-center rounded-2xl border border-slate-200 bg-white py-20 shadow-card">
            <div className="flex flex-col items-center gap-3">
              <Spinner />
              <p className="text-sm text-slate-500">Loading your payments…</p>
            </div>
          </div>
        ) : error ? (
          <Alert tone="error" title="Could not load payments">
            {error}{" "}
            <button type="button" onClick={() => setReloadKey((key) => key + 1)} className="font-semibold underline">
              Try again
            </button>
          </Alert>
        ) : payments.length === 0 ? (
          <EmptyState
            icon={<Receipt className="size-6" />}
            title={status || appliedSearch ? "No matching payments" : "No payment records yet"}
            description="When you initiate or complete a payment for a ticket, the receipt will appear here."
            action={
              <Link
                href="/trips"
                className="inline-flex h-10 items-center gap-2 rounded-xl bg-brand-700 px-5 text-sm font-semibold text-white"
              >
                <TrainFront className="size-4" /> Search trains
              </Link>
            }
          />
        ) : (
          payments.map((booking) => {
            const payment = booking.payment
            const methodLabel =
              PAYMENT_METHODS.find((item) => item.value === payment?.method)?.label ??
              payment?.gatewayMethod ??
              "—"
            const providerLabel = payment?.provider
              ? (PAYMENT_PROVIDER_LABELS[payment.provider] ?? payment.provider)
              : "—"
            const statusLabel = payment?.status
              ? (PAYMENT_STATUS_LABELS[payment.status] ?? payment.status)
              : "—"

            return (
              <article
                key={booking._id}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card transition hover:border-brand-200 hover:shadow-soft"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <span className="grid size-10 place-items-center rounded-xl bg-brand-50 text-brand-700">
                      {payment?.provider === "sslcommerz" ? (
                        <ShieldCheck className="size-5" />
                      ) : (
                        <CreditCard className="size-5" />
                      )}
                    </span>
                    <div>
                      <p className="font-mono text-sm font-bold tracking-wider text-slate-900">
                        {payment?.transactionId ?? payment?.tranId ?? booking.pnr}
                      </p>
                      <p className="text-xs text-slate-500">
                        PNR <span className="font-mono font-semibold text-slate-700">{booking.pnr}</span> ·{" "}
                        {providerLabel}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge tone={paymentTone(payment?.status)}>{statusLabel}</Badge>
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <p className="flex items-center gap-2 text-base font-bold text-slate-900">
                      {booking.trip.from.city}
                      <span className="text-slate-300">→</span>
                      {booking.trip.to.city}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {booking.trip.train.name} ({booking.trip.train.number}) · Method: {methodLabel}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs text-slate-500">
                      {payment?.paidAt
                        ? `Paid ${formatDateTime(payment.paidAt)}`
                        : `Updated ${formatDateTime(booking.createdAt)}`}
                    </p>
                    <p className="text-lg font-extrabold text-brand-800">
                      {formatMoney(payment?.amount ?? booking.totalFare)}
                    </p>
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-dashed border-slate-200 pt-3">
                  <div className="text-xs text-slate-500">
                    {payment?.refundedAt
                      ? `Refunded on ${formatDateTime(payment.refundedAt)}`
                      : booking.status === "pending"
                        ? "Awaiting completion before seat lock expires"
                        : booking.status === "expired"
                          ? "Booking expired — unpaid seats released"
                          : `${booking.seatNumbers.length} seat(s): ${booking.seatNumbers.join(", ")}`}
                  </div>
                  <Link
                    href={`/bookings/${booking._id}`}
                    className="text-sm font-semibold text-brand-800 transition hover:text-brand-950"
                  >
                    {booking.status === "pending" ? "Complete payment →" : "View receipt →"}
                  </Link>
                </div>
              </article>
            )
          })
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
          <Button
            variant="outline"
            size="sm"
            disabled={meta.page >= meta.totalPages}
            onClick={() => setPage(meta.page + 1)}
          >
            Next <ChevronRight className="size-4" />
          </Button>
        </div>
      ) : null}
    </div>
  )
}
