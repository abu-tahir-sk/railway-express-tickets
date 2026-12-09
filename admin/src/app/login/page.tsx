"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { useEffect, useState } from "react"
import { Eye, EyeOff, ShieldCheck, Sparkles, TrainFront } from "lucide-react"

import { ApiError } from "@/lib/api"
import { useAuth } from "@/lib/auth-context"
import { isStaffRole } from "@/lib/types"
import { Alert, Button, Field, Input, Spinner } from "@/components/ui"

export default function AdminLoginPage() {
  const router = useRouter()
  const { user, ready, login, logout } = useAuth()

  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState("")
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (ready && isStaffRole(user?.role)) router.replace("/")
  }, [ready, user, router])

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError("")
    setLoading(true)

    try {
      const signedIn = await login(email.trim(), password)

      if (!isStaffRole(signedIn.role)) {
        await logout()
        setError("This account does not have staff access.")
        setLoading(false)
        return
      }

      router.replace("/")
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not sign in. Please try again.")
      setLoading(false)
    }
  }

  function fillDemo() {
    setEmail("admin@railway.test")
    setPassword("Admin@12345")
    setError("")
  }

  if (!ready) {
    return (
      <div className="grid min-h-dvh place-items-center bg-brand-950">
        <Spinner className="text-sun-400" />
      </div>
    )
  }

  if (user && isStaffRole(user.role)) {
    return (
      <div className="grid min-h-dvh place-items-center bg-brand-950 p-4">
        <div className="w-full max-w-md rounded-2xl bg-white p-8 text-center shadow-2xl">
          <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-brand-50 text-brand-700">
            <ShieldCheck className="size-6" />
          </span>
          <h1 className="mt-4 text-xl font-extrabold text-slate-900">Staff session active</h1>
          <p className="mt-1.5 text-sm text-slate-500">
            Signed in as {user.name} ({user.email})
          </p>
          <div className="mt-6 flex flex-col gap-2">
            <Button onClick={() => router.push("/")}>Open dashboard</Button>
            <Button
              variant="outline"
              onClick={async () => {
                await logout()
                router.refresh()
              }}
            >
              Sign out
            </Button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="relative grid min-h-dvh place-items-center overflow-hidden bg-gradient-to-br from-brand-950 via-brand-900 to-brand-950 p-4">
      <div className="sidebar-grid absolute inset-0" aria-hidden="true" />
      <div className="absolute -left-24 top-10 size-80 rounded-full bg-sun-400/10 blur-3xl" aria-hidden="true" />
      <div className="absolute -right-24 bottom-10 size-80 rounded-full bg-brand-400/10 blur-3xl" aria-hidden="true" />

      <div className="relative w-full max-w-4xl overflow-hidden rounded-3xl border border-white/10 bg-white shadow-2xl lg:grid lg:grid-cols-[1.05fr_0.95fr]">
        <div className="relative hidden bg-gradient-to-br from-brand-900 to-brand-950 p-10 text-white lg:flex lg:flex-col lg:justify-between">
          <div className="sidebar-grid absolute inset-0" aria-hidden="true" />
          <div className="relative">
            <div className="flex items-center gap-2.5">
              <span className="grid size-10 place-items-center rounded-2xl bg-white/10 text-sun-400">
                <TrainFront className="size-5" />
              </span>
              <div>
                <p className="text-base font-extrabold">Railway Express</p>
                <p className="text-[10px] uppercase tracking-[0.22em] text-brand-300">Staff console</p>
              </div>
            </div>

            <h1 className="mt-12 max-w-xs text-3xl font-extrabold leading-tight tracking-tight">
              Run the railway, seat by seat.
            </h1>
            <p className="mt-4 max-w-xs text-sm leading-relaxed text-brand-200">
              Manage stations, trains and schedules, watch bookings live and keep the seat inventory clean.
            </p>
          </div>

          <div className="relative mt-10 space-y-3 text-sm text-brand-100">
            <p className="flex items-center gap-2">
              <span className="size-1.5 rounded-full bg-sun-400" /> Live booking & revenue stats
            </p>
            <p className="flex items-center gap-2">
              <span className="size-1.5 rounded-full bg-sun-400" /> Atomic seat inventory
            </p>
            <p className="flex items-center gap-2">
              <span className="size-1.5 rounded-full bg-sun-400" /> Operator controls for every trip
            </p>
          </div>
        </div>

        <div className="p-6 sm:p-10">
          <div className="flex items-center gap-2.5 lg:hidden">
            <span className="grid size-9 place-items-center rounded-xl bg-brand-700 text-white">
              <TrainFront className="size-5" />
            </span>
            <p className="text-sm font-extrabold text-slate-900">Railway Express Admin</p>
          </div>

          <p className="mt-6 text-[11px] font-semibold uppercase tracking-[0.18em] text-brand-700 lg:mt-0">
            Restricted area
          </p>
          <h2 className="mt-1 text-2xl font-extrabold tracking-tight text-slate-900">Sign in to continue</h2>
          <p className="mt-1.5 text-sm text-slate-500">Only administrator and operator accounts can access this console.</p>

          <div className="mt-5 rounded-xl border border-brand-200 bg-brand-50 p-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-brand-800">Demo admin</p>
                <p className="mt-0.5 text-sm text-brand-900">admin@railway.test</p>
                <p className="text-sm text-brand-900">Admin@12345</p>
              </div>
              <button
                type="button"
                onClick={fillDemo}
                className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-white px-2.5 py-1.5 text-xs font-semibold text-brand-800 shadow-sm ring-1 ring-brand-200 transition hover:bg-brand-100"
              >
                <Sparkles className="size-3.5" /> Use
              </button>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <Field label="Email address" htmlFor="admin-email">
              <Input
                id="admin-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                placeholder="admin@railway.test"
                onChange={(event) => setEmail(event.target.value)}
              />
            </Field>

            <Field label="Password" htmlFor="admin-password">
              <div className="relative">
                <Input
                  id="admin-password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  required
                  value={password}
                  placeholder="••••••••"
                  onChange={(event) => setPassword(event.target.value)}
                  className="pr-11"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((value) => !value)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 transition hover:text-slate-700"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </button>
              </div>
            </Field>

            {error ? <Alert tone="error">{error}</Alert> : null}

            <Button type="submit" size="lg" className="w-full" loading={loading}>
              <ShieldCheck className="size-4" /> Sign in to admin
            </Button>
          </form>

          <p className="mt-6 text-center text-xs text-slate-400">
            Passenger app?{" "}
            <Link
              href={process.env.NEXT_PUBLIC_CLIENT_URL ?? "http://localhost:3000"}
              className="font-semibold text-brand-700 hover:underline"
            >
              Go to Railway Express
            </Link>
          </p>
        </div>
      </div>
    </div>
  )
}
