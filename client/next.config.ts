import type { NextConfig } from 'next';
const path = require('path');

const nextConfig: NextConfig = {
  // Use the name defined in /shared/package.json
  transpilePackages: ['packages/shared'],
  experimental: {
    externalDir: true,
  },

  turbopack: {
    resolveAlias: {
      '@shared': './packages/shared',
    }
  },

  webpack: (config) => {
    config.resolve.alias['@shared'] = path.resolve(__dirname, 'packages/shared');
    return config;
  },
};

console.log("RESOLVED SHARED PATH: ", path.resolve(__dirname, 'packages/shared'));

export default nextConfig;