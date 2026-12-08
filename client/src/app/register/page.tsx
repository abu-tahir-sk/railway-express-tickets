import { Suspense } from "react"

import { RegisterView } from "./RegisterView"

export const metadata = {
  title: "Create account",
}

export default function RegisterPage() {
  return (
    <Suspense fallback={<div className="container-page py-16 text-center text-sm text-slate-500">Loading…</div>}>
      <RegisterView />
    </Suspense>
  )
}
