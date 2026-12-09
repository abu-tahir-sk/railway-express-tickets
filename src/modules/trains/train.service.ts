import { Train, type TrainDocument } from "../../models/train.model.js"
import { buildPaginationMeta, type PaginationMeta } from "../../utils/apiResponse.js"
import { AppError } from "../../utils/AppError.js"
import { escapeRegex } from "../../utils/escapeRegex.js"
import type { CreateTrainInput, ListTrainsInput, UpdateTrainInput } from "./train.schema.js"

export async function listTrains(input: ListTrainsInput): Promise<{ items: TrainDocument[]; meta: PaginationMeta }> {
  const filter: Record<string, unknown> = { isActive: true }

  if (input.type) {
    filter.type = input.type
  }

  if (input.search) {
    const pattern = new RegExp(escapeRegex(input.search), "i")
    filter.$or = [{ name: pattern }, { number: pattern }]
  }

  const skip = (input.page - 1) * input.limit

  const [items, total] = await Promise.all([
    Train.find(filter).sort({ name: 1 }).skip(skip).limit(input.limit),
    Train.countDocuments(filter),
  ])

  return { items, meta: buildPaginationMeta(input.page, input.limit, total) }
}

export async function getTrain(id: string): Promise<TrainDocument> {
  const train = await Train.findById(id)

  if (!train) {
    throw new AppError(404, "Train not found")
  }

  return train
}

export async function createTrain(input: CreateTrainInput): Promise<TrainDocument> {
  const existing = await Train.findOne({ number: input.number })

  if (existing) {
    throw new AppError(409, `A train with number ${input.number} already exists`)
  }

  return Train.create(input)
}

export async function updateTrain(id: string, input: UpdateTrainInput): Promise<TrainDocument> {
  const train = await Train.findByIdAndUpdate(id, input, { new: true, runValidators: true })

  if (!train) {
    throw new AppError(404, "Train not found")
  }

  return train
}

export async function deleteTrain(id: string): Promise<void> {
  const train = await Train.findByIdAndUpdate(id, { isActive: false }, { new: true })

  if (!train) {
    throw new AppError(404, "Train not found")
  }
}
