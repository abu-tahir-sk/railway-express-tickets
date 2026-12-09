import { Router } from "express"

import { authenticate, authorize } from "../../middlewares/auth.js"
import { validate } from "../../middlewares/validate.js"
import * as adminController from "./admin.controller.js"
import { listUsersSchema, updateUserRoleSchema } from "./admin.schema.js"

const router = Router()

router.use(authenticate)

// TODO: tighten this to `authorize("admin")` once the per-page permission
// matrix is implemented. Operators share the console for now so every
// dashboard page can be built and tested against a single staff entry point.
router.use(authorize("admin", "operator"))

router.get("/stats", adminController.stats)
router.get("/users", validate(listUsersSchema, "query"), adminController.users)
router.patch("/users/:id/role", validate(updateUserRoleSchema), adminController.updateUserRole)

export default router
