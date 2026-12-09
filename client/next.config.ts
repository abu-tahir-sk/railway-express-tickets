import type { NextConfig } from "next"

const ADMIN_ORIGIN = process.env.ADMIN_ORIGIN ?? "http://localhost:3001"

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Proxy the staff console so it is served from this app's origin at /admin.
  async rewrites() {
    return [
      { source: "/admin", destination: `${ADMIN_ORIGIN}/admin` },
      { source: "/admin/:path*", destination: `${ADMIN_ORIGIN}/admin/:path*` },
    ]
  },
}

export default nextConfig
