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
    ],
  },
  experimental: {
    serverActions: {
      bodySizeLimit: '4mb',
    },
  },
};

export default nextConfig;
