import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Required for Docker / Railway deployment — generates .next/standalone
  // which the Dockerfile copies into the production image.
  output: "standalone",
  images: {
    // Lite MVP: retailer-provided image URLs come through the admin
    // concierge upload, which is already a trust boundary. Allowing any
    // HTTPS host unblocks arbitrary retailer CDNs (Shopify, WooCommerce,
    // their own storage, etc.) without asking an admin to maintain a
    // hostname allowlist per upload.
    //
    // TODO(post-MVP): once retailers upload images themselves (no admin
    // in the loop), tighten this to a known set — our own CDN, Supabase
    // Storage, and a vetted third-party list. Wildcard `**` here is an
    // SSRF/bandwidth risk only if an untrusted party can set `imageUrl`.
    remotePatterns: [
      { protocol: "https", hostname: "**" },
      { protocol: "http", hostname: "**" },
    ],
  },
};

export default nextConfig;
