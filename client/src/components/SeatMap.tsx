"use client"

import { useMemo } from "react"

import { classLabel, formatMoney } from "@/lib/format"
import type { TripSeat } from "@/lib/types"
import { cn } from "@/lib/cn"

const legends = [
  { label: "Available", className: "border border-slate-300 bg-white" },
  { label: "Selected", className: "border border-brand-700 bg-brand-700" },
  { label: "Booked", className: "border border-slate-200 bg-slate-200" },
  { label: "On hold", className: "border border-amber-300 bg-amber-100" },
]

export function SeatMap({
  seats,
  selected,
  maxSelectable,
  onToggle,
}: {
  seats: TripSeat[]
  selected: string[]
  maxSelectable: number
  onToggle: (seat: TripSeat) => void
}) {
  const coaches = useMemo(() => {
    const map = new Map<string, TripSeat[]>()
    seats.forEach((seat) => {
      const list = map.get(seat.coach) ?? []
      list.push(seat)
      map.set(seat.coach, list)
    })
    return Array.from(map.entries()).sort(([a], [b]) => a.localeCompare(b))
  }, [seats])

  const selectedSet = useMemo(() => new Set(selected), [selected])

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 rounded-xl bg-white/70 px-4 py-3 text-xs text-slate-600">
        {legends.map((item) => (
          <span key={item.label} className="inline-flex items-center gap-2">
            <span className={cn("size-3.5 rounded", item.className)} /> {item.label}
          </span>
        ))}
      </div>

      {coaches.map(([code, list]) => {
        const available = list.filter((seat) => seat.status === "available").length
        const firstSeat = list[0]

        return (
          <div key={code} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-card sm:p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="grid size-9 place-items-center rounded-xl bg-brand-50 text-sm font-extrabold text-brand-800">
                  {code}
                </span>
                <div>
                  <p className="text-sm font-bold text-slate-900">Coach {code}</p>
                  <p className="text-xs text-slate-500">{classLabel(firstSeat.class)}</p>
                </div>
              </div>
              <div className="text-right text-xs text-slate-500">
                <p className="font-semibold text-slate-700">{formatMoney(firstSeat.fare)} / seat</p>
                <p>{available} available</p>
              </div>
            </div>

            <div className="grid grid-cols-6 gap-1.5 sm:grid-cols-10 sm:gap-2">
              {list.map((seat) => {
                const isSelected = selectedSet.has(seat.seatNumber)
                const isAvailable = seat.status === "available"
                const isLocked = seat.status === "locked"
                const disable = !isAvailable || (!isSelected && selected.length >= maxSelectable)
                const shortLabel = seat.seatNumber.split("-")[1] ?? seat.seatNumber

                return (
                  <button
                    key={seat.seatNumber}
                    type="button"
                    onClick={() => onToggle(seat)}
                    disabled={disable}
                    aria-pressed={isSelected}
                    title={`${seat.seatNumber} · ${classLabel(seat.class)} · ${formatMoney(seat.fare)}`}
                    className={cn(
                      "flex h-9 items-center justify-center rounded-lg border text-xs font-semibold transition sm:h-10",
                      isSelected && "border-brand-700 bg-brand-700 text-white shadow-sm",
                      !isSelected && isAvailable && "border-slate-300 bg-white text-slate-700 hover:border-brand-500 hover:bg-brand-50 hover:text-brand-800",
                      isLocked && "cursor-not-allowed border-amber-300 bg-amber-100 text-amber-700",
                      seat.status === "booked" && "cursor-not-allowed border-slate-200 bg-slate-200 text-slate-400 line-through",
                      disable && !isSelected && isAvailable && "cursor-not-allowed opacity-60",
                    )}
                  >
                    {shortLabel}
                  </button>
                )
              })}
            </div>
          </div>
        )
      })}
    </div>
  )
}
