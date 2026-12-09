"use client"

import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { useState } from "react"
import { Eye, EyeOff } from "lucide-react"

import { ApiError } from "@/lib/api"
import { useAuth } from "@/lib/auth-context"
import { Alert, Button, Field, Input } from "@/components/ui"
import { AuthAside } from "@/components/AuthAside"

function safeNext(value: string | null): string {
  return value && value.startsWith("/") && !value.startsWith("//") ? value : "/bookings"
}

export function RegisterView() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const { register, user, ready } = useAuth()

  const next = safeNext(searchParams.get("next"))
  const [name, setName] = useState("")
  const [email, setEmail] = useState("")
  const [phone, setPhone] = useState("")
  const [password, setPassword] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState("")
  const [loading, setLoading] = useState(false)

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError("")

    if (name.trim().length < 2) {
      setError("Please enter your full name.")
      return
    }

    if (password.length < 8) {
      setError("Password must be at least 8 characters.")
      return
    }

    if (phone.trim() && !/^01[3-9]\d{8}$/.test(phone.trim())) {
      setError("Enter a valid Indian mobile number, e.g. 9876543210.")
      return
    }

    setLoading(true)

    try {
      await register({
        name: name.trim(),
        email: email.trim(),
        password,
        phone: phone.trim() || undefined,
      })
      router.push(next)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not create your account. Please try again.")
      setLoading(false)
    }
  }

  if (ready && user) {
    return (
      <div className="container-page py-16">
        <div className="mx-auto max-w-md rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-card">
          <h1 className="text-xl font-extrabold text-slate-900">You already have an account</h1>
          <p className="mt-1.5 text-sm text-slate-500">Signed in as {user.email}</p>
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
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-brand-700">Get started</p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-slate-900">Create your account</h1>
          <p className="mt-1.5 text-sm text-slate-500">It takes less than a minute. No card required.</p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <Field label="Full name" htmlFor="name">
              <Input
                id="name"
                autoComplete="name"
                required
                value={name}
                placeholder="e.g. Rahim Uddin"
                onChange={(event) => setName(event.target.value)}
              />
            </Field>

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

            <Field label="Phone number" htmlFor="phone" hint="Optional — Indian mobile number, e.g. 9876543210">
              <Input
                id="phone"
                type="tel"
                autoComplete="tel"
                value={phone}
                placeholder="9876543210"
                onChange={(event) => setPhone(event.target.value)}
              />
            </Field>

            <Field label="Password" htmlFor="password" hint="At least 8 characters">
              <div className="relative">
                <Input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="new-password"
                  required
                  minLength={8}
                  value={password}
                  placeholder="Create a strong password"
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
              Create account
            </Button>
          </form>

          <p className="mt-6 text-center text-sm text-slate-500">
            Already registered?{" "}
            <Link href={`/login?next=${encodeURIComponent(next)}`} className="font-semibold text-brand-800 hover:underline">
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  )
}
