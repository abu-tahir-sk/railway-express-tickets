import { Router } from "express"

import { authenticate, authorize, optionalAuthenticate } from "../../middlewares/auth.js"
import { validate } from "../../middlewares/validate.js"
import * as aiController from "./ai.controller.js"
import { aiChatSchema, aiSmartSearchSchema } from "./ai.schema.js"

const router = Router()

router.post("/chat", optionalAuthenticate, validate(aiChatSchema), aiController.chat)
router.post("/search", validate(aiSmartSearchSchema), aiController.smartSearch)
router.get("/insights", authenticate, authorize("admin", "operator"), aiController.insights)

export default router
