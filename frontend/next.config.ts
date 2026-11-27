import type { NextConfig } from "next"

// A static export: FastAPI serves it in Docker and inside the macOS app.
const nextConfig: NextConfig = {
  output: "export",
  trailingSlash: true,
  images: { unoptimized: true },
}

export default nextConfig
