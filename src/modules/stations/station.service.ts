import { Station, type IStation, type StationDocument } from "../../models/station.model.js"
import { buildPaginationMeta, type PaginationMeta } from "../../utils/apiResponse.js"
import { AppError } from "../../utils/AppError.js"
import { escapeRegex } from "../../utils/escapeRegex.js"
import type { CreateStationInput, ListStationsInput, UpdateStationInput } from "./station.schema.js"

export async function listStations(
  input: ListStationsInput,
): Promise<{ items: StationDocument[]; meta: PaginationMeta }> {
  const filter: Record<string, unknown> = { isActive: true }

  if (input.search) {
    const pattern = new RegExp(escapeRegex(input.search), "i")
    filter.$or = [{ name: pattern }, { code: pattern }, { city: pattern }]
  }

  const skip = (input.page - 1) * input.limit

  const [items, total] = await Promise.all([
    Station.find(filter).sort({ name: 1 }).skip(skip).limit(input.limit),
    Station.countDocuments(filter),
  ])

  return { items, meta: buildPaginationMeta(input.page, input.limit, total) }
}

export async function getStation(id: string): Promise<StationDocument> {
  const station = await Station.findById(id)

  if (!station) {
    throw new AppError(404, "Station not found")
  }

  return station
}

export async function createStation(input: CreateStationInput): Promise<StationDocument> {
  const existing = await Station.findOne({ code: input.code })

  if (existing) {
    throw new AppError(409, `A station with code ${input.code} already exists`)
  }

  return Station.create(input)
}

export async function updateStation(id: string, input: UpdateStationInput): Promise<StationDocument> {
  const station = await Station.findByIdAndUpdate(id, input, { new: true, runValidators: true })

  if (!station) {
    throw new AppError(404, "Station not found")
  }

  return station
}

export async function deleteStation(id: string): Promise<void> {
  const station = await Station.findByIdAndUpdate(
    id,
    { isActive: false } satisfies Partial<IStation>,
    { new: true },
  )

  if (!station) {
    throw new AppError(404, "Station not found")
  }
}
