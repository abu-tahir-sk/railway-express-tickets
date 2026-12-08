import Link from "next/link"
import { Compass } from "lucide-react"

export default function NotFound() {
  return (
    <div className="container-page py-20">
      <div className="mx-auto max-w-md text-center">
        <span className="mx-auto grid size-16 place-items-center rounded-3xl bg-brand-50 text-brand-700">
          <Compass className="size-8" />
        </span>
        <p className="mt-5 text-sm font-semibold uppercase tracking-[0.2em] text-brand-700">404</p>
        <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-slate-900">This route does not exist</h1>
        <p className="mt-2 text-sm text-slate-500">
          The page you are looking for may have moved, or the trip may have been cancelled.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <Link
            href="/"
            className="inline-flex h-10 items-center rounded-xl bg-brand-700 px-5 text-sm font-semibold text-white"
          >
            Back to home
          </Link>
          <Link
            href="/trips"
            className="inline-flex h-10 items-center rounded-xl border border-slate-300 bg-white px-5 text-sm font-semibold text-slate-700"
          >
            Search trains
          </Link>
        </div>
      </div>
    </div>
  )
}
