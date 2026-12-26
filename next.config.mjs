/** @type {import('next').NextConfig} */
const nextConfig = {
  // A second dev compiler otherwise overwrites the running app's route manifests.
  ...(process.env.SARAS_PLAYWRIGHT_DEV === '1' && {
    distDir: '.next-playwright',
    typescript: { tsconfigPath: 'tsconfig.playwright.json' },
  }),
  reactStrictMode: true,
  poweredByHeader: false,
  async redirects() {
    return [{ source: "/landing", destination: "/", permanent: true }];
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          {
            key: "Content-Security-Policy",
            value: "frame-ancestors 'self'; base-uri 'self'; object-src 'none'",
          },
          {
            key: "Permissions-Policy",
            value: "geolocation=(), camera=(self), microphone=(self)",
          },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Strict-Transport-Security", value: "max-age=31536000" },
        ],
      },
    ];
  },
  images: {
    formats: ["image/avif", "image/webp"],
    remotePatterns: [
      {
        protocol: "https",
        hostname: "i.ytimg.com",
      },
      {
        protocol: "https",
        hostname: "img.youtube.com",
      },
      {
        protocol: "https",
        hostname: "images.unsplash.com",
      },
    ],
  },
  transpilePackages: ["lucide-react"],
  experimental: {
    outputFileTracingIncludes: {
      "/**": ["./prisma/dev.db"],
    },
  },
};

export default nextConfig;
