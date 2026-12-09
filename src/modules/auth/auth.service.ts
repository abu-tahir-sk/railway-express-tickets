import { User, type UserDocument } from "../../models/user.model.js"
import { AppError } from "../../utils/AppError.js"

export interface PublicUser {
  id: string
  name: string
  email: string
  phone?: string
  role: string
  createdAt: Date
}

function toPublicUser(user: UserDocument): PublicUser {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    role: user.role,
    createdAt: user.createdAt,
  }
}

export async function getMe(id: string): Promise<PublicUser> {
  const user = await User.findById(id)

  if (!user) {
    throw new AppError(404, "User not found")
  }

  return toPublicUser(user)
}
