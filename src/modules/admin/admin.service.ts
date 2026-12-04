import { Booking } from "../../models/booking.model"
import { Station } from "../../models/station.model"
import { Train } from "../../models/train.model"
import { Trip } from "../../models/trip.model"
import { User } from "../../models/user.model"
import { buildPaginationMeta, type PaginationMeta } from "../../utils/apiResponse"

export interface DashboardStats {
  users: { total: number; admins: number; passengers: number }
  catalog: { trains: number; stations: number; trips: number }
  bookings: { total: number; pending: number; confirmed: number; cancelled: number; expired: number }
  revenue: { total: number; currency: string }
  recentBookings: unknown[]
}

export async function getDashboardStats(): Promise<DashboardStats> {
  const [totalUsers, admins, passengers, trains, stations, trips, totalBookings, statusGroups, revenue, recentBookings] =
    await Promise.all([
      User.countDocuments(),
      User.countDocuments({ role: "admin" }),
      User.countDocuments({ role: "passenger" }),
      Train.countDocuments({ isActive: true }),
      Station.countDocuments({ isActive: true }),
      Trip.countDocuments({ isActive: true }),
      Booking.countDocuments(),
      Booking.aggregate<{ _id: string; count: number }>([{ $group: { _id: "$status", count: { $sum: 1 } } }]),
      Booking.aggregate<{ _id: null; total: number }>([
        { $match: { status: "confirmed" } },
        { $group: { _id: null, total: { $sum: "$totalFare" } } },
      ]),
      Booking.find()
        .sort({ createdAt: -1 })
        .limit(5)
        .populate("user", "name email")
        .populate({ path: "trip", select: "departureAt arrivalAt train from to" }),
    ])

  const statusCount = (status: string) => statusGroups.find((group) => group._id === status)?.count ?? 0

  return {
    users: { total: totalUsers, admins, passengers },
    catalog: { trains, stations, trips },
    bookings: {
      total: totalBookings,
      pending: statusCount("pending"),
      confirmed: statusCount("confirmed"),
      cancelled: statusCount("cancelled"),
      expired: statusCount("expired"),
    },
    revenue: { total: revenue[0]?.total ?? 0, currency: "BDT" },
    recentBookings,
  }
}

export async function listUsers(page: number, limit: number, role?: string): Promise<{ items: unknown[]; meta: PaginationMeta }> {
  const filter: Record<string, unknown> = {}
  if (role) filter.role = role

  const skip = (page - 1) * limit

  const [items, total] = await Promise.all([
    User.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
    User.countDocuments(filter),
  ])

  return { items, meta: buildPaginationMeta(page, limit, total) }
}
