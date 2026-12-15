"use client"

import { useCallback, useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { Pencil, Plus, Power, Search, Ticket, TrainFront, Trash2 } from "lucide-react"

import { api, ApiError, buildQuery } from "@/lib/api"
import { useAuth } from "@/lib/auth-context"
import { classLabel, SEAT_CLASS_LABELS, TRAIN_TYPE_LABELS } from "@/lib/format"
import type { Coach, SeatClass, Train, TrainType } from "@/lib/types"
import {
  Alert,
  Badge,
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
import { TrainTypeBadge } from "@/components/badges"

interface CoachRow {
  code: string
  class: SeatClass
  seats: string
}

interface TrainFormState {
  name: string
  number: string
  type: TrainType
  operator: string
  coaches: CoachRow[]
}

const emptyForm: TrainFormState = {
  name: "",
  number: "",
  type: "intercity",
  operator: "Indian Railways",
  coaches: [{ code: "A1", class: "ac", seats: "40" }],
}

export default function TrainsPage() {
  const router = useRouter()
  const { user, logout } = useAuth()

  const [trains, setTrains] = useState<Train[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [success, setSuccess] = useState("")
  const [search, setSearch] = useState("")
  const [query, setQuery] = useState("")
  const [type, setType] = useState<"" | TrainType>("")
  const [reloadKey, setReloadKey] = useState(0)

  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<Train | null>(null)
  const [form, setForm] = useState<TrainFormState>(emptyForm)
  const [formError, setFormError] = useState("")
  const [saving, setSaving] = useState(false)

  const [deactivating, setDeactivating] = useState<Train | null>(null)
  const [deleting, setDeleting] = useState(false)

  const load = useCallback(
    async (signal?: AbortSignal) => {
      if (!user) return
      setLoading(true)
      setError("")

      try {
        const response = await api<Train[]>(
          `/trains${buildQuery({ search: query || undefined, type: type || undefined, limit: 100 })}`,
          { signal },
        )
        setTrains(response.data)
      } catch (err) {
        if (signal?.aborted) return
        if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
          logout()
          router.replace("/login")
          return
        }
        setError(err instanceof ApiError ? err.message : "Could not load trains")
      } finally {
        if (!signal?.aborted) setLoading(false)
      }
    },
    [user, query, type, logout, router],
  )

  useEffect(() => {
    const controller = new AbortController()
    void load(controller.signal)
    return () => controller.abort()
  }, [load, reloadKey])

  function openCreate() {
    setEditing(null)
    setForm(emptyForm)
    setFormError("")
    setModalOpen(true)
  }

  function openEdit(train: Train) {
    setEditing(train)
    setForm({
      name: train.name,
      number: train.number,
      type: train.type,
      operator: train.operator ?? "",
      coaches: train.coaches.map((coach) => ({
        code: coach.code,
        class: coach.class,
        seats: String(coach.seats),
      })),
    })
    setFormError("")
    setModalOpen(true)
  }

  function updateCoach(index: number, patch: Partial<CoachRow>) {
    setForm((current) => ({
      ...current,
      coaches: current.coaches.map((coach, position) => (position === index ? { ...coach, ...patch } : coach)),
    }))
  }

  function addCoach() {
    setForm((current) => ({
      ...current,
      coaches: [
        ...current.coaches,
        { code: `B${current.coaches.length + 1}`, class: "non_ac", seats: "40" },
      ],
    }))
  }

  function removeCoach(index: number) {
    setForm((current) => ({
      ...current,
      coaches: current.coaches.filter((_, position) => position !== index),
    }))
  }

  async function handleSave() {
    if (!user) return
    setFormError("")

    const coaches: Coach[] = form.coaches.map((coach) => ({
      code: coach.code.trim().toUpperCase(),
      class: coach.class,
      seats: Number(coach.seats),
    }))

    if (form.name.trim().length < 2) {
      setFormError("Train name must be at least 2 characters.")
      return
    }
    if (!form.number.trim() || form.number.trim().length > 10) {
      setFormError("Train number is required (max 10 characters).")
      return
    }
    if (coaches.length === 0) {
      setFormError("A train needs at least one coach.")
      return
    }
    if (coaches.some((coach) => !/^[A-Z0-9]{1,4}$/.test(coach.code))) {
      setFormError("Coach codes must be 1–4 letters or numbers.")
      return
    }
    if (new Set(coaches.map((coach) => coach.code)).size !== coaches.length) {
      setFormError("Coach codes must be unique.")
      return
    }
    if (coaches.some((coach) => !Number.isInteger(coach.seats) || coach.seats < 1 || coach.seats > 120)) {
      setFormError("Each coach must have between 1 and 120 seats.")
      return
    }

    const payload = {
      name: form.name.trim(),
      number: form.number.trim().toUpperCase(),
      type: form.type,
      operator: form.operator.trim() || undefined,
      coaches,
    }

    setSaving(true)

    try {
      if (editing) {
        await api<Train>(`/trains/${editing._id}`, { method: "PATCH", body: payload })
        setSuccess(`Train ${payload.number} updated.`)
      } else {
        await api<Train>("/trains", { method: "POST", body: payload })
        setSuccess(`Train ${payload.number} created with ${coaches.reduce((sum, coach) => sum + coach.seats, 0)} seats.`)
      }
      setModalOpen(false)
      setReloadKey((key) => key + 1)
    } catch (err) {
      setFormError(err instanceof ApiError ? err.message : "Could not save the train")
    } finally {
      setSaving(false)
    }
  }

  async function handleDeactivate() {
    if (!user || !deactivating) return
    setDeleting(true)

    try {
      await api<{ message: string }>(`/trains/${deactivating._id}`, { method: "DELETE" })
      setSuccess(`Train ${deactivating.number} deactivated.`)
      setDeactivating(null)
      setReloadKey((key) => key + 1)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not deactivate the train")
      setDeactivating(null)
    } finally {
      setDeleting(false)
    }
  }

  const totalSeats = form.coaches.reduce((sum, coach) => sum + (Number(coach.seats) || 0), 0)

  return (
    <div>
      <PageHeader
        eyebrow="Fleet"
        title="Trains"
        description="Train profiles and coach layouts. Operators only see and manage the trains they created."
        actions={
          <Button onClick={openCreate}>
            <Plus className="size-4" /> Add train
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
          <Alert tone="error" title="Could not load trains">
            {error}
          </Alert>
        </div>
      ) : null}

      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 py-3">
          <div className="flex flex-1 flex-wrap items-center gap-2">
            <form
              onSubmit={(event) => {
                event.preventDefault()
                setQuery(search.trim())
              }}
              className="flex flex-1 items-center gap-2"
            >
              <div className="relative flex-1 sm:w-64 sm:flex-none">
                <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
                <Input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search by name or number"
                  className="pl-9"
                />
              </div>
              <Button type="submit" variant="outline">
                Search
              </Button>
            </form>
            <Select
              value={type}
              onChange={(event) => setType(event.target.value as "" | TrainType)}
              className="w-full sm:w-40"
            >
              <option value="">All types</option>
              <option value="intercity">Intercity</option>
              <option value="express">Express</option>
              <option value="mail">Mail</option>
              <option value="local">Local</option>
            </Select>
          </div>
          <p className="text-xs text-slate-500">
            {loading ? "Loading…" : `${trains.length} active train${trains.length === 1 ? "" : "s"}`}
          </p>
        </div>

        {loading ? (
          <div className="grid place-items-center py-16">
            <Spinner />
          </div>
        ) : trains.length === 0 ? (
          <div className="p-5">
            <EmptyState
              icon={<TrainFront className="size-6" />}
              title="No trains found"
              description="Create a train profile with a coach layout to schedule trips."
              action={
                <Button onClick={openCreate}>
                  <Plus className="size-4" /> Add train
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
                  <th>Type</th>
                  <th>Coach layout</th>
                  <th>Seats</th>
                  <th>Operator</th>
                  <th>Added by</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {trains.map((train) => {
                  const seats = train.coaches.reduce((sum, coach) => sum + coach.seats, 0)
                  const owner = typeof train.createdBy === "object" ? train.createdBy : null
                  const ownerId = typeof train.createdBy === "string" ? train.createdBy : train.createdBy?._id
                  const canManage = user?.role === "admin" || ownerId === user?.id
                  return (
                    <tr key={train._id} className="table-row">
                      <td>
                        <p className="font-semibold text-slate-900">{train.name}</p>
                        <p className="font-mono text-xs text-slate-500">#{train.number}</p>
                      </td>
                      <td>
                        <TrainTypeBadge type={train.type} />
                      </td>
                      <td>
                        <div className="flex max-w-xs flex-wrap gap-1">
                          {train.coaches.map((coach) => (
                            <span
                              key={coach.code}
                              className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-slate-600"
                              title={`${coach.seats} seats`}
                            >
                              {coach.code} · {SEAT_CLASS_LABELS[coach.class]}
                            </span>
                          ))}
                        </div>
                        <p className="mt-1 text-[11px] text-slate-400">{train.coaches.length} coaches</p>
                      </td>
                      <td className="font-semibold text-slate-800">{seats}</td>
                      <td className="text-xs text-slate-500">{train.operator || "—"}</td>
                      <td className="text-xs text-slate-500">
                        {owner ? (
                          <>
                            <p className="font-medium text-slate-700">{owner.name}</p>
                            <p className="text-[11px] text-slate-400">{owner.email}</p>
                          </>
                        ) : (
                          "—"
                        )}
                      </td>
                      <td>
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => router.push(`/trains/${train._id}/tickets`)}
                            className="grid size-8 place-items-center rounded-lg text-slate-500 transition hover:bg-brand-50 hover:text-brand-800"
                            aria-label={`View tickets for ${train.name}`}
                            title="View tickets"
                          >
                            <Ticket className="size-4" />
                          </button>
                          {canManage ? (
                            <>
                              <button
                                type="button"
                                onClick={() => openEdit(train)}
                                className="grid size-8 place-items-center rounded-lg text-slate-500 transition hover:bg-brand-50 hover:text-brand-800"
                                aria-label={`Edit ${train.name}`}
                                title="Edit"
                              >
                                <Pencil className="size-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeactivating(train)}
                                className="grid size-8 place-items-center rounded-lg text-slate-500 transition hover:bg-rose-50 hover:text-rose-600"
                                aria-label={`Deactivate ${train.name}`}
                                title="Deactivate"
                              >
                                <Power className="size-4" />
                              </button>
                            </>
                          ) : (
                            <span className="text-[11px] font-medium text-slate-400" title="Only the creator can manage this train">
                              View only
                            </span>
                          )}
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit ${editing.name}` : "Add a train"}
        description="Coach codes become seat prefixes, e.g. A1-01."
        size="lg"
        footer={
          <>
            <Button variant="outline" onClick={() => setModalOpen(false)} disabled={saving}>
              Cancel
            </Button>
            <Button onClick={handleSave} loading={saving}>
              {editing ? "Save changes" : "Create train"}
            </Button>
          </>
        }
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Train name" htmlFor="train-name">
            <Input
              id="train-name"
              value={form.name}
              onChange={(event) => setForm({ ...form, name: event.target.value })}
              placeholder="e.g. Subarna Express"
            />
          </Field>
          <Field label="Train number" htmlFor="train-number" hint="Unique, e.g. 701">
            <Input
              id="train-number"
              value={form.number}
              onChange={(event) => setForm({ ...form, number: event.target.value.toUpperCase() })}
              placeholder="701"
            />
          </Field>
          <Field label="Type" htmlFor="train-type">
            <Select
              id="train-type"
              value={form.type}
              onChange={(event) => setForm({ ...form, type: event.target.value as TrainType })}
            >
              {Object.entries(TRAIN_TYPE_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Operator" htmlFor="train-operator">
            <Input
              id="train-operator"
              value={form.operator}
              onChange={(event) => setForm({ ...form, operator: event.target.value })}
              placeholder="Indian Railways"
            />
          </Field>
        </div>

        <div className="mt-5 rounded-xl border border-slate-200 p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-sm font-bold text-slate-900">Coach layout</p>
              <p className="text-xs text-slate-500">Total capacity: {totalSeats} seats</p>
            </div>
            <Button type="button" variant="outline" size="sm" onClick={addCoach}>
              <Plus className="size-3.5" /> Add coach
            </Button>
          </div>

          <div className="mt-3 hidden grid-cols-[80px_1fr_90px_32px] gap-2 px-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400 sm:grid">
            <span>Code</span>
            <span>Class</span>
            <span>Seats</span>
            <span />
          </div>

          <div className="mt-2 space-y-2">
            {form.coaches.map((coach, index) => (
              <div key={index} className="grid grid-cols-[80px_1fr_90px_32px] items-center gap-2">
                <Input
                  value={coach.code}
                  onChange={(event) => updateCoach(index, { code: event.target.value.toUpperCase() })}
                  placeholder="A1"
                  aria-label={`Coach ${index + 1} code`}
                />
                <Select
                  value={coach.class}
                  onChange={(event) => updateCoach(index, { class: event.target.value as SeatClass })}
                  aria-label={`Coach ${index + 1} class`}
                >
                  {Object.entries(SEAT_CLASS_LABELS).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </Select>
                <Input
                  type="number"
                  min={1}
                  max={120}
                  value={coach.seats}
                  onChange={(event) => updateCoach(index, { seats: event.target.value })}
                  aria-label={`Coach ${index + 1} seats`}
                />
                <button
                  type="button"
                  onClick={() => removeCoach(index)}
                  disabled={form.coaches.length === 1}
                  className="grid size-8 place-items-center rounded-lg text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 disabled:cursor-not-allowed disabled:opacity-40"
                  aria-label={`Remove coach ${index + 1}`}
                  title="Remove coach"
                >
                  <Trash2 className="size-4" />
                </button>
              </div>
            ))}
          </div>

          <p className="mt-3 text-[11px] text-slate-400">
            Seats are generated as <span className="font-mono">CODE-01</span> … <span className="font-mono">CODE-NN</span>.
            A coach can hold 1–120 seats.
          </p>
        </div>

        {formError ? (
          <div className="mt-4">
            <Alert tone="error">{formError}</Alert>
          </div>
        ) : null}
      </Modal>

      <ConfirmDialog
        open={Boolean(deactivating)}
        title="Deactivate train?"
        description={`${deactivating?.name ?? "This train"} will be hidden from search and cannot be used for new trips. Existing trips stay intact.`}
        confirmLabel="Deactivate"
        loading={deleting}
        onCancel={() => setDeactivating(null)}
        onConfirm={handleDeactivate}
      />
    </div>
  )
}
