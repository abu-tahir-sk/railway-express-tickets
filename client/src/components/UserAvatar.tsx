"use client"

import { useState } from "react"

import { cn } from "@/lib/cn"
import type { User } from "@/lib/types"

/**
 * Shows the signed-in user's profile picture when Better Auth has one,
 * and falls back to an initials avatar otherwise.
 */
export function UserAvatar({
  user,
  className,
}: {
  user: Pick<User, "name" | "image">
  className?: string
}) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null)
  const src = user.image?.trim()
  const initial = user.name.trim().charAt(0).toUpperCase() || "?"

  if (src && src !== failedSrc) {
    return (
      <img
        src={src}
        alt={`${user.name}'s profile picture`}
        referrerPolicy="no-referrer"
        onError={() => setFailedSrc(src)}
        className={cn("shrink-0 rounded-full object-cover ring-1 ring-slate-900/10", className)}
      />
    )
  }

  return (
    <span
      role="img"
      aria-label={`${user.name}'s profile picture placeholder`}
      className={cn(
        "grid shrink-0 select-none place-items-center rounded-full bg-brand-100 font-bold uppercase text-brand-800 ring-1 ring-brand-200/70",
        className,
      )}
    >
      {initial}
    </span>
  )
}
