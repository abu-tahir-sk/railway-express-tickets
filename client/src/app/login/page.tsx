import { Suspense } from "react"

import { LoginView } from "./LoginView"

export const metadata = {
  title: "Sign in",
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="container-page py-16 text-center text-sm text-slate-500">Loading…</div>}>
      <LoginView />
    </Suspense>
  )
}
