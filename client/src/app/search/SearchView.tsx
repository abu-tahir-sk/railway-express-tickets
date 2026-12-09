"use client"

import Link from "next/link"
import { ArrowLeft, CalendarDays, MapPin, Route, Users } from "lucide-react"
import { useSearchParams } from "next/navigation"

import { SearchForm } from "@/components/SearchForm"
import { formatDate } from "@/lib/format"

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
  const params = useSearchParams()
  const from = (params.get("from") ?? "").toUpperCase()
  const to = (params.get("to") ?? "").toUpperCase()
  const date = params.get("date") ?? ""
  const passengers = params.get("passengers") ?? "1"
  const travelClass = params.get("class") ?? "any"

  const hasRoute = Boolean(from && to && date)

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

          <div className="mt-6 rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-5">
            <p className="text-sm font-medium text-slate-800">
              {hasRoute ? "Route ready for detailed search." : "Select a route to see the plan here."}
            </p>
            <p className="mt-1 text-sm leading-6 text-slate-500">
              Train results, fares, and seat availability will show in this area once this page is connected.
            </p>
          </div>
        </section>
      </div>
    </main>
  )
}

