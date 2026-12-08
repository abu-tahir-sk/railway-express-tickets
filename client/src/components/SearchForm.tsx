"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { ArrowRightLeft, CalendarDays, Search } from "lucide-react"

import { api, ApiError } from "@/lib/api"
import { todayDhaka } from "@/lib/format"
import type { Station } from "@/lib/types"
import { Alert, Button, Field, Select } from "@/components/ui"

interface SearchFormProps {
  variant?: "hero" | "compact"
  initial?: {
    from?: string
    to?: string
    date?: string
    seatClass?: string
  }
}

const quickRoutes = [
  { from: "DAKA", to: "CTG", label: "Dhaka → Chattogram" },
  { from: "DAKA", to: "SYL", label: "Dhaka → Sylhet" },
  { from: "DAKA", to: "CXB", label: "Dhaka → Cox's Bazar" },
  { from: "DAKA", to: "RAJ", label: "Dhaka → Rajshahi" },
]

export function SearchForm({ variant = "hero", initial }: SearchFormProps) {
  const router = useRouter()
  const [stations, setStations] = useState<Station[]>([])
  const [loadError, setLoadError] = useState("")
  const [attempt, setAttempt] = useState(0)

  const [from, setFrom] = useState(initial?.from ?? "DAKA")
  const [to, setTo] = useState(initial?.to ?? "CTG")
  const [date, setDate] = useState(initial?.date ?? todayDhaka())
  const [seatClass, setSeatClass] = useState(initial?.seatClass ?? "")
  const [error, setError] = useState("")

  useEffect(() => {
    let active = true
    setLoadError("")

    api<Station[]>("/stations?limit=100")
      .then((response) => {
        if (active) setStations(response.data)
      })
      .catch((err: unknown) => {
        if (active) setLoadError(err instanceof ApiError ? err.message : "Could not load stations")
      })

    return () => {
      active = false
    }
  }, [attempt])

  function swap() {
    setFrom(to)
    setTo(from)
  }

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (!from || !to) {
      setError("Pick both an origin and a destination.")
      return
    }

    if (from === to) {
      setError("Origin and destination must be different.")
      return
    }

    const params = new URLSearchParams({ from, to, date })
    if (seatClass) params.set("class", seatClass)
    router.push(`/trips?${params.toString()}`)
  }

  function goRoute(route: { from: string; to: string }) {
    const params = new URLSearchParams({ from: route.from, to: route.to, date: todayDhaka() })
    router.push(`/trips?${params.toString()}`)
  }

  const stationOptions = stations.length > 0 ? stations : []

  const fields = (
    <>
      <Field label="From" htmlFor={`${variant}-from`}>
        <Select id={`${variant}-from`} value={from} onChange={(event) => setFrom(event.target.value)}>
          {stationOptions.length === 0 ? <option value={from}>{from}</option> : null}
          {stationOptions.map((station) => (
            <option key={station._id} value={station.code}>
              {station.name} ({station.code})
            </option>
          ))}
        </Select>
      </Field>
      <Field label="To" htmlFor={`${variant}-to`}>
        <Select id={`${variant}-to`} value={to} onChange={(event) => setTo(event.target.value)}>
          {stationOptions.length === 0 ? <option value={to}>{to}</option> : null}
          {stationOptions.map((station) => (
            <option key={station._id} value={station.code}>
              {station.name} ({station.code})
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Journey date" htmlFor={`${variant}-date`}>
        <div className="relative">
          <CalendarDays className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
          <input
            id={`${variant}-date`}
            type="date"
            value={date}
            min={todayDhaka()}
            onChange={(event) => setDate(event.target.value)}
            className="h-11 w-full rounded-xl border border-slate-300 bg-white pl-10 pr-3 text-sm text-slate-900 shadow-sm outline-none transition focus:border-brand-500 focus:ring-4 focus:ring-brand-500/10"
            required
          />
        </div>
      </Field>
      <Field label="Class" htmlFor={`${variant}-class`}>
        <Select id={`${variant}-class`} value={seatClass} onChange={(event) => setSeatClass(event.target.value)}>
          <option value="">Any class</option>
          <option value="ac">AC</option>
          <option value="non_ac">Non-AC</option>
          <option value="sleeper">Sleeper</option>
        </Select>
      </Field>
    </>
  )

  if (variant === "compact") {
    return (
      <form onSubmit={submit} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-card">
        <div className="grid gap-3 md:grid-cols-[1.15fr_auto_1.15fr_0.9fr_0.9fr_auto] md:items-end">
          <Field label="From" htmlFor="compact-from">
            <Select id="compact-from" value={from} onChange={(event) => setFrom(event.target.value)}>
              {stationOptions.length === 0 ? <option value={from}>{from}</option> : null}
              {stationOptions.map((station) => (
                <option key={station._id} value={station.code}>
                  {station.name} ({station.code})
                </option>
              ))}
            </Select>
          </Field>
          <button
            type="button"
            onClick={swap}
            className="mb-1 hidden size-9 place-items-center rounded-full border border-slate-200 text-slate-500 transition hover:border-brand-400 hover:text-brand-700 md:grid"
            aria-label="Swap stations"
            title="Swap stations"
          >
            <ArrowRightLeft className="size-4" />
          </button>
          <Field label="To" htmlFor="compact-to">
            <Select id="compact-to" value={to} onChange={(event) => setTo(event.target.value)}>
              {stationOptions.length === 0 ? <option value={to}>{to}</option> : null}
              {stationOptions.map((station) => (
                <option key={station._id} value={station.code}>
                  {station.name} ({station.code})
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Date" htmlFor="compact-date">
            <input
              id="compact-date"
              type="date"
              value={date}
              min={todayDhaka()}
              onChange={(event) => setDate(event.target.value)}
              className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 shadow-sm outline-none transition focus:border-brand-500 focus:ring-4 focus:ring-brand-500/10"
              required
            />
          </Field>
          <Field label="Class" htmlFor="compact-class">
            <Select id="compact-class" value={seatClass} onChange={(event) => setSeatClass(event.target.value)}>
              <option value="">Any</option>
              <option value="ac">AC</option>
              <option value="non_ac">Non-AC</option>
              <option value="sleeper">Sleeper</option>
            </Select>
          </Field>
          <Button type="submit" className="md:mb-0">
            <Search className="size-4" /> Search
          </Button>
        </div>
        {error ? (
          <p className="mt-2 text-sm font-medium text-rose-600">{error}</p>
        ) : null}
        {loadError ? (
          <div className="mt-3">
            <Alert tone="warning" title="Could not load the station list">
              {loadError}{" "}
              <button type="button" onClick={() => setAttempt((value) => value + 1)} className="font-semibold underline">
                Retry
              </button>
            </Alert>
          </div>
        ) : null}
      </form>
    )
  }

  return (
    <form onSubmit={submit} className="rounded-3xl bg-white p-5 shadow-2xl shadow-black/25 sm:p-6">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-brand-700">Book a journey</p>
          <h2 className="mt-0.5 text-xl font-extrabold tracking-tight text-slate-900">Find your train</h2>
        </div>
        <button
          type="button"
          onClick={swap}
          className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 transition hover:border-brand-400 hover:text-brand-700"
        >
          <ArrowRightLeft className="size-3.5" /> Swap
        </button>
      </div>

      <div className="mt-5 grid gap-4 sm:grid-cols-2">{fields}</div>

      {error ? <p className="mt-3 text-sm font-medium text-rose-600">{error}</p> : null}
      {loadError ? (
        <div className="mt-3">
          <Alert tone="warning" title="Could not load the station list">
            {loadError}{" "}
            <button type="button" onClick={() => setAttempt((value) => value + 1)} className="font-semibold underline">
              Retry
            </button>
          </Alert>
        </div>
      ) : null}

      <Button type="submit" size="lg" className="mt-5 w-full">
        <Search className="size-4" /> Search trains
      </Button>

      <div className="mt-4 flex flex-wrap gap-2">
        {quickRoutes.map((route) => (
          <button
            key={route.to}
            type="button"
            onClick={() => goRoute(route)}
            className="rounded-full bg-slate-100 px-3 py-1.5 text-xs font-medium text-slate-600 transition hover:bg-brand-50 hover:text-brand-800"
          >
            {route.label}
          </button>
        ))}
      </div>
    </form>
  )
}
