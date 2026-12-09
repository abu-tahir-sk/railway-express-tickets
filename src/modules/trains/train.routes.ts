import { Router } from "express"

import { authenticate, authorize } from "../../middlewares/auth.js"
import { validate } from "../../middlewares/validate.js"
import * as trainController from "./train.controller.js"
import { createTrainSchema, listTrainsSchema, updateTrainSchema } from "./train.schema.js"

const router = Router()

router.get("/", validate(listTrainsSchema, "query"), trainController.list)
router.get("/:id", trainController.getById)

router.post("/", authenticate, authorize("admin"), validate(createTrainSchema), trainController.create)
router.patch("/:id", authenticate, authorize("admin"), validate(updateTrainSchema), trainController.update)
router.delete("/:id", authenticate, authorize("admin"), trainController.remove)

export default router
