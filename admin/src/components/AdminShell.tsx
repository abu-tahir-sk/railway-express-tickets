"use client"

import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { useEffect, useState, type ReactNode } from "react"
import {
  CalendarDays,
  CreditCard,
  ExternalLink,
  LayoutDashboard,
  LogOut,
  MapPin,
  Menu,
  ShieldCheck,
  Ticket,
  TrainFront,
  Users,
  X,
} from "lucide-react"

import { cn } from "@/lib/cn"
import { useAuth } from "@/lib/auth-context"
import { isStaffRole, type Role } from "@/lib/types"
import { Spinner } from "@/components/ui"

type NavItem = {
  href: string
  label: string
  icon: typeof LayoutDashboard
  exact?: boolean
  roles: Role[]
}

// PERM-006 / PERM-007 / PERM-009: staff pages are limited to the roles that
// the requirements matrix allows.
const navSections: { label: string; items: NavItem[] }[] = [
  {
    label: "Overview",
    items: [{ href: "/", label: "Dashboard", icon: LayoutDashboard, exact: true, roles: ["admin", "operator"] }],
  },
  {
    label: "Catalog",
    items: [
      { href: "/stations", label: "Stations", icon: MapPin, roles: ["admin"] },
      { href: "/trains", label: "Trains", icon: TrainFront, roles: ["admin", "operator"] },
      { href: "/trips", label: "Trips", icon: CalendarDays, roles: ["admin", "operator"] },
    ],
  },
  {
    label: "Operations",
    items: [
      { href: "/bookings", label: "Bookings", icon: Ticket, roles: ["admin", "operator"] },
      { href: "/payments", label: "Payments", icon: CreditCard, roles: ["admin", "operator"] },
    ],
  },
  {
    label: "Administration",
    items: [{ href: "/users", label: "Users & roles", icon: Users, roles: ["admin"] }],
  },
]

const allNavItems = navSections.flatMap((section) => section.items)

const CLIENT_URL = process.env.NEXT_PUBLIC_CLIENT_URL ?? "http://localhost:3000"

const BASE_PATH = "/admin"

/** `usePathname()` may or may not include the admin basePath; align it with nav hrefs. */
function normalizePathname(pathname: string) {
  if (pathname === BASE_PATH) return "/"
  if (pathname.startsWith(`${BASE_PATH}/`)) return pathname.slice(BASE_PATH.length)
  return pathname
}

function isActive(pathname: string, href: string, exact?: boolean) {
  if (exact) return pathname === href
  return pathname === href || pathname.startsWith(`${href}/`)
}

function SidebarContent({ pathname, onNavigate }: { pathname: string; onNavigate?: () => void }) {
  const { user, logout } = useAuth()
  const router = useRouter()

  // Only links the signed-in role is allowed to open are rendered.
  const visibleSections = navSections
    .map((section) => ({
      ...section,
      items: section.items.filter((item) => user && item.roles.includes(user.role)),
    }))
    .filter((section) => section.items.length > 0)

  return (
    <div className="flex h-full flex-col bg-brand-950 text-brand-100">
      <div className="sidebar-grid flex h-16 items-center gap-2.5 border-b border-white/10 px-4">
        <span className="grid size-9 place-items-center rounded-xl bg-white/10 text-sun-400">
          <TrainFront className="size-5" />
        </span>
        <div className="leading-tight">
          <p className="text-sm font-extrabold text-white">Railway Express</p>
          <p className="text-[10px] uppercase tracking-[0.2em] text-brand-300">Staff console</p>
        </div>
      </div>

      <nav className="flex-1 space-y-4 overflow-y-auto p-3">
        {visibleSections.map((section) => (
          <div key={section.label} className="space-y-1">
            <p className="px-3 pb-1 pt-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-brand-400">
              {section.label}
            </p>
            {section.items.map((item) => {
              const Icon = item.icon
              const active = isActive(pathname, item.href, item.exact)
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={onNavigate}
                  className={cn(
                    "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition",
                    active
                      ? "bg-white/10 text-white shadow-sm ring-1 ring-white/10"
                      : "text-brand-200 hover:bg-white/5 hover:text-white",
                  )}
                >
                  <Icon className={cn("size-4.5", active ? "text-sun-400" : "text-brand-300")} />
                  {item.label}
                </Link>
              )
            })}
          </div>
        ))}

        <div className="border-t border-white/10 pt-3">
          <a
            href={CLIENT_URL}
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-brand-200 transition hover:bg-white/5 hover:text-white"
          >
            <ExternalLink className="size-4.5 text-brand-300" /> Passenger site
          </a>
        </div>
      </nav>

      <div className="border-t border-white/10 p-3">
        <div className="rounded-xl bg-white/5 p-3">
          <div className="flex items-center gap-2.5">
            <span className="grid size-8 place-items-center rounded-full bg-sun-400/15 text-xs font-bold text-sun-300">
              {user?.name.slice(0, 1).toUpperCase()}
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-white">{user?.name}</p>
              <p className="truncate text-[11px] text-brand-300">{user?.email}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={async () => {
              await logout()
              router.replace("/login")
            }}
            className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-lg border border-white/10 py-1.5 text-xs font-semibold text-brand-200 transition hover:bg-white/10 hover:text-white"
          >
            <LogOut className="size-3.5" /> Sign out
          </button>
        </div>
        <p className="mt-2 flex items-center justify-center gap-1.5 text-[10px] text-brand-400">
          <ShieldCheck className="size-3" /> {user?.role === "admin" ? "Admin" : "Operator"} access · Session secured
        </p>
      </div>
    </div>
  )
}

export function AdminShell({ children }: { children: ReactNode }) {
  const rawPathname = usePathname()
  const pathname = normalizePathname(rawPathname)
  const router = useRouter()
  const { user, ready } = useAuth()
  const [mobileOpen, setMobileOpen] = useState(false)

  const allowed = isStaffRole(user?.role)
  const currentItem = allNavItems.find((item) => isActive(pathname, item.href, item.exact))
  const canViewRoute = !currentItem || (user ? currentItem.roles.includes(user.role) : false)

  useEffect(() => {
    if (!ready) return
    if (!allowed) {
      router.replace("/login")
      return
    }
    if (!canViewRoute) router.replace("/")
  }, [ready, allowed, canViewRoute, router])

  useEffect(() => {
    setMobileOpen(false)
  }, [pathname])

  if (!ready || !user || !allowed || !canViewRoute) {
    return (
      <div className="grid min-h-dvh place-items-center bg-slate-100">
        <div className="flex flex-col items-center gap-3 text-slate-500">
          <Spinner />
          <p className="text-sm">{allowed ? "Checking page access…" : "Checking staff session…"}</p>
        </div>
      </div>
    )
  }

  const title = currentItem?.label ?? "Console"

  return (
    <div className="min-h-dvh bg-slate-100">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 lg:block">
        <SidebarContent pathname={pathname} />
      </aside>

      {mobileOpen ? (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-slate-950/50 backdrop-blur-sm" onClick={() => setMobileOpen(false)} />
          <div className="absolute inset-y-0 left-0 w-64 shadow-2xl">
            <SidebarContent pathname={pathname} onNavigate={() => setMobileOpen(false)} />
          </div>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="absolute right-4 top-4 grid size-9 place-items-center rounded-lg bg-white text-slate-700 shadow"
            aria-label="Close menu"
          >
            <X className="size-4" />
          </button>
        </div>
      ) : null}

      <div className="lg:pl-64">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-slate-200 bg-white/85 px-4 backdrop-blur-lg sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="grid size-9 place-items-center rounded-lg text-slate-600 transition hover:bg-slate-100 lg:hidden"
              aria-label="Open menu"
            >
              <Menu className="size-5" />
            </button>
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-400">Railway Express</p>
              <p className="text-sm font-bold text-slate-900">{title}</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <a
              href={CLIENT_URL}
              target="_blank"
              rel="noreferrer"
              className="hidden items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 transition hover:border-brand-300 hover:text-brand-800 sm:inline-flex"
            >
              <ExternalLink className="size-3.5" /> View site
            </a>
            <div className="flex items-center gap-2 rounded-full border border-slate-200 bg-white py-1 pl-1 pr-3">
              <span className="grid size-7 place-items-center rounded-full bg-brand-100 text-xs font-bold text-brand-800">
                {user.name.slice(0, 1).toUpperCase()}
              </span>
              <span className="hidden max-w-[8rem] truncate text-xs font-semibold text-slate-700 sm:block">
                {user.name}
              </span>
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-8">{children}</main>
      </div>
    </div>
  )
}
