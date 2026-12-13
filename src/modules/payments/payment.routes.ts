import { Router } from "express"

import { authenticate } from "../../middlewares/auth.js"
import { validate } from "../../middlewares/validate.js"
import * as paymentController from "./payment.controller.js"
import { initPaymentSchema } from "./payment.schema.js"

const router = Router()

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
router.post("/sslcommerz/local-pay", authenticate, paymentController.localPay)
router.post("/sslcommerz/local-cancel", authenticate, paymentController.localCancel)

export default router
