import { Router } from "express"

import { authenticate, authorize } from "../../middlewares/auth.js"
import { validate } from "../../middlewares/validate.js"
import * as paymentController from "./payment.controller.js"
import { initPaymentSchema, listPaymentsSchema, localActionSchema } from "./payment.schema.js"

const router = Router()

// Authenticated payment history, stats, and status lookup.
router.get("/my", authenticate, validate(listPaymentsSchema, "query"), paymentController.listMine)
router.get("/my/stats", authenticate, paymentController.myStats)
router.get(
  "/stats",
  authenticate,
  authorize("admin", "operator"),
  paymentController.stats,
)
router.get(
  "/",
  authenticate,
  authorize("admin", "operator"),
  validate(listPaymentsSchema, "query"),
  paymentController.listAll,
)
router.get("/booking/:bookingId", authenticate, paymentController.getByBookingId)
router.post("/sslcommerz/verify/:bookingId", authenticate, paymentController.verify)

// Called by the browser while starting a hosted checkout (authenticated).
router.post("/sslcommerz/init", authenticate, validate(initPaymentSchema), paymentController.init)

// Called by SSLCommerz server-to-server and by the customer's browser on return.
// These endpoints are public but every success is re-verified with SSLCommerz.
router.post("/sslcommerz/ipn", paymentController.ipn)
router.post("/sslcommerz/success", paymentController.success)
router.get("/sslcommerz/success", paymentController.success)
router.post("/sslcommerz/fail", paymentController.fail)
router.get("/sslcommerz/fail", paymentController.fail)
router.post("/sslcommerz/cancel", paymentController.cancel)
router.get("/sslcommerz/cancel", paymentController.cancel)

// Development-only fallback used when the SSLCommerz sandbox host is unreachable.
router.get("/sslcommerz/local-checkout", paymentController.localCheckout)
router.post(
  "/sslcommerz/local-pay",
  authenticate,
  validate(localActionSchema),
  paymentController.localPay,
)
router.post(
  "/sslcommerz/local-fail",
  authenticate,
  validate(localActionSchema),
  paymentController.localFail,
)
router.post(
  "/sslcommerz/local-cancel",
  authenticate,
  validate(localActionSchema),
  paymentController.localCancel,
)

export default router
