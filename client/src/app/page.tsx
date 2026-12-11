import Link from "next/link"
import {
  ArrowRight,
  BadgeCheck,
  Clock,
  MapPin,
  ShieldCheck,
  Sparkles,
  Ticket,
  TrainFront,
  Wallet,
} from "lucide-react"

import { SearchForm } from "@/components/SearchForm"
import { formatMoney, todayIst } from "@/lib/format"

export const dynamic = "force-dynamic"

const popularRoutes = [
  {
    from: "NDLS",
    to: "MMCT",
    fromCity: "New Delhi",
    toCity: "Mumbai",
    trains: "4 trains daily",
    fare: 750,
  },
  {
    from: "NDLS",
    to: "HWH",
    fromCity: "New Delhi",
    toCity: "Kolkata",
    trains: "2 trains daily",
    fare: 650,
  },
  {
    from: "MAS",
    to: "SBC",
    fromCity: "Chennai",
    toCity: "Bengaluru",
    trains: "Nightly",
    fare: 950,
  },
  {
    from: "NDLS",
    to: "JP",
    fromCity: "New Delhi",
    toCity: "Jaipur",
    trains: "2 trains daily",
    fare: 680,
  },
]

const features = [
  {
    icon: ShieldCheck,
    title: "Atomic seat locking",
    text: "Your seats are held for 10 minutes while payment is pending. Two passengers can never grab the same seat.",
  },
  {
    icon: Ticket,
    title: "Instant e-ticket",
    text: "A PNR is issued the moment you book. Complete the demo payment and your ticket is confirmed immediately.",
  },
  {
    icon: Wallet,
    title: "Pay your way",
    text: "UPI, cards, net banking, wallets or pay at the station — the demo gateway supports every option without real charges.",
  },
]

const steps = [
  {
    title: "Search your route",
    text: "Pick an origin, destination and travel date. Compare departure times and fares across intercity trains.",
  },
  {
    title: "Choose seats",
    text: "Open the live seat map, select up to six seats and add a passenger for each one.",
  },
  {
    title: "Pay & travel",
    text: "Complete a demo payment to confirm the booking. Your seats turn from held to booked instantly.",
  },
]

export default function HomePage() {
  const date = todayIst()

  return (
    <>
      <section className="relative overflow-hidden bg-gradient-to-br from-brand-950 via-brand-900 to-brand-800">
        <div className="hero-grid absolute inset-0" aria-hidden="true" />
        <div className="absolute -right-24 -top-24 size-96 rounded-full bg-sun-400/15 blur-3xl" aria-hidden="true" />
        <div className="absolute -bottom-32 left-1/4 size-96 rounded-full bg-brand-400/10 blur-3xl" aria-hidden="true" />

        <div className="container-page relative grid gap-10 py-14 lg:grid-cols-[1.05fr_0.95fr] lg:items-center lg:py-20">
          <div className="text-white">
            <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3.5 py-1.5 text-xs font-semibold tracking-wide text-brand-100 backdrop-blur">
              <Sparkles className="size-3.5 text-sun-400" />
              Indian Railways · e-ticketing
            </span>

            <h1 className="mt-6 max-w-xl text-4xl font-extrabold leading-[1.08] tracking-tight sm:text-5xl lg:text-[3.4rem]">
              Your journey starts with the <span className="text-sun-400">right seat.</span>
            </h1>

            <p className="mt-5 max-w-lg text-base leading-relaxed text-brand-100/90">
              Search intercity trains across India, pick your exact seat on a live coach map, and lock it in
              seconds. Simple fares, instant PNR, no queues.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-x-8 gap-y-4">
              <Link
                href="/search"
                className="group rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-left transition hover:bg-white/10"
                aria-label="Open detailed search"
              >
                <p className="text-2xl font-extrabold text-white transition group-hover:text-sun-400">7</p>
                <p className="text-xs font-medium uppercase tracking-wider text-brand-300">Stations</p>
              </Link>
              <div className="h-8 w-px bg-white/15" />
              <div>
                <p className="text-2xl font-extrabold text-white">7</p>
                <p className="text-xs font-medium uppercase tracking-wider text-brand-300">Intercity trains</p>
              </div>
              <div className="h-8 w-px bg-white/15" />
              <div>
                <p className="text-2xl font-extrabold text-white">7 days</p>
                <p className="text-xs font-medium uppercase tracking-wider text-brand-300">Trips scheduled</p>
              </div>
            </div>

            <div className="mt-8 flex items-center gap-3 rounded-2xl border border-white/10 bg-white/5 p-3 backdrop-blur">
              <span className="grid size-9 place-items-center rounded-full bg-sun-400/20 text-sun-400">
                <BadgeCheck className="size-5" />
              </span>
              <p className="text-sm text-brand-100">
                <span className="font-semibold text-white">Demo accounts ready:</span> passenger@railway.test ·{" "}
                Passenger@123
              </p>
            </div>
          </div>

          <div className="lg:pl-4">
            <SearchForm actionPath="/search" />
          </div>
        </div>
      </section>

      <section className="container-page -mt-6 relative z-10">
        <div className="grid gap-4 sm:grid-cols-3">
          {features.map((feature) => {
            const Icon = feature.icon
            return (
              <div key={feature.title} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card">
                <span className="grid size-10 place-items-center rounded-xl bg-brand-50 text-brand-700">
                  <Icon className="size-5" />
                </span>
                <h2 className="mt-4 text-sm font-bold text-slate-900">{feature.title}</h2>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-500">{feature.text}</p>
              </div>
            )
          })}
        </div>
      </section>

      <section className="container-page mt-16">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-brand-700">Popular routes</p>
            <h2 className="mt-1 text-2xl font-extrabold tracking-tight text-slate-900">Where are you heading?</h2>
          </div>
          <Link
            href={`/trips?from=NDLS&to=MMCT&date=${date}`}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-800 hover:text-brand-900"
          >
            Browse all trips <ArrowRight className="size-4" />
          </Link>
        </div>

        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {popularRoutes.map((route) => (
            <Link
              key={route.to}
              href={`/trips?from=${route.from}&to=${route.to}&date=${date}`}
              className="group rounded-2xl border border-slate-200 bg-white p-5 shadow-card transition hover:-translate-y-0.5 hover:border-brand-300 hover:shadow-soft"
            >
              <div className="flex items-center justify-between">
                <span className="grid size-9 place-items-center rounded-xl bg-brand-50 text-brand-700">
                  <MapPin className="size-4" />
                </span>
                <ArrowRight className="size-4 text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-brand-600" />
              </div>
              <p className="mt-4 text-base font-bold text-slate-900">
                {route.fromCity} <span className="text-slate-300">→</span> {route.toCity}
              </p>
              <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-500">
                <Clock className="size-3.5" /> {route.trains}
              </p>
              <p className="mt-4 text-sm text-slate-500">
                From <span className="text-base font-extrabold text-brand-800">{formatMoney(route.fare)}</span>
              </p>
            </Link>
          ))}
        </div>
      </section>

      <section className="container-page mt-20">
        <div className="grid gap-10 rounded-3xl border border-slate-200 bg-white p-6 shadow-card sm:p-10 lg:grid-cols-[0.9fr_1.1fr]">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-brand-700">How it works</p>
            <h2 className="mt-1 text-2xl font-extrabold tracking-tight text-slate-900">
              Three steps from search to seat
            </h2>
            <p className="mt-3 max-w-md text-sm leading-relaxed text-slate-500">
              The booking flow is built around atomic seat locks, so the seat you see is the seat you get — even when
              hundreds of passengers are booking at once.
            </p>
            <div className="mt-6 flex items-center gap-3 rounded-2xl bg-brand-50 p-4 text-sm text-brand-900">
              <TrainFront className="size-5 shrink-0" />
              <p>
                Seats stay locked for <span className="font-bold">10 minutes</span>. Unpaid bookings are released
                automatically by a background sweeper.
              </p>
            </div>
          </div>

          <ol className="space-y-4">
            {steps.map((step, index) => (
              <li key={step.title} className="flex gap-4 rounded-2xl border border-slate-200 bg-stone-50/60 p-4">
                <span className="grid size-9 shrink-0 place-items-center rounded-full bg-brand-700 text-sm font-bold text-white">
                  {index + 1}
                </span>
                <div>
                  <h3 className="text-sm font-bold text-slate-900">{step.title}</h3>
                  <p className="mt-1 text-sm leading-relaxed text-slate-500">{step.text}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="container-page mt-16">
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-brand-800 to-brand-950 px-6 py-10 text-white sm:px-10">
          <div className="hero-grid absolute inset-0" aria-hidden="true" />
          <div className="relative flex flex-col items-start justify-between gap-6 sm:flex-row sm:items-center">
            <div>
              <h2 className="text-2xl font-extrabold tracking-tight">Ready to ride?</h2>
              <p className="mt-1.5 max-w-lg text-sm text-brand-200">
                Create a free account, book a seat and your PNR is issued instantly. No real payment is taken.
              </p>
            </div>
            <Link
              href="/register"
              className="inline-flex h-11 shrink-0 items-center gap-2 rounded-xl bg-sun-400 px-6 text-sm font-bold text-brand-950 transition hover:bg-sun-500"
            >
              <Ticket className="size-4" /> Create free account
            </Link>
          </div>
        </div>
      </section>
    </>
  )
}
