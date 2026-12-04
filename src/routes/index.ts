import { Router } from "express"

import adminRoutes from "../modules/admin/admin.routes"
import authRoutes from "../modules/auth/auth.routes"
import bookingRoutes from "../modules/bookings/booking.routes"
import stationRoutes from "../modules/stations/station.routes"
import trainRoutes from "../modules/trains/train.routes"
import tripRoutes from "../modules/trips/trip.routes"

const router = Router()

router.get("/", (_req, res) => {
  res.json({
    success: true,
    data: {
      name: "Railway Express Tickets API",
      version: "1.0.0",
      resources: ["auth", "stations", "trains", "trips", "bookings", "admin"],
    },
  })
})

router.use("/auth", authRoutes)
router.use("/stations", stationRoutes)
router.use("/trains", trainRoutes)
router.use("/trips", tripRoutes)
router.use("/bookings", bookingRoutes)
router.use("/admin", adminRoutes)

export default router
