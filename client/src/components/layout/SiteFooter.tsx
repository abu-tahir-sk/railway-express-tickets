import Link from "next/link"
import { Mail, MapPin, Phone, Train } from "lucide-react"

export function SiteFooter() {
  return (
    <footer className="no-print mt-16 bg-brand-950 text-brand-100">
      <div className="container-page grid gap-10 py-12 md:grid-cols-[1.4fr_1fr_1fr]">
        <div>
          <div className="flex items-center gap-2.5">
            <span className="grid size-10 place-items-center rounded-2xl bg-white/10 text-sun-400">
              <Train className="size-5" />
            </span>
            <div>
              <p className="text-base font-extrabold text-white">Railway Express</p>
              <p className="text-[11px] uppercase tracking-[0.2em] text-brand-300">Bangladesh Rail</p>
            </div>
          </div>
          <p className="mt-4 max-w-sm text-sm leading-relaxed text-brand-200">
            Search intercity trains, pick your seat on a live seat map and get an instant e-ticket. Built as a demo
            booking platform with a mocked payment gateway.
          </p>
        </div>

        <div>
          <p className="text-sm font-semibold text-white">Explore</p>
          <ul className="mt-4 space-y-2.5 text-sm text-brand-200">
            <li>
              <Link href="/trips" className="transition hover:text-white">
                Search trains
              </Link>
            </li>
            <li>
              <Link href="/bookings" className="transition hover:text-white">
                My bookings
              </Link>
            </li>
            <li>
              <Link href="/register" className="transition hover:text-white">
                Create an account
              </Link>
            </li>
          </ul>
        </div>

        <div>
          <p className="text-sm font-semibold text-white">Support</p>
          <ul className="mt-4 space-y-2.5 text-sm text-brand-200">
            <li className="flex items-center gap-2">
              <Phone className="size-4 text-brand-400" /> 16344 (Bangladesh Railway)
            </li>
            <li className="flex items-center gap-2">
              <Mail className="size-4 text-brand-400" /> support@railway.test
            </li>
            <li className="flex items-center gap-2">
              <MapPin className="size-4 text-brand-400" /> Kamalapur, Dhaka 1000
            </li>
          </ul>
        </div>
      </div>

      <div className="border-t border-white/10">
        <div className="container-page flex flex-col items-center justify-between gap-2 py-5 text-xs text-brand-300 sm:flex-row">
          <p>© {new Date().getFullYear()} Railway Express. Demo project — not affiliated with Bangladesh Railway.</p>
          <p>Seats are held for 10 minutes while payment is pending.</p>
        </div>
      </div>
    </footer>
  )
}
