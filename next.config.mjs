/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: false, // Disable to reduce double-rendering in dev mode
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "avatars.githubusercontent.com",
      },
    ],
    formats: ["image/avif", "image/webp"],
    // Next 16 default made explicit: the only quality the app requests.
    qualities: [75],
    // Optimised variants are derived from files that rarely change: keep them a week.
    minimumCacheTTL: 604800,
  },
  poweredByHeader: false,
  // RGBE .hdr is served as application/octet-stream, which neither `next start`
  // nor Vercel compresses. The bytes are unchanged; a compressible type lets the
  // server gzip/brotli it on the wire (~1.64 MB -> ~1.3 MB). The loader reads it
  // as an ArrayBuffer, so the declared type does not affect decoding.
  async headers() {
    return [
      {
        source: "/hdri/:file*",
        headers: [{ key: "Content-Type", value: "text/plain" }],
      },
      // Static scene assets (models, textures, film, fonts) are re-checked on
      // every visit by default (max-age=0). Their names are stable rather than
      // hashed, so cache them for a week and refresh in the background after.
      {
        source: "/:dir(archive|assets|cocoon|draco|dusk|hdri|models|newimages|paper|planet|pokeball|textures)/:path*",
        headers: [{ key: "Cache-Control", value: "public, max-age=604800, stale-while-revalidate=2592000" }],
      },
    ];
  },
};

export default nextConfig;
