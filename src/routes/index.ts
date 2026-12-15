import { Router } from "express"

import adminRoutes from "../modules/admin/admin.routes.js"
import aiRoutes from "../modules/ai/ai.routes.js"
import authRoutes from "../modules/auth/auth.routes.js"
import bookingRoutes from "../modules/bookings/booking.routes.js"
import paymentRoutes from "../modules/payments/payment.routes.js"
import stationRoutes from "../modules/stations/station.routes.js"
import trainRoutes from "../modules/trains/train.routes.js"
import tripRoutes from "../modules/trips/trip.routes.js"

const router = Router()

router.get("/", (_req, res) => {
  res.json({
    success: true,
    data: {
      name: "Railway Express Tickets API",
      version: "1.0.0",
      resources: ["auth", "stations", "trains", "trips", "bookings", "payments", "ai", "admin"],
    },
  })
})

router.use("/auth", authRoutes)
router.use("/stations", stationRoutes)
router.use("/trains", trainRoutes)
router.use("/trips", tripRoutes)
router.use("/bookings", bookingRoutes)
router.use("/payments", paymentRoutes)
router.use("/ai", aiRoutes)
router.use("/admin", adminRoutes)

export default router
