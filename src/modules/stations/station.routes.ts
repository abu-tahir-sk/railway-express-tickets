import { Router } from "express"

import { authenticate, authorize } from "../../middlewares/auth.js"
import { validate } from "../../middlewares/validate.js"
import * as stationController from "./station.controller.js"
import { createStationSchema, listStationsSchema, updateStationSchema } from "./station.schema.js"

const router = Router()

router.get("/", validate(listStationsSchema, "query"), stationController.list)
router.get("/:id", stationController.getById)

router.post("/", authenticate, authorize("admin"), validate(createStationSchema), stationController.create)
router.patch("/:id", authenticate, authorize("admin"), validate(updateStationSchema), stationController.update)
router.delete("/:id", authenticate, authorize("admin"), stationController.remove)

export default router
