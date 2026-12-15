"use client"

import { useCallback, useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import {
  Banknote,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  Eye,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldCheck,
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
  paymentMethodLabel,
} from "@/lib/format"
import type {
  Booking,
  PaginationMeta,
  PaymentMethod,
  PaymentProvider,
  PaymentStats,
  PaymentStatus,
} from "@/lib/types"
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
  const { user, logout } = useAuth()

  const [stats, setStats] = useState<PaymentStats | null>(null)
  const [payments, setPayments] = useState<Booking[]>([])
  const [meta, setMeta] = useState<PaginationMeta | null>(null)
  const [status, setStatus] = useState<"" | PaymentStatus>("")
  const [provider, setProvider] = useState<"" | PaymentProvider>("")
  const [method, setMethod] = useState<"" | PaymentMethod>("")
  const [search, setSearch] = useState("")
  const [appliedSearch, setAppliedSearch] = useState("")
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [success, setSuccess] = useState("")
  const [reloadKey, setReloadKey] = useState(0)

  const [detail, setDetail] = useState<Booking | null>(null)
  const [cancelling, setCancelling] = useState<Booking | null>(null)
  const [cancelLoading, setCancelLoading] = useState(false)
  const [verifyingId, setVerifyingId] = useState<string | null>(null)

  const isAdmin = user?.role === "admin"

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
        const [listRes, statsRes] = await Promise.all([
          api<Booking[]>(
            `/payments${buildQuery({
              status: status || undefined,
              provider: provider || undefined,
              method: method || undefined,
              search: appliedSearch || undefined,
              page,
              limit: 15,
            })}`,
            { signal },
          ),
          api<PaymentStats>("/payments/stats", { signal }),
        ])
        setPayments(listRes.data)
        setMeta(listRes.meta ?? null)
        setStats(statsRes.data)
      } catch (err) {
        if (signal?.aborted) return
        if (handleAuthError(err)) return
        setError(err instanceof ApiError ? err.message : "Could not load payments")
      } finally {
        if (!signal?.aborted) setLoading(false)
      }
    },
    [user, status, provider, method, appliedSearch, page, handleAuthError],
  )

  useEffect(() => {
    const controller = new AbortController()
    void load(controller.signal)
    return () => controller.abort()
  }, [load, reloadKey])

  async function handleCancelBooking() {
    if (!cancelling) return
    setCancelLoading(true)
    setError("")
    setSuccess("")

    const reason =
      cancelling.status === "pending"
        ? "Cancelled by operator: payment not completed"
        : "Cancelled & refunded by operator"

    try {
      await api<Booking>(`/bookings/${cancelling._id}/cancel`, {
        method: "POST",
        body: { reason },
      })
      setSuccess(
        cancelling.status === "pending"
          ? `Unpaid booking ${cancelling.pnr} cancelled and seats released.`
          : `Booking ${cancelling.pnr} cancelled, seats released and payment marked as refunded.`,
      )
      setCancelling(null)
      setDetail(null)
      setReloadKey((key) => key + 1)
    } catch (err) {
      if (handleAuthError(err)) return
      setError(err instanceof ApiError ? err.message : "Could not cancel booking")
      setCancelling(null)
    } finally {
      setCancelLoading(false)
    }
  }

  async function handleVerifySslcommerz(booking: Booking) {
    setVerifyingId(booking._id)
    setError("")
    setSuccess("")

    try {
      const response = await api<{ outcome: string; reason?: string }>(
        `/payments/sslcommerz/verify/${booking._id}`,
        { method: "POST" },
      )
      if (response.data.outcome === "success") {
        setSuccess(`Payment for ${booking.pnr} verified with SSLCommerz and confirmed.`)
      } else {
        setError(response.data.reason || `Verification returned ${response.data.outcome}`)
      }
      setDetail(null)
      setReloadKey((key) => key + 1)
    } catch (err) {
      if (handleAuthError(err)) return
      setError(err instanceof ApiError ? err.message : "Could not verify payment")
    } finally {
      setVerifyingId(null)
    }
  }

  return (
    <div>
      <PageHeader
        eyebrow="Sales"
        title="Payments"
        description="Monitor SSLCommerz and demo gateway transactions, failures, and refunds."
        actions={
          <Button variant="outline" onClick={() => setReloadKey((key) => key + 1)}>
            <RefreshCw className="size-4" /> Refresh
          </Button>
        }
      />

      {success ? (
        <div className="mb-4">
          <Alert tone="success">{success}</Alert>
        </div>
      ) : null}

      {error ? (
        <div className="mb-4">
          <Alert tone="error" title="Payment action notice">
            {error}
          </Alert>
        </div>
      ) : null}

      {stats ? (
        <div className="mb-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <Card className="p-4">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Collected</p>
              <span className="grid size-8 place-items-center rounded-lg bg-emerald-50 text-emerald-700">
                <Banknote className="size-4" />
              </span>
            </div>
            <p className="mt-2 text-2xl font-extrabold text-slate-900">{formatMoney(stats.totalCollected)}</p>
            <p className="mt-1 text-xs text-slate-500">{stats.counts.paid} paid transactions</p>
          </Card>

          <Card className="p-4">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Refunded</p>
              <span className="grid size-8 place-items-center rounded-lg bg-sky-50 text-sky-700">
                <RotateCcw className="size-4" />
              </span>
            </div>
            <p className="mt-2 text-2xl font-extrabold text-slate-900">{formatMoney(stats.totalRefunded)}</p>
            <p className="mt-1 text-xs text-slate-500">{stats.counts.refunded} refunded bookings</p>
          </Card>

          <Card className="p-4">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Success rate</p>
              <span className="grid size-8 place-items-center rounded-lg bg-brand-50 text-brand-700">
                <ShieldCheck className="size-4" />
              </span>
            </div>
            <p className="mt-2 text-2xl font-extrabold text-slate-900">{stats.successRate}%</p>
            <p className="mt-1 text-xs text-slate-500">
              {stats.byProvider.sslcommerz} SSLCommerz · {stats.byProvider.demo} demo
            </p>
          </Card>

          <Card className="p-4">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Failed / cancelled</p>
              <span className="grid size-8 place-items-center rounded-lg bg-rose-50 text-rose-600">
                <CreditCard className="size-4" />
              </span>
            </div>
            <p className="mt-2 text-2xl font-extrabold text-slate-900">
              {stats.counts.failed + stats.counts.cancelled}
            </p>
            <p className="mt-1 text-xs text-slate-500">{stats.counts.initiated} initiated / pending</p>
          </Card>
        </div>
      ) : null}

      <Card className="mb-4">
        <form
          onSubmit={(event) => {
            event.preventDefault()
            setAppliedSearch(search.trim())
            setPage(1)
          }}
          className="flex flex-wrap items-end gap-3 p-4"
        >
          <div className="w-full sm:w-44">
            <label htmlFor="pay-status" className="mb-1.5 block text-sm font-medium text-slate-700">
              Status
            </label>
            <Select
              id="pay-status"
              value={status}
              onChange={(event) => {
                setStatus(event.target.value as "" | PaymentStatus)
                setPage(1)
              }}
            >
              <option value="">All statuses</option>
              {Object.entries(PAYMENT_STATUS_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </Select>
          </div>

          <div className="w-full sm:w-44">
            <label htmlFor="pay-provider" className="mb-1.5 block text-sm font-medium text-slate-700">
              Provider
            </label>
            <Select
              id="pay-provider"
              value={provider}
              onChange={(event) => {
                setProvider(event.target.value as "" | PaymentProvider)
                setPage(1)
              }}
            >
              <option value="">All providers</option>
              {Object.entries(PAYMENT_PROVIDER_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </Select>
          </div>

          <div className="w-full sm:w-44">
            <label htmlFor="pay-method" className="mb-1.5 block text-sm font-medium text-slate-700">
              Method
            </label>
            <Select
              id="pay-method"
              value={method}
              onChange={(event) => {
                setMethod(event.target.value as "" | PaymentMethod)
                setPage(1)
              }}
            >
              <option value="">All methods</option>
              {PAYMENT_METHODS.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </Select>
          </div>

          <div className="w-full sm:w-60">
            <label htmlFor="pay-search" className="mb-1.5 block text-sm font-medium text-slate-700">
              PNR or Transaction ID
            </label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
              <Input
                id="pay-search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="PNR or txn id"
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
              setProvider("")
              setMethod("")
              setSearch("")
              setAppliedSearch("")
              setPage(1)
            }}
          >
            <RefreshCw className="size-4" /> Reset
          </Button>
        </form>
      </Card>

      <Card>
        {loading ? (
          <div className="grid place-items-center py-16">
            <Spinner />
          </div>
        ) : payments.length === 0 ? (
          <div className="p-5">
            <EmptyState
              icon={<CreditCard className="size-6" />}
              title="No payment transactions found"
              description="Try adjusting your status, provider, or search filter."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="table-base">
              <thead className="table-head">
                <tr>
                  <th>Transaction</th>
                  <th>PNR</th>
                  <th>Passenger</th>
                  <th>Provider / Method</th>
                  <th>Amount</th>
                  <th>Payment</th>
                  <th>Booking</th>
                  <th>Paid / Updated</th>
                  <th className="text-right">Details</th>
                </tr>
              </thead>
              <tbody>
                {payments.map((booking) => {
                  const payment = booking.payment
                  const payStatus = payment?.status
                  return (
                    <tr key={booking._id} className="table-row">
                      <td>
                        <span className="font-mono text-xs font-semibold text-slate-900">
                          {payment?.transactionId ?? payment?.tranId ?? "—"}
                        </span>
                      </td>
                      <td>
                        <span className="font-mono text-xs font-bold tracking-wider text-brand-800">
                          {booking.pnr}
                        </span>
                      </td>
                      <td>
                        <p className="font-medium text-slate-800">{booking.user?.name ?? "—"}</p>
                        <p className="text-[11px] text-slate-500">{booking.user?.email ?? ""}</p>
                      </td>
                      <td className="whitespace-nowrap">
                        <p className="text-xs font-semibold text-slate-800">
                          {payment?.provider ? PAYMENT_PROVIDER_LABELS[payment.provider] : "—"}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {paymentMethodLabel(payment?.method)}
                          {payment?.gatewayMethod ? ` · ${payment.gatewayMethod}` : ""}
                        </p>
                      </td>
                      <td className="whitespace-nowrap font-semibold text-slate-800">
                        {formatMoney(payment?.amount ?? booking.totalFare)}
                      </td>
                      <td>
                        <Badge tone={paymentTone(payStatus)}>
                          {payStatus ? PAYMENT_STATUS_LABELS[payStatus] : "—"}
                        </Badge>
                      </td>
                      <td>
                        <BookingStatusBadge status={booking.status} />
                      </td>
                      <td className="whitespace-nowrap text-xs text-slate-500">
                        {payment?.paidAt ? formatDateTime(payment.paidAt) : formatDateTime(booking.createdAt)}
                      </td>
                      <td className="text-right">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => setDetail(booking)}
                            className="inline-grid size-8 place-items-center rounded-lg text-slate-500 transition hover:bg-brand-50 hover:text-brand-800"
                            aria-label={`Inspect payment for ${booking.pnr}`}
                            title="Inspect payment"
                          >
                            <Eye className="size-4" />
                          </button>
                          {booking.status === "pending" &&
                          payment?.provider === "sslcommerz" &&
                          payment?.status === "initiated" &&
                          payment?.sessionKey !== "LOCAL-SIMULATOR" ? (
                            <button
                              type="button"
                              disabled={verifyingId === booking._id}
                              onClick={() => handleVerifySslcommerz(booking)}
                              className="inline-grid size-8 place-items-center rounded-lg text-slate-500 transition hover:bg-emerald-50 hover:text-emerald-700 disabled:opacity-50"
                              aria-label={`Verify payment for ${booking.pnr}`}
                              title="Verify SSLCommerz status"
                            >
                              <CheckCircle2 className="size-4" />
                            </button>
                          ) : null}
                          {isAdmin && (booking.status === "pending" || booking.status === "confirmed") ? (
                            <button
                              type="button"
                              onClick={() => setCancelling(booking)}
                              className="inline-grid size-8 place-items-center rounded-lg text-slate-500 transition hover:bg-rose-50 hover:text-rose-600"
                              aria-label={`Cancel booking ${booking.pnr}`}
                              title={booking.status === "pending" ? "Cancel unpaid booking" : "Cancel & refund"}
                            >
                              <XCircle className="size-4" />
                            </button>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}

        {meta && meta.totalPages > 1 ? (
          <div className="flex items-center justify-between gap-3 border-t border-slate-200 px-4 py-3">
            <p className="text-xs text-slate-500">
              Page {meta.page} of {meta.totalPages} ({meta.total} total)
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
        title={detail ? `Payment · ${detail.pnr}` : "Payment"}
        description={detail ? `${detail.trip.from.city} → ${detail.trip.to.city}` : undefined}
        size="lg"
        footer={
          detail ? (
            <>
              <Button variant="outline" onClick={() => setDetail(null)}>
                Close
              </Button>
              {detail.status === "pending" &&
              detail.payment?.provider === "sslcommerz" &&
              detail.payment?.status === "initiated" &&
              detail.payment?.sessionKey !== "LOCAL-SIMULATOR" ? (
                <Button
                  variant="outline"
                  loading={verifyingId === detail._id}
                  onClick={() => handleVerifySslcommerz(detail)}
                >
                  <CheckCircle2 className="size-4" /> Verify SSLCommerz
                </Button>
              ) : null}
              {isAdmin && (detail.status === "pending" || detail.status === "confirmed") ? (
                <Button variant="danger" onClick={() => setCancelling(detail)}>
                  <XCircle className="size-4" />{" "}
                  {detail.status === "pending" ? "Cancel unpaid booking" : "Cancel & refund"}
                </Button>
              ) : null}
            </>
          ) : null
        }
      >
        {detail ? (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-slate-50 px-4 py-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Payment status</p>
                <div className="mt-1">
                  <Badge tone={paymentTone(detail.payment?.status)}>
                    {detail.payment?.status ? PAYMENT_STATUS_LABELS[detail.payment.status] : "—"}
                  </Badge>
                </div>
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Booking status</p>
                <div className="mt-1">
                  <BookingStatusBadge status={detail.status} />
                </div>
              </div>
              <div className="text-right">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Amount</p>
                <p className="text-lg font-extrabold text-brand-800">
                  {formatMoney(detail.payment?.amount ?? detail.totalFare)}
                </p>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-xl border border-slate-200 p-3">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Gateway metadata</p>
                <dl className="mt-2 space-y-1.5 text-xs">
                  <div className="flex justify-between gap-3">
                    <dt className="text-slate-500">Provider</dt>
                    <dd className="font-semibold text-slate-800">
                      {detail.payment?.provider ? PAYMENT_PROVIDER_LABELS[detail.payment.provider] : "—"}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-slate-500">Method</dt>
                    <dd className="font-semibold text-slate-800">{paymentMethodLabel(detail.payment?.method)}</dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-slate-500">Transaction ID</dt>
                    <dd className="font-mono font-semibold text-slate-800">
                      {detail.payment?.transactionId ?? "—"}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-slate-500">SSLCommerz tran_id</dt>
                    <dd className="font-mono font-semibold text-slate-800">{detail.payment?.tranId ?? "—"}</dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-slate-500">Validation val_id</dt>
                    <dd className="font-mono font-semibold text-slate-800">{detail.payment?.valId ?? "—"}</dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-slate-500">Bank tran ID</dt>
                    <dd className="font-mono font-semibold text-slate-800">
                      {detail.payment?.gatewayTransactionId ?? "—"}
                    </dd>
                  </div>
                </dl>
              </div>

              <div className="rounded-xl border border-slate-200 p-3">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Customer & timeline</p>
                <dl className="mt-2 space-y-1.5 text-xs">
                  <div className="flex justify-between gap-3">
                    <dt className="text-slate-500">Customer</dt>
                    <dd className="font-semibold text-slate-800">{detail.user?.name ?? "—"}</dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-slate-500">Email</dt>
                    <dd className="font-semibold text-slate-800">{detail.user?.email ?? "—"}</dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-slate-500">Phone</dt>
                    <dd className="font-semibold text-slate-800">{detail.user?.phone ?? "—"}</dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-slate-500">Train</dt>
                    <dd className="font-semibold text-slate-800">
                      {detail.trip.train.name} ({detail.trip.train.number})
                    </dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-slate-500">Paid at</dt>
                    <dd className="font-semibold text-slate-800">
                      {detail.payment?.paidAt ? formatDateTime(detail.payment.paidAt) : "—"}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-slate-500">Refunded at</dt>
                    <dd className="font-semibold text-slate-800">
                      {detail.payment?.refundedAt ? formatDateTime(detail.payment.refundedAt) : "—"}
                    </dd>
                  </div>
                </dl>
              </div>
            </div>
          </div>
        ) : null}
      </Modal>
      <ConfirmDialog
        open={Boolean(cancelling)}
        title={cancelling?.status === "pending" ? "Cancel unpaid booking?" : "Cancel & refund this booking?"}
        description={
          cancelling?.status === "pending"
            ? `Booking ${cancelling?.pnr ?? ""} has no completed payment. Cancelling it will immediately release its locked seats.`
            : `Booking ${cancelling?.pnr ?? ""} will be cancelled, its seats released, and the payment marked as refunded.`
        }
        confirmLabel={cancelling?.status === "pending" ? "Cancel unpaid booking" : "Cancel & refund"}
        loading={cancelLoading}
        onCancel={() => setCancelling(null)}
        onConfirm={handleCancelBooking}
      />
    </div>
  )
}
