import type { NextConfig } from "next";

const media = process.env.NEXT_PUBLIC_SUPABASE_URL
  ? new URL(process.env.NEXT_PUBLIC_SUPABASE_URL)
  : null;

const config: NextConfig = {
  poweredByHeader: false,
  reactStrictMode: true,
  // The demo backend runs PostgreSQL compiled to WebAssembly; keep its files intact.
  serverExternalPackages: ["@electric-sql/pglite"],
  outputFileTracingIncludes: {
    "/api/*": ["./node_modules/@electric-sql/pglite/dist/**/*"],
  },
  images: {
    formats: ["image/avif", "image/webp"],
    remotePatterns:
      media?.protocol === "https:" && media.hostname.endsWith(".supabase.co")
        ? [
            {
              protocol: "https",
              hostname: media.hostname,
              pathname: "/storage/v1/object/**",
            },
          ]
        : [],
  },
};

export default config;
