"use client"

import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { useCallback, useEffect, useMemo, useState } from "react"
import {
  AlertTriangle,
  ArrowLeft,
  CalendarDays,
  Clock,
  Lock,
  LogIn,
  MapPin,
  ShieldCheck,
  Ticket,
  TrainFront,
  Users,
  X,
} from "lucide-react"

import { api, ApiError } from "@/lib/api"
import { classLabel, formatDate, formatDuration, formatMoney, formatTime } from "@/lib/format"
import type { Booking, Gender, Trip, TripSeat } from "@/lib/types"
import { useAuth } from "@/lib/auth-context"
import { Alert, Badge, Button, Field, Input, Select, Spinner } from "@/components/ui"
import { SeatMap } from "@/components/SeatMap"

const MAX_SEATS = 6

interface PassengerForm {
  name: string
  age: string
  gender: Gender
}

export function TripDetailView({ tripId }: { tripId: string }) {
  const router = useRouter()
  const pathname = usePathname()
  const { user, token, ready } = useAuth()

  const [trip, setTrip] = useState<Trip | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")

  const [selectedSeats, setSelectedSeats] = useState<TripSeat[]>([])
  const [passengers, setPassengers] = useState<Record<string, PassengerForm>>({})
  const [contactPhone, setContactPhone] = useState("")
  const [formError, setFormError] = useState("")
  const [booking, setBooking] = useState(false)

  const loadTrip = useCallback(
    async (signal?: AbortSignal) => {
      setLoading(true)
      try {
        const response = await api<Trip>(`/trips/${tripId}`, { signal })
        setTrip(response.data)
        setError("")
      } catch (err) {
        if (signal?.aborted) return
        setError(err instanceof ApiError ? err.message : "Could not load this trip")
      } finally {
        if (!signal?.aborted) setLoading(false)
      }
    },
    [tripId],
  )

  useEffect(() => {
    const controller = new AbortController()
    void loadTrip(controller.signal)
    return () => controller.abort()
  }, [loadTrip])

  useEffect(() => {
    if (user?.phone) {
      setContactPhone((current) => current || user.phone || "")
    }
  }, [user])

  useEffect(() => {
    setPassengers((current) => {
      const next: Record<string, PassengerForm> = {}
      let changed = Object.keys(current).length !== selectedSeats.length

      selectedSeats.forEach((seat) => {
        if (current[seat.seatNumber]) {
          next[seat.seatNumber] = current[seat.seatNumber]
        } else {
          next[seat.seatNumber] = { name: "", age: "", gender: "male" }
          changed = true
        }
      })

      return changed ? next : current
    })
  }, [selectedSeats])

  const total = useMemo(
    () => selectedSeats.reduce((sum, seat) => sum + seat.fare, 0),
    [selectedSeats],
  )

  function toggleSeat(seat: TripSeat) {
    setFormError("")
    setSelectedSeats((current) => {
      const exists = current.some((item) => item.seatNumber === seat.seatNumber)
      if (exists) return current.filter((item) => item.seatNumber !== seat.seatNumber)
      if (current.length >= MAX_SEATS) return current
      return [...current, seat]
    })
  }

  function updatePassenger(seatNumber: string, patch: Partial<PassengerForm>) {
    setPassengers((current) => ({
      ...current,
      [seatNumber]: { ...current[seatNumber], ...patch },
    }))
  }

  const departed = trip ? new Date(trip.departureAt).getTime() <= Date.now() : false
  const closed = trip ? !trip.isActive || trip.status === "cancelled" : false

  async function handleBook() {
    if (!trip) return

    if (!user || !token) {
      router.push(`/login?next=${encodeURIComponent(pathname)}`)
      return
    }

    if (selectedSeats.length === 0) {
      setFormError("Select at least one seat from the seat map.")
      return
    }

    for (const seat of selectedSeats) {
      const form = passengers[seat.seatNumber]
      if (!form || form.name.trim().length < 2) {
        setFormError(`Enter a valid passenger name for seat ${seat.seatNumber}.`)
        return
      }
      const age = Number(form.age)
      if (!Number.isInteger(age) || age < 1 || age > 120) {
        setFormError(`Enter a valid age for seat ${seat.seatNumber}.`)
        return
      }
    }

    if (contactPhone.trim() && !/^01[3-9]\d{8}$/.test(contactPhone.trim())) {
      setFormError("Contact phone must be a valid BD number, e.g. 01712345678.")
      return
    }

    setFormError("")
    setBooking(true)

    try {
      const response = await api<Booking>("/bookings", {
        method: "POST",
        token,
        body: {
          tripId: trip._id,
          seatNumbers: selectedSeats.map((seat) => seat.seatNumber),
          passengers: selectedSeats.map((seat) => ({
            name: passengers[seat.seatNumber].name.trim(),
            age: Number(passengers[seat.seatNumber].age),
            gender: passengers[seat.seatNumber].gender,
            seatNumber: seat.seatNumber,
          })),
          contactPhone: contactPhone.trim() || undefined,
        },
      })

      router.push(`/bookings/${response.data._id}?new=1`)
    } catch (err) {
      setBooking(false)

      if (err instanceof ApiError) {
        if (err.status === 401) {
          router.push(`/login?next=${encodeURIComponent(pathname)}`)
          return
        }

        if (err.status === 409 || err.status === 404 || err.status === 410) {
          const taken = (err.details as { seats?: string[] } | undefined)?.seats ?? []
          setSelectedSeats((current) => current.filter((seat) => !taken.includes(seat.seatNumber)))
          await loadTrip()
          setFormError(
            taken.length > 0
              ? `${err.message} Removed: ${taken.join(", ")}.`
              : `${err.message} Availability has been refreshed.`,
          )
          return
        }

        setFormError(err.message)
        return
      }

      setFormError("Could not create the booking. Please try again.")
    }
  }

  if (loading) {
    return (
      <div className="container-page py-10">
        <div className="h-44 animate-pulse rounded-2xl bg-brand-900/10" />
        <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_360px]">
          <div className="h-96 animate-pulse rounded-2xl bg-white shadow-card" />
          <div className="h-80 animate-pulse rounded-2xl bg-white shadow-card" />
        </div>
      </div>
    )
  }

  if (error || !trip) {
    return (
      <div className="container-page py-16">
        <div className="mx-auto max-w-lg text-center">
          <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-rose-50 text-rose-600">
            <AlertTriangle className="size-7" />
          </span>
          <h1 className="mt-4 text-xl font-bold text-slate-900">Trip unavailable</h1>
          <p className="mt-2 text-sm text-slate-500">{error || "This trip could not be found."}</p>
          <Link
            href="/trips"
            className="mt-6 inline-flex h-10 items-center gap-2 rounded-xl bg-brand-700 px-5 text-sm font-semibold text-white"
          >
            <ArrowLeft className="size-4" /> Back to search
          </Link>
        </div>
      </div>
    )
  }

  const train = trip.train

  return (
    <div className="container-page py-8">
      <Link
        href="/trips"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 transition hover:text-brand-800"
      >
        <ArrowLeft className="size-4" /> Back to search results
      </Link>

      <section className="relative mt-4 overflow-hidden rounded-3xl bg-gradient-to-br from-brand-900 via-brand-800 to-brand-900 p-6 text-white shadow-soft sm:p-8">
        <div className="hero-grid absolute inset-0" aria-hidden="true" />
        <div className="relative">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-center gap-3">
              <span className="grid size-12 place-items-center rounded-2xl bg-white/10 text-sun-400">
                <TrainFront className="size-6" />
              </span>
              <div>
                <h1 className="text-xl font-extrabold tracking-tight sm:text-2xl">{train.name}</h1>
                <p className="text-xs text-brand-200">
                  Train {train.number} · <span className="capitalize">{train.type}</span>
                  {train.operator ? ` · ${train.operator}` : ""}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="green">
                <Users className="size-3.5" /> {trip.availableSeats} seats available
              </Badge>
              <Badge tone="blue">
                <CalendarDays className="size-3.5" /> {formatDate(trip.departureAt)}
              </Badge>
            </div>
          </div>

          <div className="mt-7 grid grid-cols-[1fr_auto_1fr] items-center gap-4">
            <div>
              <p className="text-2xl font-extrabold tracking-tight sm:text-3xl">{formatTime(trip.departureAt)}</p>
              <p className="mt-1 flex items-center gap-1.5 text-sm font-bold text-sun-300">
                <MapPin className="size-3.5" /> {trip.from.code}
              </p>
              <p className="text-xs text-brand-200">{trip.from.name}</p>
            </div>

            <div className="flex flex-col items-center">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-brand-100">
                <Clock className="size-3.5" /> {formatDuration(trip.departureAt, trip.arrivalAt)}
              </span>
              <div className="mt-2 flex w-24 items-center gap-1 text-white/30 sm:w-40">
                <span className="size-1.5 rounded-full bg-current" />
                <span className="h-px flex-1 bg-current" />
                <TrainFront className="size-3.5" />
              </div>
            </div>

            <div className="text-right">
              <p className="text-2xl font-extrabold tracking-tight sm:text-3xl">{formatTime(trip.arrivalAt)}</p>
              <p className="mt-1 flex items-center justify-end gap-1.5 text-sm font-bold text-sun-300">
                <MapPin className="size-3.5" /> {trip.to.code}
              </p>
              <p className="text-xs text-brand-200">{trip.to.name}</p>
            </div>
          </div>
        </div>
      </section>

      {closed || departed ? (
        <div className="mt-4">
          <Alert tone="warning" title={closed ? "This trip is not open for booking" : "This trip has already departed"}>
            {closed
              ? "The operator cancelled or closed this trip. Please search for another departure."
              : "You can no longer book seats on a departed train. Please search for another departure."}
          </Alert>
        </div>
      ) : null}

      <div className="mt-6 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="space-y-6">
          <div>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-lg font-extrabold tracking-tight text-slate-900">Select your seats</h2>
                <p className="text-sm text-slate-500">
                  Pick up to {MAX_SEATS} seats. Prices include the class fare shown on each coach.
                </p>
              </div>
              <Badge tone={selectedSeats.length > 0 ? "green" : "slate"}>
                {selectedSeats.length} / {MAX_SEATS} selected
              </Badge>
            </div>

            <SeatMap
              seats={trip.seats ?? []}
              selected={selectedSeats.map((seat) => seat.seatNumber)}
              maxSelectable={MAX_SEATS}
              onToggle={toggleSeat}
            />
          </div>

          {selectedSeats.length > 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card">
              <h2 className="text-lg font-extrabold tracking-tight text-slate-900">Passenger details</h2>
              <p className="text-sm text-slate-500">One passenger per selected seat.</p>

              <div className="mt-4 space-y-3">
                {selectedSeats.map((seat, index) => {
                  const form = passengers[seat.seatNumber] ?? { name: "", age: "", gender: "male" as Gender }
                  return (
                    <div key={seat.seatNumber} className="rounded-xl border border-slate-200 bg-stone-50/50 p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-sm font-bold text-slate-900">Passenger {index + 1}</p>
                        <Badge tone="blue">
                          Seat {seat.seatNumber} · {classLabel(seat.class)}
                        </Badge>
                      </div>
                      <div className="mt-3 grid gap-3 sm:grid-cols-[1.6fr_0.7fr_0.9fr]">
                        <Field label="Full name" htmlFor={`name-${seat.seatNumber}`}>
                          <Input
                            id={`name-${seat.seatNumber}`}
                            value={form.name}
                            placeholder="e.g. Rahim Uddin"
                            onChange={(event) =>
                              updatePassenger(seat.seatNumber, { name: event.target.value })
                            }
                          />
                        </Field>
                        <Field label="Age" htmlFor={`age-${seat.seatNumber}`}>
                          <Input
                            id={`age-${seat.seatNumber}`}
                            type="number"
                            min={1}
                            max={120}
                            value={form.age}
                            placeholder="32"
                            onChange={(event) => updatePassenger(seat.seatNumber, { age: event.target.value })}
                          />
                        </Field>
                        <Field label="Gender" htmlFor={`gender-${seat.seatNumber}`}>
                          <Select
                            id={`gender-${seat.seatNumber}`}
                            value={form.gender}
                            onChange={(event) =>
                              updatePassenger(seat.seatNumber, { gender: event.target.value as Gender })
                            }
                          >
                            <option value="male">Male</option>
                            <option value="female">Female</option>
                            <option value="other">Other</option>
                          </Select>
                        </Field>
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          ) : null}
        </div>

        <aside className="lg:sticky lg:top-24">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card">
            <h2 className="flex items-center gap-2 text-base font-extrabold text-slate-900">
              <Ticket className="size-4 text-brand-700" /> Your booking
            </h2>

            {selectedSeats.length === 0 ? (
              <p className="mt-4 rounded-xl border border-dashed border-slate-300 bg-stone-50 px-4 py-6 text-center text-sm text-slate-500">
                No seats selected yet. Tap a seat on the coach map to add it.
              </p>
            ) : (
              <ul className="mt-4 space-y-2">
                {selectedSeats.map((seat) => (
                  <li
                    key={seat.seatNumber}
                    className="flex items-center justify-between rounded-lg bg-stone-50 px-3 py-2 text-sm"
                  >
                    <div>
                      <p className="font-semibold text-slate-800">{seat.seatNumber}</p>
                      <p className="text-xs text-slate-500">
                        {classLabel(seat.class)} · Coach {seat.coach}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-slate-700">{formatMoney(seat.fare)}</span>
                      <button
                        type="button"
                        onClick={() => toggleSeat(seat)}
                        className="grid size-6 place-items-center rounded text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                        aria-label={`Remove seat ${seat.seatNumber}`}
                      >
                        <X className="size-3.5" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}

            <div className="mt-4 flex items-center justify-between border-t border-dashed border-slate-200 pt-4">
              <span className="text-sm font-medium text-slate-600">Total fare</span>
              <span className="text-xl font-extrabold text-brand-800">{formatMoney(total)}</span>
            </div>

            <div className="mt-4">
              <Field label="Contact phone" htmlFor="contact-phone" hint="Optional · used for trip updates">
                <Input
                  id="contact-phone"
                  value={contactPhone}
                  placeholder="01712345678"
                  inputMode="tel"
                  onChange={(event) => setContactPhone(event.target.value)}
                />
              </Field>
            </div>

            {formError ? (
              <div className="mt-4">
                <Alert tone="error">{formError}</Alert>
              </div>
            ) : null}

            {!ready ? (
              <div className="mt-4 h-11 animate-pulse rounded-xl bg-slate-100" />
            ) : user ? (
              <Button
                className="mt-4 w-full"
                size="lg"
                loading={booking}
                onClick={handleBook}
                disabled={selectedSeats.length === 0 || closed || departed}
              >
                Book {selectedSeats.length > 0 ? `${selectedSeats.length} seat${selectedSeats.length > 1 ? "s" : ""}` : "seats"}
              </Button>
            ) : (
              <Button
                className="mt-4 w-full"
                size="lg"
                variant="sun"
                onClick={() => router.push(`/login?next=${encodeURIComponent(pathname)}`)}
                disabled={closed || departed}
              >
                <LogIn className="size-4" /> Sign in to book
              </Button>
            )}

            <div className="mt-4 space-y-2 text-xs text-slate-500">
              <p className="flex items-start gap-2">
                <Lock className="mt-0.5 size-3.5 shrink-0 text-brand-600" />
                Seats are locked for 10 minutes while payment is pending.
              </p>
              <p className="flex items-start gap-2">
                <ShieldCheck className="mt-0.5 size-3.5 shrink-0 text-brand-600" />
                Atomic locks mean a seat can never be sold twice.
              </p>
            </div>
          </div>
        </aside>
      </div>
    </div>
  )
}
