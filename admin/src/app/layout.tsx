import type { Metadata } from "next"

import "./globals.css"
import { AuthProvider } from "@/lib/auth-context"

export const metadata: Metadata = {
  title: {
    default: "Railway Express · Admin",
    template: "%s · Railway Express Admin",
  },
  description: "Operations console for the Railway Express booking platform.",
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  )
}
