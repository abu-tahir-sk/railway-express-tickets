import { Router } from "express"

import { authenticate, authorize } from "../../middlewares/auth"
import { validate } from "../../middlewares/validate"
import * as bookingController from "./booking.controller"
import {
  cancelBookingSchema,
  createBookingSchema,
  listBookingsSchema,
  payBookingSchema,
} from "./booking.schema"

const router = Router()

router.use(authenticate)

router.post("/", validate(createBookingSchema), bookingController.create)
router.get("/my", validate(listBookingsSchema, "query"), bookingController.listMine)
router.get("/pnr/:pnr", bookingController.getByPNR)
router.get("/", authorize("admin"), validate(listBookingsSchema, "query"), bookingController.listAll)
router.get("/:id", bookingController.getById)
router.post("/:id/pay", validate(payBookingSchema), bookingController.pay)
router.post("/:id/cancel", validate(cancelBookingSchema), bookingController.cancel)

export default router
