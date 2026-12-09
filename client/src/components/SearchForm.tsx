"use client"

import { useMemo, useState, type ReactNode } from "react"
import { ArrowLeftRight, CalendarDays, MapPin, Search } from "lucide-react"
import { useRouter } from "next/navigation"

import { cn } from "@/lib/cn"
import { todayIst } from "@/lib/format"
import type { Station } from "@/lib/types"

const POPULAR = [
  { from: "NDLS", to: "MMCT", label: "New Delhi → Mumbai" },
  { from: "NDLS", to: "HWH", label: "New Delhi → Kolkata" },
  { from: "MAS", to: "SBC", label: "Chennai → Bengaluru" },
  { from: "NDLS", to: "JP", label: "New Delhi → Jaipur" },
]

interface SearchFormProps {
  stations?: Station[]
  initial?: { from?: string; to?: string; date?: string }
  compact?: boolean
  /** Where to send the search. Defaults to /trips (live results). */
  actionPath?: string
}

export function SearchForm({ stations = [], initial, compact = false, actionPath = "/trips" }: SearchFormProps) {
  const router = useRouter()
  const [from, setFrom] = useState(initial?.from ?? "NDLS")
  const [to, setTo] = useState(initial?.to ?? "MMCT")
  const [date, setDate] = useState(initial?.date ?? todayIst())
  const [error, setError] = useState("")

  const stationOptions = useMemo(() => {
    if (stations.length > 0) {
      return stations.map((station) => ({
        value: station.code,
        label: `${station.city} (${station.code})`,
        name: station.name,
      }))
    }
    return POPULAR.flatMap((route) => [
      { value: route.from, label: route.from, name: route.from },
      { value: route.to, label: route.to, name: route.to },
    ]).filter((option, index, list) => list.findIndex((item) => item.value === option.value) === index)
  }, [stations])

  function swap() {
    setFrom(to)
    setTo(from)
  }

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (!from.trim() || !to.trim()) {
      setError("Select both a departure and destination station.")
      return
    }
    if (from.trim().toUpperCase() === to.trim().toUpperCase()) {
      setError("Departure and destination stations must be different.")
      return
    }
    if (!date) {
      setError("Choose a travel date.")
      return
    }

    setError("")
    const params = new URLSearchParams({ from: from.trim().toUpperCase(), to: to.trim().toUpperCase(), date })
    router.push(`${actionPath}?${params.toString()}`)
  }

  function applyPopular(route: (typeof POPULAR)[number]) {
    setFrom(route.from)
    setTo(route.to)
    setDate(todayIst())
    setError("")
    const params = new URLSearchParams({ from: route.from, to: route.to, date: todayIst() })
    router.push(`${actionPath}?${params.toString()}`)
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      {!compact ? (
        <div className="flex flex-wrap gap-2">
          <span className="mr-1 self-center text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-400">
            Popular
          </span>
          {POPULAR.map((route) => (
            <button
              key={route.label}
              type="button"
              onClick={() => applyPopular(route)}
              className="rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-semibold text-slate-600 transition hover:border-brand-300 hover:bg-brand-50 hover:text-brand-800"
            >
              {route.label}
            </button>
          ))}
        </div>
      ) : null}

      <div className={cn("grid gap-3", compact ? "lg:grid-cols-[1fr_40px_1fr_180px_auto] lg:items-end" : "md:grid-cols-2 xl:grid-cols-[1fr_48px_1fr_190px_auto] xl:items-end")}>
        <StationField label="From" value={from} onChange={setFrom} options={stationOptions} icon={<MapPin className="size-4" />} />

        <div className={cn("flex justify-center", compact ? "lg:pb-1" : "xl:pb-1")}>
          <button
            type="button"
            onClick={swap}
            className="grid size-10 place-items-center rounded-xl border border-slate-200 bg-white text-slate-500 transition hover:border-brand-300 hover:bg-brand-50 hover:text-brand-800"
            aria-label="Swap stations"
            title="Swap stations"
          >
            <ArrowLeftRight className="size-4" />
          </button>
        </div>

        <StationField label="To" value={to} onChange={setTo} options={stationOptions} icon={<MapPin className="size-4" />} />

        <label className="block">
          <span className="label">Date of journey</span>
          <div className="relative">
            <CalendarDays className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
            <input type="date" value={date} min={todayIst()} onChange={(event) => setDate(event.target.value)} className="input pl-9" />
          </div>
        </label>

        <button type="submit" className={cn("btn-primary h-10", compact ? "w-full lg:w-auto" : "w-full xl:w-auto")}>
          <Search className="size-4" />
          Search trains
        </button>
      </div>

      {error ? <p className="text-sm font-medium text-rose-600">{error}</p> : null}
    </form>
  )
}

function StationField({
  label,
  value,
  onChange,
  options,
  icon,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  options: { value: string; label: string; name: string }[]
  icon: ReactNode
}) {
  const listId = `stations-${label.toLowerCase()}`
  return (
    <label className="block">
      <span className="label">{label}</span>
      <div className="relative">
        <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">{icon}</span>
        <input
          list={listId}
          value={value}
          onChange={(event) => onChange(event.target.value.toUpperCase())}
          placeholder="Station code or city"
          className="input pl-9 uppercase placeholder:normal-case"
          autoComplete="off"
        />
      </div>
      <datalist id={listId}>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label} — {option.name}
          </option>
        ))}
      </datalist>
    </label>
  )
}
