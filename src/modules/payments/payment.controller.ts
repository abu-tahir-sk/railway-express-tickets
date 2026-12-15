import type { Request, Response } from "express"
import { isValidObjectId } from "mongoose"

import { sendSuccess } from "../../utils/apiResponse.js"
import { asyncHandler } from "../../utils/asyncHandler.js"
import { AppError } from "../../utils/AppError.js"
import * as paymentService from "./payment.service.js"
import type { InitPaymentInput, ListPaymentsInput, LocalActionInput } from "./payment.schema.js"

export const listMine = asyncHandler(async (req: Request, res: Response) => {
  const query = req.query as unknown as ListPaymentsInput
  const { items, meta } = await paymentService.listMyPayments(req.user!.id, query)
  return sendSuccess(res, items, 200, meta)
})

export const myStats = asyncHandler(async (req: Request, res: Response) => {
  const data = await paymentService.getPaymentStats(req.user!.id)
  return sendSuccess(res, data)
})

export const listAll = asyncHandler(async (req: Request, res: Response) => {
  const query = req.query as unknown as ListPaymentsInput
  const { items, meta } = await paymentService.listAllPayments(query)
  return sendSuccess(res, items, 200, meta)
})

export const stats = asyncHandler(async (_req: Request, res: Response) => {
  const data = await paymentService.getPaymentStats()
  return sendSuccess(res, data)
})

export const verify = asyncHandler(async (req: Request, res: Response) => {
  const { bookingId } = req.params

  if (!isValidObjectId(bookingId)) {
    throw new AppError(404, "Booking not found")
  }

  const isStaff = req.user?.role === "admin" || req.user?.role === "operator"
  const data = await paymentService.verifySslcommerzBookingPayment(bookingId, req.user!.id, isStaff)
  return sendSuccess(res, data)
})

export const getByBookingId = asyncHandler(async (req: Request, res: Response) => {
  const { bookingId } = req.params

  if (!isValidObjectId(bookingId)) {
    throw new AppError(404, "Booking not found")
  }

  const isStaff = req.user?.role === "admin" || req.user?.role === "operator"
  const data = await paymentService.getPaymentByBookingId(bookingId, req.user!.id, isStaff)
  return sendSuccess(res, data)
})

export const init = asyncHandler(async (req: Request, res: Response) => {
  const { bookingId } = req.body as InitPaymentInput
  const result = await paymentService.initSslcommerzPayment(
    bookingId,
    req.user!.id,
    req.user?.role === "admin",
  )

  return sendSuccess(res, result, 201)
})

function gatewayPayload(req: Request): Record<string, string | undefined> {
  return { ...(req.query as Record<string, string | undefined>), ...(req.body as Record<string, string | undefined>) }
}

function redirectToClient(res: Response, result: paymentService.GatewayResult): void {
  const url = result.bookingId
    ? paymentService.clientBookingUrl(result.bookingId, result)
    : paymentService.clientBookingsUrl(result)

  res.redirect(303, url)
}

function callback(outcome: paymentService.GatewayOutcome) {
  return asyncHandler(async (req: Request, res: Response) => {
    try {
      const result = await paymentService.completeSslcommerzPayment(gatewayPayload(req), outcome)
      redirectToClient(res, result)
    } catch (error) {
      const reason = error instanceof AppError ? error.message : "Could not verify the payment"
      redirectToClient(res, { outcome: "failed", reason })
    }
  })
}

export const success = callback("success")
export const fail = callback("failed")
export const cancel = callback("cancelled")

export const ipn = asyncHandler(async (req: Request, res: Response) => {
  try {
    const payload = gatewayPayload(req)
    await paymentService.completeSslcommerzPayment(payload, paymentService.gatewayOutcome(payload))
    return res.status(200).json({ success: true, message: "IPN processed" })
  } catch (error) {
    const message = error instanceof Error ? error.message : "IPN processing failed"
    return res.status(500).json({ success: false, message })
  }
})

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;")
}

export const localCheckout = asyncHandler(async (req: Request, res: Response) => {
  const tranId = String(req.query.tran_id ?? "")

  try {
    const checkout = await paymentService.getLocalCheckout(tranId)

    res.setHeader("Content-Type", "text/html; charset=utf-8")
    return res.send(`<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>SSLCommerz local simulator</title>
    <style>
      :root { color-scheme: light; }
      * { box-sizing: border-box; }
      body { margin: 0; min-height: 100vh; display: grid; place-items: center; padding: 24px;
        font-family: ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif;
        background: #0f172a; color: #0f172a; }
      .card { width: 100%; max-width: 420px; background: #fff; border-radius: 20px; overflow: hidden;
        box-shadow: 0 24px 60px rgba(2, 6, 23, 0.45); }
      .head { background: linear-gradient(135deg, #b91c1c, #7f1d1d); padding: 20px 22px; color: #fff; }
      .head p { margin: 0; font-size: 11px; letter-spacing: 0.18em; text-transform: uppercase; opacity: 0.75; }
      .head h1 { margin: 6px 0 0; font-size: 20px; }
      .body { padding: 22px; }
      .warn { background: #fffbeb; border: 1px solid #fde68a; color: #92400e; border-radius: 12px;
        padding: 10px 12px; font-size: 12px; line-height: 1.5; }
      .row { display: flex; justify-content: space-between; gap: 12px; font-size: 14px; padding: 8px 0;
        border-bottom: 1px dashed #e2e8f0; }
      .row span:first-child { color: #64748b; }
      .row strong { font-family: ui-monospace, monospace; }
      .amount { display: flex; justify-content: space-between; align-items: baseline; margin-top: 18px;
        font-size: 15px; }
      .amount strong { font-size: 26px; color: #7f1d1d; }
      .actions { display: grid; gap: 10px; margin-top: 20px; }
      button { border: 0; border-radius: 12px; padding: 13px 16px; font-size: 15px; font-weight: 700;
        cursor: pointer; }
      .pay { background: #15803d; color: #fff; }
      .fail { background: #dc2626; color: #fff; }
      .cancel { background: #f1f5f9; color: #475569; }
      .foot { margin: 14px 0 0; text-align: center; font-size: 11px; color: #94a3b8; }
    </style>
  </head>
  <body>
    <main class="card">
      <div class="head">
        <p>SSLCommerz · local simulator</p>
        <h1>Secure checkout</h1>
      </div>
      <div class="body">
        <div class="warn">
          The real SSLCommerz sandbox host is unreachable from this network. This page simulates the
          hosted checkout so you can test the full flow. <strong>No real money is charged.</strong>
        </div>
        <div class="row"><span>Booking PNR</span><strong>${escapeHtml(checkout.pnr)}</strong></div>
        <div class="row"><span>Transaction</span><strong>${escapeHtml(tranId)}</strong></div>
        <div class="amount"><span>Total payable</span><strong>₹${checkout.amount.toLocaleString("en-IN")}</strong></div>
        <form class="actions" method="post" action="/api/v1/payments/sslcommerz/local-pay">
          <input type="hidden" name="tran_id" value="${escapeHtml(tranId)}" />
          <button class="pay" type="submit">Pay ₹${checkout.amount.toLocaleString("en-IN")} (simulate)</button>
        </form>
        <form class="actions" method="post" action="/api/v1/payments/sslcommerz/local-fail">
          <input type="hidden" name="tran_id" value="${escapeHtml(tranId)}" />
          <button class="fail" type="submit">Simulate failure</button>
        </form>
        <form class="actions" method="post" action="/api/v1/payments/sslcommerz/local-cancel">
          <input type="hidden" name="tran_id" value="${escapeHtml(tranId)}" />
          <button class="cancel" type="submit">Cancel payment</button>
        </form>
        <p class="foot">Local development only · not a real payment gateway</p>
      </div>
    </main>
  </body>
</html>`)
  } catch {
    res.setHeader("Content-Type", "text/html; charset=utf-8")
    return res.status(404).send(`<!doctype html><html><body style="font-family:sans-serif;padding:40px">
      <h1>Checkout unavailable</h1><p>This simulated checkout link has expired. Return to your booking and try again.</p>
    </body></html>`)
  }
})

export const localPay = asyncHandler(async (req: Request, res: Response) => {
  const { tran_id: tranId } = req.body as LocalActionInput

  try {
    const result = await paymentService.completeLocalPayment(tranId, req.user!.id, req.user?.role === "admin")
    const url = new URL(paymentService.clientBookingUrl(result.bookingId ?? "", result))
    url.searchParams.set("simulated", "1")
    return res.redirect(303, url.toString())
  } catch (error) {
    const reason = error instanceof AppError ? error.message : "The simulated payment failed"
    return res.redirect(303, paymentService.clientBookingsUrl({ outcome: "failed", reason }))
  }
})

export const localFail = asyncHandler(async (req: Request, res: Response) => {
  const { tran_id: tranId } = req.body as LocalActionInput

  try {
    const result = await paymentService.failLocalPayment(tranId, req.user!.id, req.user?.role === "admin")
    const url = new URL(paymentService.clientBookingUrl(result.bookingId ?? "", result))
    url.searchParams.set("simulated", "1")
    return res.redirect(303, url.toString())
  } catch (error) {
    const reason = error instanceof AppError ? error.message : "The simulated payment failed"
    return res.redirect(303, paymentService.clientBookingsUrl({ outcome: "failed", reason }))
  }
})

export const localCancel = asyncHandler(async (req: Request, res: Response) => {
  const { tran_id: tranId } = req.body as LocalActionInput

  try {
    const result = await paymentService.cancelLocalPayment(tranId, req.user!.id, req.user?.role === "admin")
    return res.redirect(303, paymentService.clientBookingUrl(result.bookingId ?? "", result))
  } catch (error) {
    const reason = error instanceof AppError ? error.message : "The simulated payment could not be cancelled"
    return res.redirect(303, paymentService.clientBookingsUrl({ outcome: "failed", reason }))
  }
})
