import { Train, type TrainDocument } from "../../models/train.model.js"
import { buildPaginationMeta, type PaginationMeta } from "../../utils/apiResponse.js"
import { AppError } from "../../utils/AppError.js"
import { escapeRegex } from "../../utils/escapeRegex.js"
import type { CreateTrainInput, ListTrainsInput, UpdateTrainInput } from "./train.schema.js"

export async function listTrains(
  input: ListTrainsInput,
  ownerId?: string,
): Promise<{ items: TrainDocument[]; meta: PaginationMeta }> {
  const filter: Record<string, unknown> = { isActive: true }

  if (ownerId) {
    filter.createdBy = ownerId
  }

  if (input.type) {
    filter.type = input.type
  }

  if (input.search) {
    const pattern = new RegExp(escapeRegex(input.search), "i")
    filter.$or = [{ name: pattern }, { number: pattern }]
  }

  const skip = (input.page - 1) * input.limit

  const [items, total] = await Promise.all([
    Train.find(filter).sort({ name: 1 }).skip(skip).limit(input.limit).populate("createdBy", "name email"),
    Train.countDocuments(filter),
  ])

  return { items, meta: buildPaginationMeta(input.page, input.limit, total) }
}

export async function getTrain(id: string, ownerId?: string): Promise<TrainDocument> {
  const train = await Train.findById(id)

  if (!train) {
    throw new AppError(404, "Train not found")
  }

  assertTrainOwner(train, ownerId)

  await train.populate("createdBy", "name email")

  return train
}

export async function createTrain(input: CreateTrainInput, createdBy: string): Promise<TrainDocument> {
  const existing = await Train.findOne({ number: input.number })

  if (existing) {
    throw new AppError(409, `A train with number ${input.number} already exists`)
  }

  const train = await Train.create({ ...input, createdBy })
  await train.populate("createdBy", "name email")

  return train
}

export async function updateTrain(id: string, input: UpdateTrainInput, ownerId?: string): Promise<TrainDocument> {
  const train = await Train.findById(id)

  if (!train) {
    throw new AppError(404, "Train not found")
  }

  assertTrainOwner(train, ownerId)

  train.set(input)
  await train.save()
  await train.populate("createdBy", "name email")

  return train
}

export async function deleteTrain(id: string, ownerId?: string): Promise<void> {
  const train = await Train.findById(id)

  if (!train) {
    throw new AppError(404, "Train not found")
  }

  assertTrainOwner(train, ownerId)

  train.isActive = false
  await train.save()
}

/**
 * Operators may only read or change trains they created. Admins and public
 * visitors pass no owner id and are not restricted here.
 */
function assertTrainOwner(train: TrainDocument, ownerId?: string): void {
  if (ownerId && String(train.createdBy) !== ownerId) {
    throw new AppError(403, "You can only manage trains you created")
  }
}
