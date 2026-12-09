import { Router } from "express"

import { authenticate, authorize } from "../../middlewares/auth.js"
import { validate } from "../../middlewares/validate.js"
import * as adminController from "./admin.controller.js"
import { listUsersSchema, updateUserRoleSchema } from "./admin.schema.js"

const router = Router()

router.use(authenticate)

// PERM-006: Operators and Admins share the operational dashboard.
router.get("/stats", authorize("admin", "operator"), adminController.stats)

// PERM-009: managing users and roles is Admin-only.
router.get("/users", authorize("admin"), validate(listUsersSchema, "query"), adminController.users)
router.patch("/users/:id/role", authorize("admin"), validate(updateUserRoleSchema), adminController.updateUserRole)

export default router
