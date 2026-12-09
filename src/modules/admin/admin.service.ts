import { Booking } from "../../models/booking.model.js"
import { Station } from "../../models/station.model.js"
import { Train } from "../../models/train.model.js"
import { Trip } from "../../models/trip.model.js"
import { User, type Role } from "../../models/user.model.js"
import { buildPaginationMeta, type PaginationMeta } from "../../utils/apiResponse.js"

export interface DashboardStats {
  users: { total: number; admins: number; operators: number; passengers: number }
  catalog: { trains: number; stations: number; trips: number }
  bookings: { total: number; pending: number; confirmed: number; cancelled: number; expired: number }
  revenue: { total: number; currency: string }
  recentBookings: unknown[]
}

export async function getDashboardStats(): Promise<DashboardStats> {
  const [totalUsers, admins, operators, passengers, trains, stations, trips, totalBookings, statusGroups, revenue, recentBookings] =
    await Promise.all([
      User.countDocuments(),
      User.countDocuments({ role: "admin" }),
      User.countDocuments({ role: "operator" }),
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
    users: { total: totalUsers, admins, operators, passengers },
    catalog: { trains, stations, trips },
    bookings: {
      total: totalBookings,
      pending: statusCount("pending"),
      confirmed: statusCount("confirmed"),
      cancelled: statusCount("cancelled"),
      expired: statusCount("expired"),
    },
    revenue: { total: revenue[0]?.total ?? 0, currency: "INR" },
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

/**
 * Changes a user's role. Staff permissions are enforced by the route, and the
 * role value is validated against the three approved roles before it gets here.
 */
export async function updateUserRole(userId: string, role: Role) {
  return User.findByIdAndUpdate(userId, { role }, { new: true, runValidators: true })
}
