import type { Metadata } from "next"

import "./globals.css"
import { AuthProvider } from "@/lib/auth-context"
import { SiteFooter } from "@/components/layout/SiteFooter"
import { SiteHeader } from "@/components/layout/SiteHeader"

export const metadata: Metadata = {
  title: {
    default: "Railway Express — Train tickets across Bangladesh",
    template: "%s · Railway Express",
  },
  description:
    "Search intercity trains, pick your seat on a live seat map, and get an instant e-ticket with Railway Express.",
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="flex min-h-dvh flex-col">
        <AuthProvider>
          <SiteHeader />
          <main className="flex-1">{children}</main>
          <SiteFooter />
        </AuthProvider>
      </body>
    </html>
  )
}
