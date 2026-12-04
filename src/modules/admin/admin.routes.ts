import { Router } from "express"

import { authenticate, authorize } from "../../middlewares/auth"
import * as adminController from "./admin.controller"

const router = Router()

router.use(authenticate, authorize("admin"))

router.get("/stats", adminController.stats)
router.get("/users", adminController.users)

export default router
