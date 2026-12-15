import { GoogleGenAI } from "@google/genai"

import { env } from "../../config/env.js"
import { Booking } from "../../models/booking.model.js"
import { Station } from "../../models/station.model.js"
import { SEAT_CLASSES, type SeatClass } from "../../models/train.model.js"
import { Trip } from "../../models/trip.model.js"
import { AppError } from "../../utils/AppError.js"
import { getDashboardStats } from "../admin/admin.service.js"
import { getPaymentStats } from "../payments/payment.service.js"
import { listTrips } from "../trips/trip.service.js"

const GEMINI_MODEL = "gemini-4-hydrogen"

let cachedClient: GoogleGenAI | null = null

function getAiClient(): GoogleGenAI {
  if (!env.GEMINI_API_KEY) {
    throw new AppError(503, "AI assistant is not configured. Add GEMINI_API_KEY to your .env file.")
  }

  if (!cachedClient) {
    cachedClient = new GoogleGenAI({ apiKey: env.GEMINI_API_KEY })
  }

  return cachedClient
}

export async function chatWithAssistant(
  message: string,
  userId?: string,
  previousInteractionId?: string,
): Promise<{ reply: string; interactionId: string }> {
  const client = getAiClient()
  const now = new Date()

  const [stations, upcomingTrips, myBookings] = await Promise.all([
    Station.find({ isActive: true }).select("name code city").sort({ city: 1 }).lean(),
    Trip.find({ isActive: true, status: "scheduled", departureAt: { $gte: now } })
      .sort({ departureAt: 1 })
      .limit(12)
      .select("train from to departureAt arrivalAt fares availableSeats")
      .populate("train", "name number type")
      .populate("from", "name code city")
      .populate("to", "name code city")
      .lean(),
    userId
      ? Booking.find({ user: userId })
          .sort({ createdAt: -1 })
          .limit(5)
          .select("pnr status totalFare seatNumbers payment.status payment.provider payment.method expiresAt")
          .populate({
            path: "trip",
            select: "departureAt from to train",
            populate: [
              { path: "from", select: "code city" },
              { path: "to", select: "code city" },
              { path: "train", select: "name number" },
            ],
          })
          .lean()
      : Promise.resolve([]),
  ])

  const contextBlock = JSON.stringify({
    currentTime: now.toISOString(),
    seatLockMinutes: env.SEAT_LOCK_MINUTES,
    paymentGateways: ["SSLCommerz (cards, mobile banking, net banking, wallets)", "Demo (UPI, card, net banking, wallet, cash)"],
    stations,
    upcomingTrips,
    ...(userId ? { userRecentBookings: myBookings } : {}),
  })

  try {
    const interaction = await client.interactions.create({
      model: GEMINI_MODEL,
      system_instruction: [
        "You are the Railway Express Tickets AI assistant.",
        "Answer passenger questions clearly and concisely using only the provided live database context and platform rules.",
        "If the user asks in Bengali or Banglish, reply naturally in the same language.",
        "Never invent PNR numbers, train schedules, or prices that are not in the context.",
      ].join(" "),
      input: `Live platform context:\n${contextBlock}\n\nUser message: ${message}`,
      ...(previousInteractionId ? { previous_interaction_id: previousInteractionId } : {}),
    })

    return {
      reply: interaction.output_text ?? "I could not generate a response right now. Please try again.",
      interactionId: interaction.id,
    }
  } catch (error) {
    if (error instanceof AppError) throw error
    throw new AppError(502, "Could not get a response from the AI service. Please try again.")
  }
}

interface ExtractedSearchFilters {
  from?: string
  to?: string
  date?: string
  seatClass?: SeatClass
}

export async function smartSearchTrips(query: string) {
  const client = getAiClient()
  const stations = await Station.find({ isActive: true }).select("name code city").lean()
  const today = new Date().toISOString().slice(0, 10)

  let rawText = ""

  try {
    const interaction = await client.interactions.create({
      model: GEMINI_MODEL,
      system_instruction: [
        "Extract train search filters from the user's natural language query.",
        `Today's date is ${today}.`,
        "Return ONLY valid JSON with optional keys: from (station code), to (station code), date (YYYY-MM-DD), seatClass (ac | non_ac | sleeper).",
        "Match station cities or names to their exact station `code` from the provided stations list. Omit any field that is not specified.",
      ].join(" "),
      input: `Stations: ${JSON.stringify(stations)}\n\nQuery: ${query}`,
    })
    rawText = interaction.output_text ?? ""
  } catch (error) {
    if (error instanceof AppError) throw error
    throw new AppError(502, "Could not parse your search query with AI. Please try again.")
  }

  let parsed: ExtractedSearchFilters = {}
  const jsonMatch = rawText.match(/\{[\s\S]*\}/)
  if (jsonMatch) {
    try {
      const candidate = JSON.parse(jsonMatch[0]) as Record<string, unknown>
      if (typeof candidate.from === "string" && candidate.from.trim()) {
        parsed.from = candidate.from.trim().toUpperCase()
      }
      if (typeof candidate.to === "string" && candidate.to.trim()) {
        parsed.to = candidate.to.trim().toUpperCase()
      }
      if (typeof candidate.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(candidate.date.trim())) {
        parsed.date = candidate.date.trim()
      }
      if (typeof candidate.seatClass === "string" && (SEAT_CLASSES as readonly string[]).includes(candidate.seatClass)) {
        parsed.seatClass = candidate.seatClass as SeatClass
      }
    } catch {
      parsed = {}
    }
  }

  const results = await listTrips({
    from: parsed.from,
    to: parsed.to,
    date: parsed.date,
    class: parsed.seatClass,
    page: 1,
    limit: 10,
  })

  return {
    filters: parsed,
    trips: results.items,
    meta: results.meta,
  }
}

export async function getAdminAiInsights(): Promise<{ summary: string; generatedAt: string }> {
  const client = getAiClient()
  const [dashboard, payments] = await Promise.all([getDashboardStats(), getPaymentStats()])

  try {
    const interaction = await client.interactions.create({
      model: GEMINI_MODEL,
      system_instruction: [
        "You are an operations analyst for Railway Express Tickets.",
        "Summarize the platform's booking and payment health in 3-5 concise bullet points with actionable recommendations.",
        "Use only the numbers provided.",
      ].join(" "),
      input: `Platform metrics:\n${JSON.stringify({ dashboard, payments })}`,
    })

    return {
      summary: interaction.output_text ?? "No insights could be generated.",
      generatedAt: new Date().toISOString(),
    }
  } catch (error) {
    if (error instanceof AppError) throw error
    throw new AppError(502, "Could not generate AI insights right now.")
  }
}
