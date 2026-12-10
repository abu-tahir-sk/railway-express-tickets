"use client"

import Link from "next/link"
import { useEffect, useState } from "react"
import { ArrowLeft, CalendarDays, MapPin, Route, TrainFront, Users } from "lucide-react"
import { useRouter, useSearchParams } from "next/navigation"

import { SearchForm } from "@/components/SearchForm"
import { api } from "@/lib/api"
import { formatDate } from "@/lib/format"
import type { Train } from "@/lib/types"

const STATION_NAMES: Record<string, string> = {
  NDLS: "New Delhi",
  MMCT: "Mumbai Central",
  HWH: "Howrah (Kolkata)",
  MAS: "Chennai Central",
  SBC: "Bengaluru",
  JP: "Jaipur",
  LKO: "Lucknow",
}

function stationLabel(code: string): string {
  const clean = code.trim().toUpperCase()
  if (!clean) return "Not selected"
  const name = STATION_NAMES[clean]
  return name ? `${name} (${clean})` : clean
}

export function SearchView() {
  const router = useRouter()
  const params = useSearchParams()
  const from = (params.get("from") ?? "").toUpperCase()
  const to = (params.get("to") ?? "").toUpperCase()
  const date = params.get("date") ?? ""
  const passengers = params.get("passengers") ?? "1"
  const travelClass = params.get("class") ?? "any"

  const hasRoute = Boolean(from && to && date)
  const searchKey = `${from}|${to}|${date}`

  const [trains, setTrains] = useState<Train[]>([])
  const [total, setTotal] = useState<number | null>(null)
  const [loadingTrains, setLoadingTrains] = useState(true)
  const [selectedTrainId, setSelectedTrainId] = useState<string>("")

  const selectedTrain = trains.find((train) => train._id === selectedTrainId) ?? null

  // Restore the previously selected train when the user comes back to this search.
  useEffect(() => {
    const saved = window.sessionStorage.getItem(`search:selectedTrain:${searchKey}`)
    setSelectedTrainId(saved ?? "")
  }, [searchKey])

  function selectTrain(trainId: string) {
    setSelectedTrainId(trainId)
    window.sessionStorage.setItem(`search:selectedTrain:${searchKey}`, trainId)
  }

  function continueToBooking() {
    if (!selectedTrain) return

    const query = new URLSearchParams()
    if (from) query.set("from", from)
    if (to) query.set("to", to)
    if (date) query.set("date", date)
    query.set("train", selectedTrain.number)
    router.push(`/trips?${query.toString()}`)
  }

  useEffect(() => {
    const controller = new AbortController()

    async function loadTrains() {
      setLoadingTrains(true)
      try {
        // Load all trains for a quick total/count view (no route/date filter).
        const res = await api<Train[]>("/trains?limit=100", { signal: controller.signal })
        setTrains(res.data)
        setTotal(res.meta?.total ?? res.data.length)
      } catch {
        if (!controller.signal.aborted) {
          setTrains([])
          setTotal(0)
        }
      } finally {
        if (!controller.signal.aborted) setLoadingTrains(false)
      }
    }

    void loadTrains()
    return () => controller.abort()
  }, [])

  return (
    <main className="min-h-[70vh] bg-slate-50">
      <div className="border-b border-slate-200 bg-white">
        <div className="container-page py-8">
          <Link href="/" className="inline-flex items-center gap-2 text-sm text-slate-500 hover:text-slate-900">
            <ArrowLeft className="size-4" />
            Back to home
          </Link>
          <p className="mt-4 text-xs font-semibold uppercase tracking-[0.18em] text-brand-800">Plan a journey</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-900">Search trains in detail</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">
            Pick your route and travel date. This page is the starting point for a detailed search view; live results
            are not connected yet.
          </p>
        </div>
      </div>

      <div className="container-page grid gap-6 py-8 lg:grid-cols-[1.1fr_0.9fr]">
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card">
          <div className="mb-5 flex items-center justify-between gap-4 border-b border-slate-100 pb-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Journey details</h2>
              <p className="mt-1 text-sm text-slate-500">Choose stations and date, then review the plan below.</p>
            </div>
            <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600">Draft</span>
          </div>

          <div className="mx-auto max-w-3xl">
            <SearchForm
              actionPath="/search"
              initial={{ from: from || "NDLS", to: to || "MMCT", date: date || undefined }}
            />
          </div>

          <div className="mt-6 grid gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1.5 block text-xs font-semibold uppercase tracking-[0.12em] text-slate-500">
                Passengers
              </span>
              <div className="relative">
                <Users className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
                <select className="input pl-9" value={passengers} disabled>
                  <option value="1">1 passenger</option>
                  <option value="2">2 passengers</option>
                  <option value="3">3 passengers</option>
                  <option value="4">4 passengers</option>
                </select>
              </div>
              <p className="mt-1 text-xs text-slate-400">Selection will be enabled when search is connected.</p>
            </label>

            <label className="block">
              <span className="mb-1.5 block text-xs font-semibold uppercase tracking-[0.12em] text-slate-500">
                Class
              </span>
              <select className="input" value={travelClass} disabled>
                <option value="any">Any class</option>
                <option value="ac">AC</option>
                <option value="non_ac">Non-AC</option>
                <option value="sleeper">Sleeper</option>
              </select>
              <p className="mt-1 text-xs text-slate-400">Filter options coming later.</p>
            </label>
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-base font-semibold text-slate-900">Search summary</h2>
          <p className="mt-1 text-sm text-slate-500">A quick look at what you’ve selected so far.</p>

          <dl className="mt-5 space-y-4">
            <div className="flex items-start gap-3">
              <span className="mt-0.5 grid size-9 place-items-center rounded-lg bg-brand-50 text-brand-800">
                <MapPin className="size-4" />
              </span>
              <div>
                <dt className="text-xs font-medium uppercase tracking-[0.12em] text-slate-400">From</dt>
                <dd className="mt-0.5 text-sm font-medium text-slate-900">{stationLabel(from)}</dd>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <span className="mt-0.5 grid size-9 place-items-center rounded-lg bg-brand-50 text-brand-800">
                <Route className="size-4" />
              </span>
              <div>
                <dt className="text-xs font-medium uppercase tracking-[0.12em] text-slate-400">To</dt>
                <dd className="mt-0.5 text-sm font-medium text-slate-900">{stationLabel(to)}</dd>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <span className="mt-0.5 grid size-9 place-items-center rounded-lg bg-brand-50 text-brand-800">
                <CalendarDays className="size-4" />
              </span>
              <div>
                <dt className="text-xs font-medium uppercase tracking-[0.12em] text-slate-400">Travel date</dt>
                <dd className="mt-0.5 text-sm font-medium text-slate-900">
                  {date ? formatDate(`${date}T00:00:00+05:30`) : "Not selected"}
                </dd>
              </div>
            </div>
          </dl>

          <div className="mt-6 rounded-xl border border-slate-200 bg-slate-50 px-4 py-5">
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-slate-400">Available trains</p>
            <p className="mt-2 text-3xl font-extrabold tracking-tight text-slate-900">
              {loadingTrains ? "—" : (total ?? 0)}
            </p>
            <p className="mt-1 text-sm text-slate-500">
              {loadingTrains ? "Loading trains..." : `Total trains in the system${hasRoute ? " (not filtered by route yet)" : ""}.`}
            </p>

            <div className="mt-4 border-t border-slate-200 pt-4">
              <p className="text-xs font-semibold uppercase tracking-[0.12em] text-slate-400">Selected train</p>
              {selectedTrain ? (
                <div className="mt-2">
                  <p className="text-sm font-semibold text-slate-900">{selectedTrain.name}</p>
                  <p className="text-xs text-slate-500">#{selectedTrain.number} · {selectedTrain.type}</p>
                </div>
              ) : (
                <p className="mt-2 text-sm text-slate-500">No train selected yet.</p>
              )}

              <button
                type="button"
                disabled={!selectedTrain}
                onClick={continueToBooking}
                className="btn-primary mt-4 h-9 w-full disabled:cursor-not-allowed disabled:opacity-50"
              >
                Continue to booking
              </button>
              <p className="mt-2 text-xs text-slate-400">
                Opens departures for this train. Use your browser back button to return to this search.
              </p>
            </div>
          </div>
        </section>
      </div>

      <div className="container-page pb-10">
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Choose a train</h2>
              <p className="mt-1 text-sm text-slate-500">Select a train from the list. Details are shown for the selected one.</p>
            </div>
            <span className="inline-flex items-center gap-2 rounded-full bg-brand-50 px-3 py-1 text-xs font-semibold text-brand-800">
              <TrainFront className="size-3.5" />
              {loadingTrains ? "Loading" : `${total ?? trains.length} total`}
            </span>
          </div>

          <div className="mt-5 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {loadingTrains ? (
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-500">Loading train data...</div>
            ) : trains.length === 0 ? (
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-500">No trains found.</div>
            ) : (
              trains.map((train) => {
                const selected = train._id === selectedTrainId
                const seats = train.coaches.reduce((sum, coach) => sum + coach.seats, 0)
                return (
                  <button
                    key={train._id}
                    type="button"
                    onClick={() => selectTrain(train._id)}
                    className={`rounded-xl border p-4 text-left transition ${
                      selected
                        ? "border-brand-700 bg-brand-50 ring-1 ring-brand-700"
                        : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-sm font-semibold text-slate-900">{train.name}</p>
                        <p className="mt-0.5 font-mono text-xs text-slate-500">#{train.number}</p>
                      </div>
                      <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${selected ? "bg-brand-700 text-white" : "bg-slate-100 text-slate-600"}`}>
                        {selected ? "Selected" : "Select"}
                      </span>
                    </div>
                    <div className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600">
                      <span className="capitalize">{train.type}</span>
                      <span>{train.coaches.length} coaches</span>
                      <span>{seats} seats</span>
                    </div>
                    <p className="mt-2 text-xs text-slate-500">Operator: {train.operator || "Indian Railways"}</p>
                  </button>
                )
              })
            )}
          </div>

          {selectedTrain ? (
            <div className="mt-6 rounded-xl border border-slate-200 bg-slate-50 p-4">
              <p className="text-xs font-semibold uppercase tracking-[0.12em] text-slate-400">Train details</p>
              <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div><p className="text-xs text-slate-500">Name</p><p className="text-sm font-medium text-slate-900">{selectedTrain.name}</p></div>
                <div><p className="text-xs text-slate-500">Number</p><p className="text-sm font-medium text-slate-900">#{selectedTrain.number}</p></div>
                <div><p className="text-xs text-slate-500">Type</p><p className="text-sm font-medium capitalize text-slate-900">{selectedTrain.type}</p></div>
                <div><p className="text-xs text-slate-500">Total seats</p><p className="text-sm font-medium text-slate-900">{selectedTrain.coaches.reduce((s, c) => s + c.seats, 0)}</p></div>
              </div>
            </div>
          ) : null}
        </section>
      </div>
    </main>
  )
}

