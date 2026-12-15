export type SeatClass = "ac" | "non_ac" | "sleeper"
export type TrainType = "intercity" | "express" | "mail" | "local"
export type TripStatus = "scheduled" | "departed" | "completed" | "cancelled"
export type SeatStatus = "available" | "locked" | "booked"
export type BookingStatus = "pending" | "confirmed" | "cancelled" | "expired"
export type Gender = "male" | "female" | "other"
export type PaymentMethod = "upi" | "card" | "netbanking" | "wallet" | "cash"
export type PaymentProvider = "sslcommerz" | "demo"
export type PaymentStatus = "initiated" | "paid" | "failed" | "cancelled" | "refunded"
export type Role = "passenger" | "operator" | "admin"

export const ROLES: Role[] = ["passenger", "operator", "admin"]

export function isStaffRole(role: Role | null | undefined): boolean {
  return role === "admin" || role === "operator"
}

export interface AuthUser {
  id: string
  name: string
  email: string
  phone?: string
  role: Role
  createdAt: string
}

export interface AdminUser {
  _id: string
  name: string
  email: string
  phone?: string
  role: Role
  isActive: boolean
  createdAt: string
}

export interface Station {
  _id: string
  name: string
  code: string
  city: string
  division?: string
  isActive: boolean
  createdAt?: string
}

export interface Coach {
  code: string
  class: SeatClass
  seats: number
}

export interface TrainOwner {
  _id: string
  name: string
  email: string
}

export interface Train {
  _id: string
  name: string
  number: string
  type: TrainType
  operator?: string
  coaches: Coach[]
  isActive: boolean
  createdBy?: TrainOwner | string
  createdAt?: string
}

export interface Fares {
  ac: number
  non_ac: number
  sleeper: number
}

export interface TripSeat {
  coach: string
  seatNumber: string
  class: SeatClass
  fare: number
  status: SeatStatus
}

export interface Trip {
  _id: string
  train: Train | { _id: string; name: string; number: string; type: TrainType }
  from: Station | { _id: string; name: string; code: string; city: string }
  to: Station | { _id: string; name: string; code: string; city: string }
  departureAt: string
  arrivalAt: string
  fares: Fares
  seats?: TripSeat[]
  status: TripStatus
  isActive: boolean
  totalSeats?: number
  availableSeats: number
  createdAt?: string
}

export interface Passenger {
  name: string
  age: number
  gender: Gender
  seatNumber: string
  coach: string
  class: SeatClass
  fare: number
}

export interface Payment {
  method?: PaymentMethod
  provider?: PaymentProvider
  status?: PaymentStatus
  transactionId?: string
  tranId?: string
  sessionKey?: string
  valId?: string
  gatewayPageUrl?: string
  gatewayTransactionId?: string
  gatewayMethod?: string
  amount?: number
  paidAt?: string
  refundedAt?: string
}

export interface BookingTrip {
  _id: string
  train: { _id: string; name: string; number: string }
  from: { _id: string; name: string; code: string; city: string }
  to: { _id: string; name: string; code: string; city: string }
  departureAt: string
  arrivalAt: string
}

export interface Booking {
  _id: string
  pnr: string
  user?: Pick<AdminUser, "_id" | "name" | "email" | "phone">
  trip: BookingTrip
  passengers: Passenger[]
  seatNumbers: string[]
  totalFare: number
  status: BookingStatus
  payment?: Payment
  contactPhone?: string
  expiresAt?: string
  cancelledAt?: string
  cancellationReason?: string
  createdAt: string
}

export interface RecentBooking {
  _id: string
  pnr: string
  totalFare: number
  status: BookingStatus
  createdAt: string
  user?: { name?: string; email?: string }
  trip?: { departureAt?: string; arrivalAt?: string }
}

export interface DashboardStats {
  users: { total: number; admins: number; operators: number; passengers: number }
  catalog: { trains: number; stations: number; trips: number }
  bookings: { total: number; pending: number; confirmed: number; cancelled: number; expired: number }
  revenue: { total: number; currency: string }
  recentBookings: RecentBooking[]
}

export interface PaymentStats {
  currency: string
  totalCollected: number
  totalRefunded: number
  netRevenue: number
  successRate: number
  counts: {
    total: number
    paid: number
    refunded: number
    initiated: number
    failed: number
    cancelled: number
  }
  byProvider: {
    sslcommerz: number
    demo: number
  }
}

export interface PaginationMeta {
  page: number
  limit: number
  total: number
  totalPages: number
}

export type ApiSuccess<T> = { success: true; data: T; meta?: PaginationMeta }

export type ApiEnvelope<T> = ApiSuccess<T> | { success: false; message: string; details?: unknown }
