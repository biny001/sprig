import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  devIndicators: false,
  // Phase 2: add the Supabase Storage host to images.remotePatterns for uploaded covers.
};

export default nextConfig;
