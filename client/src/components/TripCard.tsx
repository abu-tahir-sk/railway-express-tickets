import Link from "next/link"
import { ArrowRight, Clock, Users } from "lucide-react"

import { classLabel, formatDuration, formatMoney, formatTime } from "@/lib/format"
import type { SeatClass, Trip } from "@/lib/types"
import { cn } from "@/lib/cn"
import { Badge } from "@/components/ui"

const seatClasses: SeatClass[] = ["ac", "non_ac", "sleeper"]

export function TripCard({ trip, highlightClass }: { trip: Trip; highlightClass?: SeatClass | "" }) {
  const train = trip.train
  const soldOut = trip.availableSeats <= 0

  return (
    <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card transition hover:border-brand-200 hover:shadow-soft">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="grid size-11 place-items-center rounded-xl bg-brand-50 text-sm font-extrabold text-brand-800">
            {train.number}
          </span>
          <div>
            <h3 className="text-base font-bold text-slate-900">{train.name}</h3>
            <p className="text-xs capitalize text-slate-500">
              {train.type} · {train.number}
            </p>
          </div>
        </div>
        <Badge tone={soldOut ? "red" : "green"}>
          <Users className="size-3.5" />
          {soldOut ? "Sold out" : `${trip.availableSeats} seats free`}
        </Badge>
      </div>

      <div className="mt-5 grid grid-cols-[1fr_auto_1fr] items-center gap-3">
        <div>
          <p className="text-xl font-extrabold tracking-tight text-slate-900">{formatTime(trip.departureAt)}</p>
          <p className="mt-0.5 text-sm font-bold text-brand-800">{trip.from.code}</p>
          <p className="truncate text-xs text-slate-500">{trip.from.name}</p>
        </div>

        <div className="flex flex-col items-center">
          <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-500">
            <Clock className="size-3" />
            {formatDuration(trip.departureAt, trip.arrivalAt)}
          </span>
          <div className="mt-2 flex w-full items-center gap-1 text-slate-300">
            <span className="size-1.5 rounded-full bg-current" />
            <span className="h-px flex-1 bg-current" />
            <ArrowRight className="size-3.5" />
          </div>
        </div>

        <div className="text-right">
          <p className="text-xl font-extrabold tracking-tight text-slate-900">{formatTime(trip.arrivalAt)}</p>
          <p className="mt-0.5 text-sm font-bold text-brand-800">{trip.to.code}</p>
          <p className="truncate text-xs text-slate-500">{trip.to.name}</p>
        </div>
      </div>

      <div className="mt-5 flex flex-wrap items-end justify-between gap-4 border-t border-dashed border-slate-200 pt-4">
        <div className="flex flex-wrap gap-2">
          {seatClasses.map((seatClass) => (
            <span
              key={seatClass}
              className={cn(
                "rounded-lg border px-2.5 py-1.5 text-xs",
                highlightClass === seatClass
                  ? "border-brand-300 bg-brand-50 text-brand-900"
                  : "border-slate-200 bg-slate-50 text-slate-600",
              )}
            >
              <span className="font-medium">{classLabel(seatClass)}</span>{" "}
              <span className="font-bold">{formatMoney(trip.fares[seatClass])}</span>
            </span>
          ))}
        </div>

        {soldOut ? (
          <span className="inline-flex h-10 items-center rounded-xl bg-slate-100 px-5 text-sm font-semibold text-slate-400">
            Sold out
          </span>
        ) : (
          <Link
            href={`/trips/${trip._id}`}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-brand-700 px-5 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-800"
          >
            View seats <ArrowRight className="size-4" />
          </Link>
        )}
      </div>
    </article>
  )
}
