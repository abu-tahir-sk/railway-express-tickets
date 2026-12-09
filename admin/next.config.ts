import type { NextConfig } from "next"

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // The staff console is mounted under /admin so everything is reachable from
  // the passenger app's origin (http://localhost:3000).
  basePath: "/admin",
}

export default nextConfig
