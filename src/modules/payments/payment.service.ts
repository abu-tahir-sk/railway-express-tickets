import { randomBytes } from "node:crypto"

import { env } from "../../config/env.js"
import { Booking, type BookingDocument, type PaymentMethod } from "../../models/booking.model.js"
import { User } from "../../models/user.model.js"
import { buildPaginationMeta, type PaginationMeta } from "../../utils/apiResponse.js"
import { AppError } from "../../utils/AppError.js"
import { escapeRegex } from "../../utils/escapeRegex.js"
import { confirmBookingPayment } from "../bookings/booking.service.js"
import type { ListPaymentsInput } from "./payment.schema.js"

const SANDBOX_BASE = "https://sandbox.sslcommerz.com"
const LIVE_BASE = "https://securepay.sslcommerz.com"
const LOCAL_SIMULATOR_SESSION = "LOCAL-SIMULATOR"

export type GatewayOutcome = "success" | "failed" | "cancelled"

export interface GatewayResult {
  bookingId?: string
  outcome: GatewayOutcome | "expired" | "not_found"
  reason?: string
}

interface SslcommerzInitResponse {
  status?: string
  failedreason?: string
  sessionkey?: string
  GatewayPageURL?: string
}

interface SslcommerzValidationResponse {
  status?: string
  tran_id?: string
  val_id?: string
  amount?: string
  currency?: string
  card_type?: string
  bank_tran_id?: string
  risk_level?: string | number
  risk_title?: string
}

export interface GatewayPayload {
  tran_id?: string
  val_id?: string
  status?: string
  amount?: string
  currency?: string
  bank_tran_id?: string
  card_type?: string
  risk_level?: string | number
}

/**
 * SSLCommerz requires `tran_id` to be unique for every checkout attempt, so a
 * retry after a failed payment cannot reuse the PNR. We keep the PNR as a
 * readable prefix (max 30 characters) and store the full id on the booking.
 */
function newTranId(pnr: string): string {
  return `${pnr}${Date.now().toString(36)}${randomBytes(2).toString("hex")}`.toUpperCase().slice(0, 30)
}

/** Maps the `status` field SSLCommerz sends to the IPN to a gateway outcome. */
export function gatewayOutcome(payload: GatewayPayload): GatewayOutcome {
  const status = (payload.status ?? "").toUpperCase()

  if (status === "CANCELLED") return "cancelled"
  if (status === "VALID" || status === "VALIDATED") return "success"

  // FAILED, UNATTEMPTED, EXPIRED, or anything unknown: treat as a failed payment.
  return status ? "failed" : "success"
}

function gatewayBase(): string {
  return env.sslcommerzSandbox ? SANDBOX_BASE : LIVE_BASE
}

function callbackUrl(path: string): string {
  return `${env.API_PUBLIC_URL.replace(/\/+$/, "")}/api/v1/payments/sslcommerz/${path}`
}

function mapGatewayMethod(cardType?: string): PaymentMethod {
  const value = (cardType ?? "").toLowerCase()

  if (value.includes("mobile") || value.includes("wallet") || value.includes("bkash") || value.includes("nagad")) {
    return "wallet"
  }
  if (value.includes("internet") || value.includes("bank")) {
    return "netbanking"
  }
  return "card"
}

export async function initSslcommerzPayment(
  bookingId: string,
  userId: string,
  isAdmin: boolean,
): Promise<{ gatewayPageUrl: string; sessionKey: string }> {
  const booking = await Booking.findById(bookingId)

  if (!booking) {
    throw new AppError(404, "Booking not found")
  }

  if (!isAdmin && booking.user.toString() !== userId) {
    throw new AppError(403, "You can only pay for your own bookings")
  }

  if (booking.status === "confirmed") {
    throw new AppError(409, "This booking is already paid")
  }

  if (booking.status !== "pending") {
    throw new AppError(409, `This booking is ${booking.status}`)
  }

  if (booking.expiresAt && booking.expiresAt.getTime() <= Date.now()) {
    throw new AppError(410, "The seat lock expired. Please book again.")
  }

  const customer = await User.findById(booking.user).select("name email phone")
  const tranId = newTranId(booking.pnr)

  const body = new URLSearchParams({
    store_id: env.SSLCOMMERZ_STORE_ID,
    store_passwd: env.SSLCOMMERZ_STORE_PASSWORD,
    total_amount: booking.totalFare.toFixed(2),
    currency: env.SSLCOMMERZ_CURRENCY,
    tran_id: tranId,
    product_category: "travel",
    product_name: `Train ticket ${booking.pnr}`,
    product_profile: "general",
    success_url: callbackUrl("success"),
    fail_url: callbackUrl("fail"),
    cancel_url: callbackUrl("cancel"),
    ipn_url: callbackUrl("ipn"),
    cus_name: customer?.name ?? booking.passengers[0]?.name ?? "Railway Passenger",
    cus_email: customer?.email ?? "passenger@railway.test",
    cus_phone: booking.contactPhone ?? customer?.phone ?? "9999999999",
    cus_add1: "India",
    cus_city: "New Delhi",
    cus_state: "Delhi",
    cus_postcode: "110001",
    cus_country: "India",
    shipping_method: "NO",
    num_of_item: String(booking.passengers.length),
  })

  let payload: SslcommerzInitResponse

  try {
    const response = await fetch(`${gatewayBase()}/gwprocess/v4/api.php`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body,
      signal: AbortSignal.timeout(6_000),
    })

    payload = (await response.json()) as SslcommerzInitResponse
  } catch {
    // The sandbox host is geo-restricted on some networks. In local development
    // we fall back to a clearly-labelled simulator so the checkout flow can
    // still be exercised end to end. Production always requires the real host.
    if (!env.isProd && env.sslcommerzSandbox) {
      booking.payment = {
        provider: "sslcommerz",
        status: "initiated",
        transactionId: tranId,
        tranId,
        sessionKey: LOCAL_SIMULATOR_SESSION,
        amount: booking.totalFare,
      }
      await booking.save()

      const gatewayPageUrl = `${env.API_PUBLIC_URL.replace(/\/+$/, "")}/api/v1/payments/sslcommerz/local-checkout?tran_id=${encodeURIComponent(tranId)}`

      return { gatewayPageUrl, sessionKey: LOCAL_SIMULATOR_SESSION }
    }

    throw new AppError(502, "Could not reach the SSLCommerz payment gateway. Please try again.")
  }

  if (payload.status !== "SUCCESS" || !payload.GatewayPageURL || !payload.sessionkey) {
    throw new AppError(
      502,
      payload.failedreason || "SSLCommerz rejected the payment request. Check the store credentials.",
    )
  }

  booking.payment = {
    provider: "sslcommerz",
    status: "initiated",
    transactionId: tranId,
    tranId,
    sessionKey: payload.sessionkey,
    gatewayPageUrl: payload.GatewayPageURL,
    amount: booking.totalFare,
  }
  await booking.save()

  return { gatewayPageUrl: payload.GatewayPageURL, sessionKey: payload.sessionkey }
}

async function validateGatewayPayment(valId: string): Promise<SslcommerzValidationResponse> {
  const query = new URLSearchParams({
    val_id: valId,
    store_id: env.SSLCOMMERZ_STORE_ID,
    store_passwd: env.SSLCOMMERZ_STORE_PASSWORD,
    format: "json",
    v: "1",
  })

  try {
    const response = await fetch(`${gatewayBase()}/validator/api/validationserverAPI.php?${query.toString()}`, {
      signal: AbortSignal.timeout(10_000),
    })
    return (await response.json()) as SslcommerzValidationResponse
  } catch {
    throw new AppError(502, "Could not verify the payment with SSLCommerz")
  }
}

function amountsMatch(expected: number, received: unknown): boolean {
  const value = Number(received)
  return Number.isFinite(value) && Math.abs(value - expected) <= 0.01
}

async function recordGatewayFailure(
  booking: BookingDocument,
  payload: GatewayPayload,
  status: "failed" | "cancelled" = "failed",
): Promise<void> {
  booking.payment.provider = "sslcommerz"
  booking.payment.status = status
  if (payload.val_id) booking.payment.valId = payload.val_id
  if (payload.bank_tran_id) booking.payment.gatewayTransactionId = payload.bank_tran_id
  if (payload.card_type) booking.payment.gatewayMethod = payload.card_type
  await booking.save()
}

export async function completeSslcommerzPayment(
  payload: GatewayPayload,
  outcome: GatewayOutcome,
): Promise<GatewayResult> {
  if (!payload.tran_id) {
    return { outcome: "not_found", reason: "Missing transaction id" }
  }

  const tranId = payload.tran_id.trim()

  // New checkouts store a unique `tran_id` on the booking; older ones used the
  // PNR directly, so accept both.
  const booking = await Booking.findOne({
    $or: [
      { pnr: tranId.toUpperCase() },
      { "payment.tranId": tranId },
      { "payment.transactionId": tranId },
    ],
  })

  if (!booking) {
    return { outcome: "not_found", reason: "Booking not found for this transaction" }
  }

  if (booking.status === "confirmed") {
    return { bookingId: booking._id.toString(), outcome: "success" }
  }

  if (booking.status !== "pending") {
    return { bookingId: booking._id.toString(), outcome: "expired", reason: `Booking is ${booking.status}` }
  }

  if (outcome !== "success") {
    await recordGatewayFailure(booking, payload, outcome === "cancelled" ? "cancelled" : "failed")
    return { bookingId: booking._id.toString(), outcome }
  }

  if (!payload.val_id) {
    await recordGatewayFailure(booking, payload)
    return { bookingId: booking._id.toString(), outcome: "failed", reason: "Missing payment validation id" }
  }

  let validation: SslcommerzValidationResponse

  try {
    validation = await validateGatewayPayment(payload.val_id)
  } catch (error) {
    const reason = error instanceof Error ? error.message : "Could not verify the payment with SSLCommerz"
    await recordGatewayFailure(booking, payload)
    return { bookingId: booking._id.toString(), outcome: "failed", reason }
  }

  if (validation.status !== "VALID" && validation.status !== "VALIDATED") {
    await recordGatewayFailure(booking, payload)
    return {
      bookingId: booking._id.toString(),
      outcome: "failed",
      reason: `SSLCommerz returned ${validation.status ?? "an unknown status"}`,
    }
  }

  const expectedTranId = booking.payment?.tranId ?? booking.pnr
  const tranIdMatches =
    validation.tran_id === expectedTranId || (validation.tran_id ?? "").toUpperCase() === booking.pnr

  if (!tranIdMatches) {
    await recordGatewayFailure(booking, payload)
    return { bookingId: booking._id.toString(), outcome: "failed", reason: "Transaction mismatch" }
  }

  if (!amountsMatch(booking.totalFare, validation.amount)) {
    await recordGatewayFailure(booking, payload)
    return { bookingId: booking._id.toString(), outcome: "failed", reason: "Paid amount does not match the fare" }
  }

  if (validation.currency && validation.currency.toUpperCase() !== env.SSLCOMMERZ_CURRENCY) {
    await recordGatewayFailure(booking, payload)
    return { bookingId: booking._id.toString(), outcome: "failed", reason: "Currency mismatch" }
  }

  if (Number(validation.risk_level ?? 0) !== 0) {
    await recordGatewayFailure(booking, payload)
    return {
      bookingId: booking._id.toString(),
      outcome: "failed",
      reason: validation.risk_title || "Payment flagged for manual review",
    }
  }

  try {
    await confirmBookingPayment(
      booking._id.toString(),
      {
        method: mapGatewayMethod(validation.card_type ?? payload.card_type),
        provider: "sslcommerz",
        status: "paid",
        transactionId: validation.bank_tran_id ?? payload.bank_tran_id ?? payload.val_id,
        tranId: booking.payment?.tranId ?? tranId,
        valId: validation.val_id ?? payload.val_id,
        gatewayTransactionId: validation.bank_tran_id ?? payload.bank_tran_id,
        gatewayMethod: validation.card_type ?? payload.card_type,
        amount: Number(validation.amount),
        paidAt: new Date(),
      },
      booking.totalFare,
    )
  } catch (error) {
    if (error instanceof AppError && error.statusCode === 410) {
      return { bookingId: booking._id.toString(), outcome: "expired", reason: error.message }
    }
    throw error
  }

  return { bookingId: booking._id.toString(), outcome: "success" }
}

export function clientBookingUrl(bookingId: string, result: GatewayResult): string {
  const url = new URL(`/bookings/${bookingId}`, env.CLIENT_URL.replace(/\/+$/, ""))
  url.searchParams.set("payment", result.outcome)

  if (result.reason) {
    url.searchParams.set("reason", result.reason)
  }

  return url.toString()
}

export function clientBookingsUrl(result: GatewayResult): string {
  const url = new URL("/bookings", env.CLIENT_URL.replace(/\/+$/, ""))
  url.searchParams.set("payment", result.outcome)

  if (result.reason) {
    url.searchParams.set("reason", result.reason)
  }

  return url.toString()
}

function assertLocalSimulatorEnabled(): void {
  if (env.isProd || !env.sslcommerzSandbox) {
    throw new AppError(404, "The local payment simulator is disabled")
  }
}

async function findSimulatorBooking(tranId: string): Promise<BookingDocument | null> {
  return Booking.findOne({
    "payment.tranId": tranId,
    "payment.sessionKey": LOCAL_SIMULATOR_SESSION,
  })
}

function assertBookingOwner(booking: BookingDocument, userId: string, isAdmin: boolean): void {
  if (!isAdmin && booking.user.toString() !== userId) {
    throw new AppError(403, "You can only manage payments for your own bookings")
  }
}

export interface LocalCheckout {
  bookingId: string
  pnr: string
  amount: number
}

export async function getLocalCheckout(tranId: string): Promise<LocalCheckout> {
  assertLocalSimulatorEnabled()

  const booking = await findSimulatorBooking(tranId)

  if (!booking || booking.status !== "pending") {
    throw new AppError(404, "This simulated checkout is no longer available")
  }

  return { bookingId: booking._id.toString(), pnr: booking.pnr, amount: booking.totalFare }
}

export async function completeLocalPayment(
  tranId: string,
  userId: string,
  isAdmin: boolean,
): Promise<GatewayResult> {
  assertLocalSimulatorEnabled()

  const booking = await findSimulatorBooking(tranId)

  if (!booking) {
    throw new AppError(404, "This simulated checkout is no longer available")
  }

  assertBookingOwner(booking, userId, isAdmin)

  if (booking.status === "confirmed") {
    return { bookingId: booking._id.toString(), outcome: "success" }
  }

  if (booking.status !== "pending") {
    return { bookingId: booking._id.toString(), outcome: "expired", reason: `Booking is ${booking.status}` }
  }

  try {
    await confirmBookingPayment(
      booking._id.toString(),
      {
        method: "card",
        provider: "sslcommerz",
        status: "paid",
        transactionId: `LOCAL-${booking.pnr}`,
        tranId,
        gatewayTransactionId: `LOCAL-${booking.pnr}`,
        gatewayMethod: "Local simulator (SSLCommerz sandbox unreachable)",
        amount: booking.totalFare,
        paidAt: new Date(),
      },
      booking.totalFare,
    )
  } catch (error) {
    if (error instanceof AppError && error.statusCode === 410) {
      return { bookingId: booking._id.toString(), outcome: "expired", reason: error.message }
    }
    throw error
  }

  return { bookingId: booking._id.toString(), outcome: "success" }
}

export async function failLocalPayment(
  tranId: string,
  userId: string,
  isAdmin: boolean,
): Promise<GatewayResult> {
  assertLocalSimulatorEnabled()

  const booking = await findSimulatorBooking(tranId)

  if (!booking) {
    throw new AppError(404, "This simulated checkout is no longer available")
  }

  assertBookingOwner(booking, userId, isAdmin)

  if (booking.status === "confirmed") {
    return { bookingId: booking._id.toString(), outcome: "success" }
  }

  if (booking.status !== "pending") {
    return { bookingId: booking._id.toString(), outcome: "expired", reason: `Booking is ${booking.status}` }
  }

  await recordGatewayFailure(
    booking,
    { tran_id: tranId, card_type: "Local simulator (simulated failure)" },
    "failed",
  )

  return {
    bookingId: booking._id.toString(),
    outcome: "failed",
    reason: "Simulated payment failure. You can retry before the seat lock expires.",
  }
}

export async function cancelLocalPayment(
  tranId: string,
  userId: string,
  isAdmin: boolean,
): Promise<GatewayResult> {
  assertLocalSimulatorEnabled()

  const booking = await findSimulatorBooking(tranId)

  if (!booking) {
    throw new AppError(404, "This simulated checkout is no longer available")
  }

  assertBookingOwner(booking, userId, isAdmin)

  if (booking.status === "confirmed") {
    return { bookingId: booking._id.toString(), outcome: "success" }
  }

  if (booking.status !== "pending") {
    return { bookingId: booking._id.toString(), outcome: "expired", reason: `Booking is ${booking.status}` }
  }

  await recordGatewayFailure(booking, { tran_id: tranId }, "cancelled")

  return { bookingId: booking._id.toString(), outcome: "cancelled" }
}

function paymentTripPopulate() {
  return {
    path: "trip",
    select: "departureAt arrivalAt train from to",
    populate: [
      { path: "train", select: "name number type" },
      { path: "from", select: "name code city" },
      { path: "to", select: "name code city" },
    ],
  }
}

export async function getPaymentByBookingId(bookingId: string, userId: string, isStaff: boolean) {
  const booking = await Booking.findById(bookingId).select("pnr user status totalFare expiresAt payment createdAt updatedAt")

  if (!booking) {
    throw new AppError(404, "Booking not found")
  }

  if (!isStaff && booking.user.toString() !== userId) {
    throw new AppError(403, "You can only view payments for your own bookings")
  }

  return {
    bookingId: booking._id.toString(),
    pnr: booking.pnr,
    bookingStatus: booking.status,
    totalFare: booking.totalFare,
    expiresAt: booking.expiresAt,
    payment: booking.payment,
    updatedAt: booking.updatedAt,
  }
}

export async function listMyPayments(
  userId: string,
  input: ListPaymentsInput,
): Promise<{ items: BookingDocument[]; meta: PaginationMeta }> {
  const filter: Record<string, unknown> = {
    user: userId,
    "payment.status": { $exists: true },
  }

  if (input.status) {
    filter["payment.status"] = input.status
  }

  if (input.provider) {
    filter["payment.provider"] = input.provider
  }

  if (input.method) {
    filter["payment.method"] = input.method
  }

  if (input.search) {
    const pattern = new RegExp(escapeRegex(input.search), "i")
    filter.$or = [
      { pnr: pattern },
      { "payment.transactionId": pattern },
      { "payment.tranId": pattern },
      { "payment.gatewayTransactionId": pattern },
    ]
  }

  const skip = (input.page - 1) * input.limit

  const [items, total] = await Promise.all([
    Booking.find(filter)
      .select("pnr trip passengers seatNumbers totalFare status payment expiresAt cancelledAt createdAt updatedAt")
      .populate(paymentTripPopulate())
      .sort({ "payment.paidAt": -1, updatedAt: -1 })
      .skip(skip)
      .limit(input.limit),
    Booking.countDocuments(filter),
  ])

  return { items, meta: buildPaginationMeta(input.page, input.limit, total) }
}

export async function listAllPayments(
  input: ListPaymentsInput,
): Promise<{ items: BookingDocument[]; meta: PaginationMeta }> {
  const filter: Record<string, unknown> = {
    "payment.status": { $exists: true },
  }

  if (input.status) {
    filter["payment.status"] = input.status
  }

  if (input.provider) {
    filter["payment.provider"] = input.provider
  }

  if (input.method) {
    filter["payment.method"] = input.method
  }

  if (input.search) {
    const pattern = new RegExp(escapeRegex(input.search), "i")
    filter.$or = [
      { pnr: pattern },
      { "payment.transactionId": pattern },
      { "payment.tranId": pattern },
      { "payment.gatewayTransactionId": pattern },
    ]
  }

  const skip = (input.page - 1) * input.limit

  const [items, total] = await Promise.all([
    Booking.find(filter)
      .select("pnr user trip seatNumbers totalFare status payment expiresAt cancelledAt createdAt updatedAt")
      .populate("user", "name email phone")
      .populate(paymentTripPopulate())
      .sort({ "payment.paidAt": -1, updatedAt: -1 })
      .skip(skip)
      .limit(input.limit),
    Booking.countDocuments(filter),
  ])

  return { items, meta: buildPaginationMeta(input.page, input.limit, total) }
}

export interface PaymentStats {
  currency: string
  totalCollected: number
  totalRefunded: number
  netRevenue: number
  successRate: number
  counts: {
    total: number
    paid: number
    refunded: number
    initiated: number
    failed: number
    cancelled: number
  }
  byProvider: {
    sslcommerz: number
    demo: number
  }
}

export async function getPaymentStats(userId?: string): Promise<PaymentStats> {
  const matchBase: Record<string, unknown> = { "payment.status": { $exists: true } }
  if (userId) {
    const { Types } = await import("mongoose")
    matchBase.user = new Types.ObjectId(userId)
  }

  const [statusAgg, providerAgg] = await Promise.all([
    Booking.aggregate<{ _id: string; count: number; amount: number }>([
      { $match: matchBase },
      {
        $group: {
          _id: "$payment.status",
          count: { $sum: 1 },
          amount: { $sum: { $ifNull: ["$payment.amount", "$totalFare"] } },
        },
      },
    ]),
    Booking.aggregate<{ _id: string; count: number }>([
      { $match: { ...matchBase, "payment.status": "paid" } },
      { $group: { _id: "$payment.provider", count: { $sum: 1 } } },
    ]),
  ])

  const byStatus = (status: string) => statusAgg.find((row) => row._id === status)
  const paid = byStatus("paid")
  const refunded = byStatus("refunded")
  const initiated = byStatus("initiated")
  const failed = byStatus("failed")
  const cancelled = byStatus("cancelled")

  const totalCollected = paid?.amount ?? 0
  const totalRefunded = refunded?.amount ?? 0
  const totalCount = statusAgg.reduce((sum, row) => sum + row.count, 0)
  const paidCount = paid?.count ?? 0
  const refundedCount = refunded?.count ?? 0
  const failedCount = failed?.count ?? 0
  const cancelledCount = cancelled?.count ?? 0
  const attemptedCount = paidCount + refundedCount + failedCount + cancelledCount
  const successRate = attemptedCount > 0 ? Math.round(((paidCount + refundedCount) / attemptedCount) * 100) : 0

  const providerCount = (provider: string) => providerAgg.find((row) => row._id === provider)?.count ?? 0

  return {
    currency: env.SSLCOMMERZ_CURRENCY,
    totalCollected,
    totalRefunded,
    netRevenue: totalCollected,
    successRate,
    counts: {
      total: totalCount,
      paid: paidCount,
      refunded: refundedCount,
      initiated: initiated?.count ?? 0,
      failed: failedCount,
      cancelled: cancelledCount,
    },
    byProvider: {
      sslcommerz: providerCount("sslcommerz"),
      demo: providerCount("demo"),
    },
  }
}

export async function verifySslcommerzBookingPayment(
  bookingId: string,
  userId: string,
  isStaff: boolean,
): Promise<GatewayResult & { bookingStatus: string; paymentStatus?: string }> {
  const booking = await Booking.findById(bookingId)

  if (!booking) {
    throw new AppError(404, "Booking not found")
  }

  if (!isStaff && booking.user.toString() !== userId) {
    throw new AppError(403, "You can only verify payments for your own bookings")
  }

  if (booking.status === "confirmed") {
    return {
      bookingId: booking._id.toString(),
      bookingStatus: booking.status,
      paymentStatus: booking.payment?.status,
      outcome: "success",
    }
  }

  if (booking.status !== "pending") {
    return {
      bookingId: booking._id.toString(),
      bookingStatus: booking.status,
      paymentStatus: booking.payment?.status,
      outcome: "expired",
      reason: `Booking is ${booking.status}`,
    }
  }

  if (!booking.payment?.tranId || booking.payment?.sessionKey === LOCAL_SIMULATOR_SESSION) {
    return {
      bookingId: booking._id.toString(),
      bookingStatus: booking.status,
      paymentStatus: booking.payment?.status,
      outcome: booking.payment?.status === "cancelled" ? "cancelled" : "failed",
      reason:
        booking.payment?.sessionKey === LOCAL_SIMULATOR_SESSION
          ? "Local simulator payments must be completed on the simulator checkout page."
          : "No SSLCommerz transaction has been initiated for this booking yet.",
    }
  }

  const query = new URLSearchParams({
    tran_id: booking.payment.tranId,
    store_id: env.SSLCOMMERZ_STORE_ID,
    store_passwd: env.SSLCOMMERZ_STORE_PASSWORD,
    format: "json",
  })

  let responseData: { APIConnect?: string; element?: GatewayPayload[] }

  try {
    const response = await fetch(
      `${gatewayBase()}/validator/api/merchantTransIDvalidationAPI.php?${query.toString()}`,
      { signal: AbortSignal.timeout(10_000) },
    )
    responseData = (await response.json()) as { APIConnect?: string; element?: GatewayPayload[] }
  } catch {
    throw new AppError(502, "Could not reach SSLCommerz to verify this transaction")
  }

  const elements = Array.isArray(responseData.element) ? responseData.element : []
  const match =
    elements.find((el) => el.status === "VALID" || el.status === "VALIDATED") ?? elements[0]

  if (!match) {
    return {
      bookingId: booking._id.toString(),
      bookingStatus: booking.status,
      paymentStatus: booking.payment?.status,
      outcome: "failed",
      reason: "No completed transaction found on SSLCommerz yet.",
    }
  }

  const outcome = gatewayOutcome(match)
  const result = await completeSslcommerzPayment(match, outcome)
  const updated = await Booking.findById(booking._id).select("status payment.status")

  return {
    ...result,
    bookingStatus: updated?.status ?? booking.status,
    paymentStatus: updated?.payment?.status ?? booking.payment?.status,
  }
}
