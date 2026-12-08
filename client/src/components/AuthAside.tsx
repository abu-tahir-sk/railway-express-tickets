import Link from "next/link"
import { ArrowRight, ShieldCheck, Ticket, TrainFront } from "lucide-react"

export function AuthAside() {
  return (
    <div className="relative hidden overflow-hidden bg-gradient-to-br from-brand-900 via-brand-950 to-brand-900 p-10 text-white lg:flex lg:flex-col lg:justify-between">
      <div className="hero-grid absolute inset-0" aria-hidden="true" />
      <div className="absolute -right-20 top-10 size-72 rounded-full bg-sun-400/10 blur-3xl" aria-hidden="true" />

      <div className="relative">
        <Link href="/" className="flex items-center gap-2.5">
          <span className="grid size-10 place-items-center rounded-2xl bg-white/10 text-sun-400">
            <TrainFront className="size-5" />
          </span>
          <div>
            <p className="text-base font-extrabold">Railway Express</p>
            <p className="text-[11px] uppercase tracking-[0.2em] text-brand-300">Bangladesh Rail</p>
          </div>
        </Link>

        <h2 className="mt-12 max-w-sm text-3xl font-extrabold leading-tight tracking-tight">
          One account. Every journey across Bangladesh.
        </h2>
        <p className="mt-4 max-w-sm text-sm leading-relaxed text-brand-200">
          Keep your bookings, passengers and e-tickets in one place. Seats are locked the moment you book so nothing
          slips away while you pay.
        </p>

        <ul className="mt-8 space-y-4 text-sm text-brand-100">
          <li className="flex items-start gap-3">
            <span className="grid size-8 shrink-0 place-items-center rounded-xl bg-white/10 text-sun-400">
              <Ticket className="size-4" />
            </span>
            <div>
              <p className="font-semibold text-white">Instant PNR</p>
              <p className="text-xs text-brand-300">A ticket reference is issued as soon as you book.</p>
            </div>
          </li>
          <li className="flex items-start gap-3">
            <span className="grid size-8 shrink-0 place-items-center rounded-xl bg-white/10 text-sun-400">
              <ShieldCheck className="size-4" />
            </span>
            <div>
              <p className="font-semibold text-white">Fair seat locks</p>
              <p className="text-xs text-brand-300">Atomic locks mean no double-booking, ever.</p>
            </div>
          </li>
        </ul>
      </div>

      <div className="relative rounded-2xl border border-white/10 bg-white/5 p-4 backdrop-blur">
        <p className="text-xs font-semibold uppercase tracking-wider text-brand-300">Demo passenger</p>
        <p className="mt-1.5 text-sm text-white">
          passenger@railway.test <span className="text-brand-300">/</span> Passenger@123
        </p>
        <Link
          href="/trips"
          className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-sun-300 hover:text-sun-400"
        >
          Browse trains without an account <ArrowRight className="size-3.5" />
        </Link>
      </div>
    </div>
  )
}
