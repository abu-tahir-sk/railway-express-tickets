import { User, type UserDocument } from "../../models/user.model"
import { AppError } from "../../utils/AppError"
import { signToken } from "../../utils/jwt"
import type { LoginInput, RegisterInput } from "./auth.schema"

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

export async function register(input: RegisterInput): Promise<{ user: PublicUser; token: string }> {
  const existing = await User.exists({ email: input.email })

  if (existing) {
    throw new AppError(409, "An account with this email already exists")
  }

  const user = await User.create({
    name: input.name,
    email: input.email,
    password: input.password,
    phone: input.phone,
    role: "passenger",
  })

  return {
    user: toPublicUser(user),
    token: signToken({ sub: user.id, email: user.email, role: user.role }),
  }
}

export async function login(input: LoginInput): Promise<{ user: PublicUser; token: string }> {
  const user = await User.findOne({ email: input.email }).select("+password")

  if (!user) {
    throw new AppError(401, "Invalid email or password")
  }

  if (!user.isActive) {
    throw new AppError(403, "This account has been deactivated")
  }

  const passwordMatches = await user.comparePassword(input.password)

  if (!passwordMatches) {
    throw new AppError(401, "Invalid email or password")
  }

  return {
    user: toPublicUser(user),
    token: signToken({ sub: user.id, email: user.email, role: user.role }),
  }
}

export async function getMe(userId: string): Promise<PublicUser> {
  const user = await User.findById(userId)

  if (!user) {
    throw new AppError(404, "User not found")
  }

  return toPublicUser(user)
}
