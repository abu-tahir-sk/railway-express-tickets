"use client"

import { useCallback, useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { MapPin, Pencil, Plus, Power, Search } from "lucide-react"

import { api, ApiError, buildQuery } from "@/lib/api"
import { useAuth } from "@/lib/auth-context"
import type { Station } from "@/lib/types"
import { Alert, Badge, Button, Card, ConfirmDialog, EmptyState, Field, Input, Modal, PageHeader, Spinner } from "@/components/ui"

interface StationFormState {
  name: string
  code: string
  city: string
  division: string
}

const emptyForm: StationFormState = { name: "", code: "", city: "", division: "" }

export default function StationsPage() {
  const router = useRouter()
  const { token, logout } = useAuth()

  const [stations, setStations] = useState<Station[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [success, setSuccess] = useState("")
  const [search, setSearch] = useState("")
  const [query, setQuery] = useState("")
  const [reloadKey, setReloadKey] = useState(0)

  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<Station | null>(null)
  const [form, setForm] = useState<StationFormState>(emptyForm)
  const [formError, setFormError] = useState("")
  const [saving, setSaving] = useState(false)

  const [deactivating, setDeactivating] = useState<Station | null>(null)
  const [deleting, setDeleting] = useState(false)

  const load = useCallback(
    async (signal?: AbortSignal) => {
      if (!token) return
      setLoading(true)
      setError("")

      try {
        const response = await api<Station[]>(
          `/stations${buildQuery({ search: query || undefined, limit: 100 })}`,
          { token, signal },
        )
        setStations(response.data)
      } catch (err) {
        if (signal?.aborted) return
        if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
          logout()
          router.replace("/login")
          return
        }
        setError(err instanceof ApiError ? err.message : "Could not load stations")
      } finally {
        if (!signal?.aborted) setLoading(false)
      }
    },
    [token, query, logout, router],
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

  function openEdit(station: Station) {
    setEditing(station)
    setForm({
      name: station.name,
      code: station.code,
      city: station.city,
      division: station.division ?? "",
    })
    setFormError("")
    setModalOpen(true)
  }

  async function handleSave() {
    if (!token) return
    setFormError("")

    const payload = {
      name: form.name.trim(),
      code: form.code.trim().toUpperCase(),
      city: form.city.trim(),
      division: form.division.trim() || undefined,
    }

    if (payload.name.length < 2 || payload.city.length < 2) {
      setFormError("Name and city must be at least 2 characters.")
      return
    }

    if (!/^[A-Z0-9]{2,8}$/.test(payload.code)) {
      setFormError("Code must be 2–8 letters or numbers (e.g. DAKA).")
      return
    }

    setSaving(true)

    try {
      if (editing) {
        await api<Station>(`/stations/${editing._id}`, { method: "PATCH", token, body: payload })
        setSuccess(`Station ${payload.code} updated.`)
      } else {
        await api<Station>("/stations", { method: "POST", token, body: payload })
        setSuccess(`Station ${payload.code} created.`)
      }
      setModalOpen(false)
      setReloadKey((key) => key + 1)
    } catch (err) {
      setFormError(err instanceof ApiError ? err.message : "Could not save the station")
    } finally {
      setSaving(false)
    }
  }

  async function handleDeactivate() {
    if (!token || !deactivating) return
    setDeleting(true)

    try {
      await api<{ message: string }>(`/stations/${deactivating._id}`, { method: "DELETE", token })
      setSuccess(`Station ${deactivating.code} deactivated.`)
      setDeactivating(null)
      setReloadKey((key) => key + 1)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not deactivate the station")
      setDeactivating(null)
    } finally {
      setDeleting(false)
    }
  }

  return (
    <div>
      <PageHeader
        eyebrow="Network"
        title="Stations"
        description="Every active boarding point on the network. Deactivate a station to hide it from search."
        actions={
          <Button onClick={openCreate}>
            <Plus className="size-4" /> Add station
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
          <Alert tone="error" title="Could not load stations">
            {error}
          </Alert>
        </div>
      ) : null}

      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 py-3">
          <form
            onSubmit={(event) => {
              event.preventDefault()
              setQuery(search.trim())
            }}
            className="flex w-full items-center gap-2 sm:w-auto"
          >
            <div className="relative flex-1 sm:w-72">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
              <Input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search name, code or city"
                className="pl-9"
              />
            </div>
            <Button type="submit" variant="outline">
              Search
            </Button>
            {query ? (
              <Button
                type="button"
                variant="ghost"
                onClick={() => {
                  setSearch("")
                  setQuery("")
                }}
              >
                Reset
              </Button>
            ) : null}
          </form>

          <p className="text-xs text-slate-500">
            {loading ? "Loading…" : `${stations.length} active station${stations.length === 1 ? "" : "s"}`}
          </p>
        </div>

        {loading ? (
          <div className="grid place-items-center py-16">
            <Spinner />
          </div>
        ) : stations.length === 0 ? (
          <div className="p-5">
            <EmptyState
              icon={<MapPin className="size-6" />}
              title="No stations found"
              description={query ? "Try a different search term." : "Create your first station to start scheduling trips."}
              action={
                <Button onClick={openCreate}>
                  <Plus className="size-4" /> Add station
                </Button>
              }
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="table-base">
              <thead className="table-head">
                <tr>
                  <th>Station</th>
                  <th>Code</th>
                  <th>City</th>
                  <th>Division</th>
                  <th>Status</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {stations.map((station) => (
                  <tr key={station._id} className="table-row">
                    <td className="font-semibold text-slate-900">{station.name}</td>
                    <td>
                      <span className="rounded-md bg-slate-100 px-2 py-1 font-mono text-xs font-bold text-slate-700">
                        {station.code}
                      </span>
                    </td>
                    <td>{station.city}</td>
                    <td className="text-slate-500">{station.division || "—"}</td>
                    <td>
                      <Badge tone="green">Active</Badge>
                    </td>
                    <td>
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => openEdit(station)}
                          className="grid size-8 place-items-center rounded-lg text-slate-500 transition hover:bg-brand-50 hover:text-brand-800"
                          aria-label={`Edit ${station.name}`}
                          title="Edit"
                        >
                          <Pencil className="size-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeactivating(station)}
                          className="grid size-8 place-items-center rounded-lg text-slate-500 transition hover:bg-rose-50 hover:text-rose-600"
                          aria-label={`Deactivate ${station.name}`}
                          title="Deactivate"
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
      </Card>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit ${editing.name}` : "Add a station"}
        description="Station codes are used in trip search, e.g. DAKA for Kamalapur."
        footer={
          <>
            <Button variant="outline" onClick={() => setModalOpen(false)} disabled={saving}>
              Cancel
            </Button>
            <Button onClick={handleSave} loading={saving}>
              {editing ? "Save changes" : "Create station"}
            </Button>
          </>
        }
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Station name" htmlFor="station-name" className="sm:col-span-2">
            <Input
              id="station-name"
              value={form.name}
              onChange={(event) => setForm({ ...form, name: event.target.value })}
              placeholder="e.g. Kamalapur Railway Station"
            />
          </Field>
          <Field label="Code" htmlFor="station-code" hint="2–8 letters/numbers">
            <Input
              id="station-code"
              value={form.code}
              onChange={(event) => setForm({ ...form, code: event.target.value.toUpperCase() })}
              placeholder="DAKA"
            />
          </Field>
          <Field label="City" htmlFor="station-city">
            <Input
              id="station-city"
              value={form.city}
              onChange={(event) => setForm({ ...form, city: event.target.value })}
              placeholder="Dhaka"
            />
          </Field>
          <Field label="Division" htmlFor="station-division" className="sm:col-span-2">
            <Input
              id="station-division"
              value={form.division}
              onChange={(event) => setForm({ ...form, division: event.target.value })}
              placeholder="Optional, e.g. Dhaka"
            />
          </Field>
        </div>

        {formError ? (
          <div className="mt-4">
            <Alert tone="error">{formError}</Alert>
          </div>
        ) : null}
      </Modal>

      <ConfirmDialog
        open={Boolean(deactivating)}
        title="Deactivate station?"
        description={`${deactivating?.name ?? "This station"} will be hidden from search and cannot be used for new trips. Existing trips are not deleted.`}
        confirmLabel="Deactivate"
        loading={deleting}
        onCancel={() => setDeactivating(null)}
        onConfirm={handleDeactivate}
      />
    </div>
  )
}
