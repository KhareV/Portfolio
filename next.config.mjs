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
  // Pin the workspace root to this project. A stray lockfile in a parent
  // directory otherwise makes Next infer that parent as the root.
  outputFileTracingRoot: import.meta.dirname,
  turbopack: { root: import.meta.dirname },
  async headers() {
    return [
      // Static scene assets (models, textures, film, fonts) are re-checked on
      // every visit by default (max-age=0). Their names are stable rather than
      // hashed, so cache them for a week and refresh in the background after.
      {
        source: "/:dir(archive|assets|cocoon|cursor|draco|dusk|intro|models|newimages|paper|pokeball|textures)/:path*",
        headers: [{ key: "Cache-Control", value: "public, max-age=604800, stale-while-revalidate=2592000" }],
      },
    ];
  },
};

export default nextConfig;
