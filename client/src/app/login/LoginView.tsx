"use client"

import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { useState } from "react"
import { Eye, EyeOff, LogIn, Sparkles } from "lucide-react"

import { ApiError } from "@/lib/api"
import { useAuth } from "@/lib/auth-context"
import { Alert, Button, Field, Input } from "@/components/ui"
import { AuthAside } from "@/components/AuthAside"

function safeNext(value: string | null): string {
  return value && value.startsWith("/") && !value.startsWith("//") ? value : "/bookings"
}

export function LoginView() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const { login, user, ready } = useAuth()

  const next = safeNext(searchParams.get("next"))
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState("")
  const [loading, setLoading] = useState(false)

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError("")
    setLoading(true)

    try {
      await login(email.trim(), password)
      router.push(next)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not sign in. Please try again.")
      setLoading(false)
    }
  }

  function fillDemo() {
    setEmail("passenger@railway.test")
    setPassword("Passenger@123")
    setError("")
  }

  if (ready && user) {
    return (
      <div className="container-page py-16">
        <div className="mx-auto max-w-md rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-card">
          <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-brand-50 text-brand-700">
            <LogIn className="size-6" />
          </span>
          <h1 className="mt-4 text-xl font-extrabold text-slate-900">You are already signed in</h1>
          <p className="mt-1.5 text-sm text-slate-500">
            Signed in as <span className="font-semibold text-slate-700">{user.name}</span> ({user.email})
          </p>
          <div className="mt-6 flex flex-col gap-2">
            <Button onClick={() => router.push(next)}>Continue</Button>
            <Button variant="outline" onClick={() => router.push("/")}>
              Back to home
            </Button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="container-page py-10 lg:py-16">
      <div className="mx-auto grid max-w-5xl overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-soft lg:grid-cols-2">
        <AuthAside />

        <div className="p-6 sm:p-10">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-brand-700">Welcome back</p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-slate-900">Sign in to your account</h1>
          <p className="mt-1.5 text-sm text-slate-500">Access your bookings and booked seats.</p>

          <div className="mt-5 rounded-xl border border-brand-200 bg-brand-50 p-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-brand-800">Demo passenger</p>
                <p className="mt-0.5 text-sm text-brand-900">passenger@railway.test</p>
                <p className="text-sm text-brand-900">Passenger@123</p>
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

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <Field label="Email address" htmlFor="email">
              <Input
                id="email"
                type="email"
                autoComplete="email"
                required
                value={email}
                placeholder="you@example.com"
                onChange={(event) => setEmail(event.target.value)}
              />
            </Field>

            <Field label="Password" htmlFor="password">
              <div className="relative">
                <Input
                  id="password"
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
              Sign in
            </Button>
          </form>

          <p className="mt-6 text-center text-sm text-slate-500">
            New to Railway Express?{" "}
            <Link href={`/register?next=${encodeURIComponent(next)}`} className="font-semibold text-brand-800 hover:underline">
              Create an account
            </Link>
          </p>
        </div>
      </div>
    </div>
  )
}
