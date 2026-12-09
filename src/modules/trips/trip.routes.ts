import { Router } from "express"

import { authenticate, authorize } from "../../middlewares/auth.js"
import { validate } from "../../middlewares/validate.js"
import * as tripController from "./trip.controller.js"
import { createTripSchema, listTripsSchema, updateTripSchema } from "./trip.schema.js"

const router = Router()

router.get("/", validate(listTripsSchema, "query"), tripController.list)
router.get("/:id", tripController.getById)

router.post("/", authenticate, authorize("admin", "operator"), validate(createTripSchema), tripController.create)
router.patch("/:id", authenticate, authorize("admin", "operator"), validate(updateTripSchema), tripController.update)
router.delete("/:id", authenticate, authorize("admin", "operator"), tripController.remove)

export default router
