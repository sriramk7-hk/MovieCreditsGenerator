import type { NextConfig } from 'next';

const path = require('path');

const nextConfig: NextConfig = {
  experimental: {
    externalDir: true,
  },
  webpack: (config) => {
    config.resolve.alias['@shared'] = path.resolve(__dirname, '../shared/types');
    return config;
  },
  turbopack: {
    resolveAlias: {
      '@shared': '../shared/types',
    },
  },
};

export default nextConfig;
