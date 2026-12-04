import { Router } from "express"

import { authenticate, authorize } from "../../middlewares/auth"
import { validate } from "../../middlewares/validate"
import * as tripController from "./trip.controller"
import { createTripSchema, listTripsSchema, updateTripSchema } from "./trip.schema"

const router = Router()

router.get("/", validate(listTripsSchema, "query"), tripController.list)
router.get("/:id", tripController.getById)

router.post("/", authenticate, authorize("admin"), validate(createTripSchema), tripController.create)
router.patch("/:id", authenticate, authorize("admin"), validate(updateTripSchema), tripController.update)
router.delete("/:id", authenticate, authorize("admin"), tripController.remove)

export default router
