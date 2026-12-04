import { model, Schema, type HydratedDocument, type Model } from "mongoose"

export interface IStation {
  name: string
  code: string
  city: string
  division?: string
  isActive: boolean
  createdAt: Date
  updatedAt: Date
}

type StationModel = Model<IStation>

export type StationDocument = HydratedDocument<IStation>

const stationSchema = new Schema<IStation, StationModel>(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    code: { type: String, required: true, unique: true, uppercase: true, trim: true, minlength: 2, maxlength: 8 },
    city: { type: String, required: true, trim: true, maxlength: 60 },
    division: { type: String, trim: true, maxlength: 60 },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true },
)

stationSchema.index({ name: "text", city: "text" })

export const Station = model<IStation, StationModel>("Station", stationSchema)
