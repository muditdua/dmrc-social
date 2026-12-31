import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  // Always revalidate the service worker so new deployments reach users.
  // OAuth discovery documents. Some clients append the resource path, so match that too.
  async rewrites() {
    return ['protected-resource', 'authorization-server'].map((doc) => (
      { source: `/.well-known/oauth-${doc}/:path*`, destination: `/api/oauth/metadata/${doc}` }
    ));
  },
  async headers() {
    return [{ source: '/sw.js', headers: [
      { key: 'Cache-Control', value: 'no-cache' },
      { key: 'Service-Worker-Allowed', value: '/' },
    ] }];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
