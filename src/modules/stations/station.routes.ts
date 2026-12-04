import { Router } from "express"

import { authenticate, authorize } from "../../middlewares/auth"
import { validate } from "../../middlewares/validate"
import * as stationController from "./station.controller"
import { createStationSchema, listStationsSchema, updateStationSchema } from "./station.schema"

const router = Router()

router.get("/", validate(listStationsSchema, "query"), stationController.list)
router.get("/:id", stationController.getById)

router.post("/", authenticate, authorize("admin"), validate(createStationSchema), stationController.create)
router.patch("/:id", authenticate, authorize("admin"), validate(updateStationSchema), stationController.update)
router.delete("/:id", authenticate, authorize("admin"), stationController.remove)

export default router
