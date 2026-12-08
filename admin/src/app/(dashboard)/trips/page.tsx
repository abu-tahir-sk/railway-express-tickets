"use client"

import { useCallback, useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Pencil,
  Plus,
  Power,
  RefreshCw,
  X,
} from "lucide-react"

import { api, ApiError, buildQuery } from "@/lib/api"
import { useAuth } from "@/lib/auth-context"
import {
  classLabel,
  dhakaInputToIso,
  formatDate,
  formatDateTime,
  formatMoney,
  toDhakaInput,
} from "@/lib/format"
import type { Fares, PaginationMeta, SeatClass, Station, Train, Trip, TripStatus } from "@/lib/types"
import {
  Alert,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  Field,
  Input,
  Modal,
  PageHeader,
  Select,
  Spinner,
} from "@/components/ui"
import { TripStatusBadge } from "@/components/badges"

interface TripFormState {
  trainId: string
  from: string
  to: string
  departureAt: string
  arrivalAt: string
  fares: Record<SeatClass, string>
  status: TripStatus
}

function defaultForm(stations: Station[], trains: Train[]): TripFormState {
  const tomorrow = Date.now() + 24 * 60 * 60 * 1000
  return {
    trainId: trains[0]?._id ?? "",
    from: stations[0]?._id ?? "",
    to: stations[1]?._id ?? "",
    departureAt: toDhakaInput(new Date(tomorrow).toISOString()),
    arrivalAt: toDhakaInput(new Date(tomorrow + 5 * 60 * 60 * 1000).toISOString()),
    fares: { ac: "1200", non_ac: "650", sleeper: "450" },
    status: "scheduled",
  }
}

export default function TripsPage() {
  const router = useRouter()
  const { token, logout } = useAuth()

  const [trips, setTrips] = useState<Trip[]>([])
  const [meta, setMeta] = useState<PaginationMeta | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [success, setSuccess] = useState("")
  const [reloadKey, setReloadKey] = useState(0)

  const [filterFrom, setFilterFrom] = useState("")
  const [filterTo, setFilterTo] = useState("")
  const [filterDate, setFilterDate] = useState("")
  const [page, setPage] = useState(1)

  const [stations, setStations] = useState<Station[]>([])
  const [trains, setTrains] = useState<Train[]>([])

  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<Trip | null>(null)
  const [form, setForm] = useState<TripFormState>(() => defaultForm([], []))
  const [formError, setFormError] = useState("")
  const [saving, setSaving] = useState(false)

  const [cancellingTrip, setCancellingTrip] = useState<Trip | null>(null)
  const [cancelling, setCancelling] = useState(false)

  const handleAuthError = useCallback(
    (err: unknown): boolean => {
      if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
        logout()
        router.replace("/login")
        return true
      }
      return false
    },
    [logout, router],
  )

  const load = useCallback(
    async (signal?: AbortSignal) => {
      if (!token) return
      setLoading(true)
      setError("")

      try {
        const response = await api<Trip[]>(
          `/trips${buildQuery({
            from: filterFrom || undefined,
            to: filterTo || undefined,
            date: filterDate || undefined,
            page,
            limit: 20,
          })}`,
          { token, signal },
        )
        setTrips(response.data)
        setMeta(response.meta ?? null)
      } catch (err) {
        if (signal?.aborted) return
        if (handleAuthError(err)) return
        setError(err instanceof ApiError ? err.message : "Could not load trips")
      } finally {
        if (!signal?.aborted) setLoading(false)
      }
    },
    [token, filterFrom, filterTo, filterDate, page, handleAuthError],
  )

  useEffect(() => {
    const controller = new AbortController()
    void load(controller.signal)
    return () => controller.abort()
  }, [load, reloadKey])

  useEffect(() => {
    if (!token) return
    let active = true

    Promise.all([api<Station[]>("/stations?limit=100", { token }), api<Train[]>("/trains?limit=100", { token })])
      .then(([stationResponse, trainResponse]) => {
        if (!active) return
        setStations(stationResponse.data)
        setTrains(trainResponse.data)
      })
      .catch((err: unknown) => {
        if (!active) return
        handleAuthError(err)
      })

    return () => {
      active = false
    }
  }, [token, handleAuthError])

  function openCreate() {
    setEditing(null)
    setForm(defaultForm(stations, trains))
    setFormError("")
    setModalOpen(true)
  }

  function openEdit(trip: Trip) {
    setEditing(trip)
    setForm({
      trainId: trip.train._id,
      from: trip.from._id,
      to: trip.to._id,
      departureAt: toDhakaInput(trip.departureAt),
      arrivalAt: toDhakaInput(trip.arrivalAt),
      fares: {
        ac: String(trip.fares.ac),
        non_ac: String(trip.fares.non_ac),
        sleeper: String(trip.fares.sleeper),
      },
      status: trip.status,
    })
    setFormError("")
    setModalOpen(true)
  }

  async function handleSave() {
    if (!token) return
    setFormError("")

    if (!form.departureAt || !form.arrivalAt) {
      setFormError("Departure and arrival times are required.")
      return
    }

    const departureAt = dhakaInputToIso(form.departureAt)
    const arrivalAt = dhakaInputToIso(form.arrivalAt)

    if (new Date(arrivalAt).getTime() <= new Date(departureAt).getTime()) {
      setFormError("Arrival must be after departure.")
      return
    }

    const fares: Fares = {
      ac: Number(form.fares.ac),
      non_ac: Number(form.fares.non_ac),
      sleeper: Number(form.fares.sleeper),
    }

    if (Object.values(fares).some((fare) => !Number.isFinite(fare) || fare < 0)) {
      setFormError("Fares must be zero or a positive number.")
      return
    }

    setSaving(true)

    try {
      if (editing) {
        await api<Trip>(`/trips/${editing._id}`, {
          method: "PATCH",
          token,
          body: { departureAt, arrivalAt, fares, status: form.status },
        })
        setSuccess("Trip updated.")
      } else {
        if (!form.trainId || !form.from || !form.to) {
          setFormError("Pick a train and both stations.")
          setSaving(false)
          return
        }
        if (form.from === form.to) {
          setFormError("Origin and destination must be different.")
          setSaving(false)
          return
        }

        await api<Trip>("/trips", {
          method: "POST",
          token,
          body: {
            trainId: form.trainId,
            from: form.from,
            to: form.to,
            departureAt,
            arrivalAt,
            fares,
            status: form.status,
          },
        })
        setSuccess("Trip scheduled. Seats were generated from the coach layout.")
      }
      setModalOpen(false)
      setReloadKey((key) => key + 1)
    } catch (err) {
      if (handleAuthError(err)) return
      setFormError(err instanceof ApiError ? err.message : "Could not save the trip")
    } finally {
      setSaving(false)
    }
  }

  async function handleCancelTrip() {
    if (!token || !cancellingTrip) return
    setCancelling(true)

    try {
      await api<{ message: string }>(`/trips/${cancellingTrip._id}`, { method: "DELETE", token })
      setSuccess("Trip cancelled. Locked seats were released and pending bookings cancelled.")
      setCancellingTrip(null)
      setReloadKey((key) => key + 1)
    } catch (err) {
      if (handleAuthError(err)) return
      setError(err instanceof ApiError ? err.message : "Could not cancel the trip")
      setCancellingTrip(null)
    } finally {
      setCancelling(false)
    }
  }

  const selectedTrain = trains.find((train) => train._id === form.trainId)

  return (
    <div>
      <PageHeader
        eyebrow="Operations"
        title="Trips"
        description="Scheduled departures. Creating a trip expands the train's coach layout into bookable seats."
        actions={
          <Button onClick={openCreate}>
            <Plus className="size-4" /> Schedule trip
          </Button>
        }
      />

      {success ? (
        <div className="mb-4">
          <Alert tone="success">{success}</Alert>
        </div>
      ) : null}
      {error ? (
        <div className="mb-4">
          <Alert tone="error" title="Could not load trips">
            {error}
          </Alert>
        </div>
      ) : null}

      <Card className="mb-4">
        <div className="flex flex-wrap items-end gap-3 p-4">
          <Field label="From" htmlFor="filter-from" className="w-full sm:w-48">
            <Select
              id="filter-from"
              value={filterFrom}
              onChange={(event) => {
                setFilterFrom(event.target.value)
                setPage(1)
              }}
            >
              <option value="">Any origin</option>
              {stations.map((station) => (
                <option key={station._id} value={station._id}>
                  {station.code} · {station.city}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="To" htmlFor="filter-to" className="w-full sm:w-48">
            <Select
              id="filter-to"
              value={filterTo}
              onChange={(event) => {
                setFilterTo(event.target.value)
                setPage(1)
              }}
            >
              <option value="">Any destination</option>
              {stations.map((station) => (
                <option key={station._id} value={station._id}>
                  {station.code} · {station.city}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Date" htmlFor="filter-date" className="w-full sm:w-44">
            <Input
              id="filter-date"
              type="date"
              value={filterDate}
              onChange={(event) => {
                setFilterDate(event.target.value)
                setPage(1)
              }}
            />
          </Field>
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              setFilterFrom("")
              setFilterTo("")
              setFilterDate("")
              setPage(1)
            }}
          >
            <RefreshCw className="size-4" /> Reset
          </Button>
          <p className="ml-auto pb-2.5 text-xs text-slate-500">
            {loading ? "Loading…" : `${meta?.total ?? trips.length} trip${(meta?.total ?? trips.length) === 1 ? "" : "s"}`}
          </p>
        </div>
      </Card>

      <Card>
        {loading ? (
          <div className="grid place-items-center py-16">
            <Spinner />
          </div>
        ) : trips.length === 0 ? (
          <div className="p-5">
            <EmptyState
              icon={<CalendarDays className="size-6" />}
              title="No trips found"
              description="Adjust the filters or schedule a new departure."
              action={
                <Button onClick={openCreate}>
                  <Plus className="size-4" /> Schedule trip
                </Button>
              }
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="table-base">
              <thead className="table-head">
                <tr>
                  <th>Train</th>
                  <th>Route</th>
                  <th>Departure</th>
                  <th>Arrival</th>
                  <th>Fares</th>
                  <th>Seats</th>
                  <th>Status</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {trips.map((trip) => (
                  <tr key={trip._id} className="table-row">
                    <td>
                      <p className="font-semibold text-slate-900">{trip.train.name}</p>
                      <p className="font-mono text-xs text-slate-500">#{trip.train.number}</p>
                    </td>
                    <td>
                      <p className="font-medium text-slate-800">
                        {trip.from.code} <span className="text-slate-300">→</span> {trip.to.code}
                      </p>
                      <p className="text-xs text-slate-500">
                        {trip.from.city} → {trip.to.city}
                      </p>
                    </td>
                    <td className="whitespace-nowrap text-xs text-slate-600">
                      {formatDate(trip.departureAt)}
                      <span className="block font-semibold text-slate-800">{formatDateTime(trip.departureAt).split(", ")[1]}</span>
                    </td>
                    <td className="whitespace-nowrap text-xs text-slate-600">
                      {formatDate(trip.arrivalAt)}
                      <span className="block font-semibold text-slate-800">{formatDateTime(trip.arrivalAt).split(", ")[1]}</span>
                    </td>
                    <td>
                      <div className="flex flex-wrap gap-1">
                        <span className="rounded bg-brand-50 px-1.5 py-0.5 text-[11px] font-semibold text-brand-800">
                          AC {formatMoney(trip.fares.ac)}
                        </span>
                        <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-semibold text-slate-600">
                          NA {formatMoney(trip.fares.non_ac)}
                        </span>
                        <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-semibold text-slate-600">
                          SL {formatMoney(trip.fares.sleeper)}
                        </span>
                      </div>
                    </td>
                    <td>
                      <p className="text-sm font-semibold text-slate-800">{trip.availableSeats}</p>
                      <p className="text-[11px] text-slate-400">of {trip.totalSeats ?? "—"} free</p>
                    </td>
                    <td>
                      <TripStatusBadge status={trip.status} />
                    </td>
                    <td>
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => openEdit(trip)}
                          className="grid size-8 place-items-center rounded-lg text-slate-500 transition hover:bg-brand-50 hover:text-brand-800"
                          aria-label={`Edit trip ${trip.train.number}`}
                          title="Edit"
                        >
                          <Pencil className="size-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setCancellingTrip(trip)}
                          className="grid size-8 place-items-center rounded-lg text-slate-500 transition hover:bg-rose-50 hover:text-rose-600"
                          aria-label={`Cancel trip ${trip.train.number}`}
                          title="Cancel trip"
                        >
                          <Power className="size-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {meta && meta.totalPages > 1 ? (
          <div className="flex items-center justify-between gap-3 border-t border-slate-200 px-4 py-3">
            <p className="text-xs text-slate-500">
              Page {meta.page} of {meta.totalPages}
            </p>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" disabled={meta.page <= 1} onClick={() => setPage(meta.page - 1)}>
                <ChevronLeft className="size-4" /> Previous
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={meta.page >= meta.totalPages}
                onClick={() => setPage(meta.page + 1)}
              >
                Next <ChevronRight className="size-4" />
              </Button>
            </div>
          </div>
        ) : null}
      </Card>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? "Edit trip" : "Schedule a trip"}
        description={
          editing
            ? "Updating fares also updates the price of unsold seats on this trip."
            : "Seats are generated automatically from the selected train's coach layout."
        }
        size="lg"
        footer={
          <>
            <Button variant="outline" onClick={() => setModalOpen(false)} disabled={saving}>
              Cancel
            </Button>
            <Button onClick={handleSave} loading={saving}>
              {editing ? "Save changes" : "Schedule trip"}
            </Button>
          </>
        }
      >
        {editing ? (
          <div className="mb-4 rounded-xl bg-slate-50 px-4 py-3 text-sm">
            <p className="font-semibold text-slate-800">
              {editing.train.name} ({editing.train.number})
            </p>
            <p className="text-xs text-slate-500">
              {editing.from.name} → {editing.to.name}
            </p>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Train" htmlFor="trip-train" className="sm:col-span-2">
              <Select
                id="trip-train"
                value={form.trainId}
                onChange={(event) => setForm({ ...form, trainId: event.target.value })}
              >
                <option value="">Select a train</option>
                {trains.map((train) => (
                  <option key={train._id} value={train._id}>
                    {train.name} ({train.number}) · {train.coaches.length} coaches
                  </option>
                ))}
              </Select>
              {selectedTrain ? (
                <p className="mt-1.5 text-xs text-slate-500">
                  {selectedTrain.coaches.reduce((sum, coach) => sum + coach.seats, 0)} seats will be generated.
                </p>
              ) : null}
            </Field>

            <Field label="Origin station" htmlFor="trip-from">
              <Select
                id="trip-from"
                value={form.from}
                onChange={(event) => setForm({ ...form, from: event.target.value })}
              >
                <option value="">Select origin</option>
                {stations.map((station) => (
                  <option key={station._id} value={station._id}>
                    {station.code} · {station.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Destination station" htmlFor="trip-to">
              <Select
                id="trip-to"
                value={form.to}
                onChange={(event) => setForm({ ...form, to: event.target.value })}
              >
                <option value="">Select destination</option>
                {stations.map((station) => (
                  <option key={station._id} value={station._id}>
                    {station.code} · {station.name}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
        )}

        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <Field label="Departure (Dhaka time)" htmlFor="trip-departure">
            <Input
              id="trip-departure"
              type="datetime-local"
              value={form.departureAt}
              onChange={(event) => setForm({ ...form, departureAt: event.target.value })}
            />
          </Field>
          <Field label="Arrival (Dhaka time)" htmlFor="trip-arrival">
            <Input
              id="trip-arrival"
              type="datetime-local"
              value={form.arrivalAt}
              onChange={(event) => setForm({ ...form, arrivalAt: event.target.value })}
            />
          </Field>
        </div>

        <div className="mt-4 grid gap-4 sm:grid-cols-3">
          {(["ac", "non_ac", "sleeper"] as SeatClass[]).map((seatClass) => (
            <Field key={seatClass} label={`${classLabel(seatClass)} fare (৳)`} htmlFor={`fare-${seatClass}`}>
              <Input
                id={`fare-${seatClass}`}
                type="number"
                min={0}
                value={form.fares[seatClass]}
                onChange={(event) =>
                  setForm({ ...form, fares: { ...form.fares, [seatClass]: event.target.value } })
                }
              />
            </Field>
          ))}
        </div>

        <div className="mt-4 sm:w-56">
          <Field label="Status" htmlFor="trip-status">
            <Select
              id="trip-status"
              value={form.status}
              onChange={(event) => setForm({ ...form, status: event.target.value as TripStatus })}
            >
              <option value="scheduled">Scheduled</option>
              <option value="departed">Departed</option>
              <option value="completed">Completed</option>
              <option value="cancelled">Cancelled</option>
            </Select>
          </Field>
          <p className="mt-1.5 text-[11px] text-slate-400">
            Use the cancel action to release seats and cancel pending bookings.
          </p>
        </div>

        {formError ? (
          <div className="mt-4">
            <Alert tone="error">{formError}</Alert>
          </div>
        ) : null}
      </Modal>

      <ConfirmDialog
        open={Boolean(cancellingTrip)}
        title="Cancel this trip?"
        description="The trip is closed, locked seats are released and pending bookings are cancelled. Confirmed bookings are not refunded automatically."
        confirmLabel="Cancel trip"
        loading={cancelling}
        onCancel={() => setCancellingTrip(null)}
        onConfirm={handleCancelTrip}
      />
    </div>
  )
}
