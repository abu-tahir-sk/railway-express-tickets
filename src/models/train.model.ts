import { model, Schema, type HydratedDocument, type Model, type Types } from "mongoose"

export const TRAIN_TYPES = ["intercity", "express", "mail", "local"] as const
export type TrainType = (typeof TRAIN_TYPES)[number]

export const SEAT_CLASSES = ["ac", "non_ac", "sleeper"] as const
export type SeatClass = (typeof SEAT_CLASSES)[number]

export interface ICoach {
  code: string
  class: SeatClass
  seats: number
}

export interface ITrain {
  name: string
  number: string
  type: TrainType
  operator?: string
  coaches: ICoach[]
  isActive: boolean
  /** The staff user who created this train. Operators only manage their own. */
  createdBy: Types.ObjectId
  createdAt: Date
  updatedAt: Date
}

type TrainModel = Model<ITrain>

export type TrainDocument = HydratedDocument<ITrain>

const coachSchema = new Schema<ICoach>(
  {
    code: { type: String, required: true, uppercase: true, trim: true, minlength: 1, maxlength: 4 },
    class: { type: String, required: true, enum: SEAT_CLASSES },
    seats: { type: Number, required: true, min: 1, max: 120 },
  },
  { _id: false },
)

const trainSchema = new Schema<ITrain, TrainModel>(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    number: { type: String, required: true, unique: true, uppercase: true, trim: true, maxlength: 10 },
    type: { type: String, required: true, enum: TRAIN_TYPES },
    operator: { type: String, trim: true, maxlength: 80, default: "Indian Railways" },
    coaches: {
      type: [coachSchema],
      required: true,
      validate: {
        validator: (coaches: ICoach[]) => coaches.length > 0,
        message: "A train needs at least one coach",
      },
    },
    isActive: { type: Boolean, default: true },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
  },
  { timestamps: true },
)

export const Train = model<ITrain, TrainModel>("Train", trainSchema)
