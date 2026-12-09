import { z } from "zod"

import { ROLES } from "../../models/user.model.js"

export const updateUserRoleSchema = z.object({
  role: z.enum(ROLES),
})

export const listUsersSchema = z.object({
  role: z.enum(ROLES).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
})

export type UpdateUserRoleInput = z.infer<typeof updateUserRoleSchema>
export type ListUsersInput = z.infer<typeof listUsersSchema>
