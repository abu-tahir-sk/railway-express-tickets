import bcrypt from "bcryptjs"
import { model, Schema, type HydratedDocument, type Model } from "mongoose"

export const ROLES = ["passenger", "operator", "admin"] as const
export type Role = (typeof ROLES)[number]

export interface IUser {
  name: string
  email: string
  password: string
  phone?: string
  role: Role
  isActive: boolean
  emailVerified: boolean
  image?: string
  createdAt: Date
  updatedAt: Date
}

export interface IUserMethods {
  comparePassword(candidate: string): Promise<boolean>
}

type UserModel = Model<IUser, Record<string, never>, IUserMethods>

export type UserDocument = HydratedDocument<IUser, IUserMethods>

const userSchema = new Schema<IUser, UserModel, IUserMethods>(
  {
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 60 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    password: { type: String, required: true, minlength: 8, select: false },
    phone: { type: String, trim: true },
    role: { type: String, enum: ROLES, default: "passenger" },
    isActive: { type: Boolean, default: true },
    emailVerified: { type: Boolean, default: false },
    image: { type: String },
  },
  {
    timestamps: true,
    toJSON: {
      versionKey: false,
      transform: (_doc, ret) => {
        delete (ret as Record<string, unknown>).password
        return ret
      },
    },
  },
)

userSchema.pre("save", async function () {
  if (!this.isModified("password")) return
  this.password = await bcrypt.hash(this.password, 10)
})

userSchema.methods.comparePassword = function (candidate: string): Promise<boolean> {
  const doc = this as unknown as UserDocument
  return bcrypt.compare(candidate, doc.password)
}

export const User = model<IUser, UserModel>("User", userSchema)
