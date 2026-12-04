import { Router } from "express"
import rateLimit from "express-rate-limit"

import { authenticate } from "../../middlewares/auth"
import { validate } from "../../middlewares/validate"
import * as authController from "./auth.controller"
import { loginSchema, registerSchema } from "./auth.schema"

const router = Router()

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 25,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many authentication attempts. Please try again in a few minutes.",
  },
})

router.post("/register", authLimiter, validate(registerSchema), authController.register)
router.post("/login", authLimiter, validate(loginSchema), authController.login)
router.get("/me", authenticate, authController.me)

export default router
