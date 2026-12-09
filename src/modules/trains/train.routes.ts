import { Router } from "express"

import { authenticate, authorize, optionalAuthenticate } from "../../middlewares/auth.js"
import { validate } from "../../middlewares/validate.js"
import * as trainController from "./train.controller.js"
import { createTrainSchema, listTrainsSchema, updateTrainSchema } from "./train.schema.js"

const router = Router()

router.get("/", optionalAuthenticate, validate(listTrainsSchema, "query"), trainController.list)
router.get("/:id", optionalAuthenticate, trainController.getById)

router.post("/", authenticate, authorize("admin", "operator"), validate(createTrainSchema), trainController.create)
router.patch("/:id", authenticate, authorize("admin", "operator"), validate(updateTrainSchema), trainController.update)
router.delete("/:id", authenticate, authorize("admin", "operator"), trainController.remove)

export default router
