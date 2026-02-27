import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  output: 'standalone',
  transpilePackages: ['@wmchpro/ui', '@wmchpro/types'],
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'api.wadeh.in',
      },
      {
        protocol: 'http',
        hostname: 'localhost',
      },
    ],
  },
  experimental: {
    serverActions: {
      bodySizeLimit: '4mb',
      allowedOrigins: process.env.NEXT_PUBLIC_LANDING_URL
        ? [new URL(process.env.NEXT_PUBLIC_LANDING_URL).host]
        : ['localhost:4321'],
    },
  },
};

export default nextConfig;
