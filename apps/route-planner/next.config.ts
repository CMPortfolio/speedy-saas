import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // Workspace packages are TypeScript source; Next compiles them.
  transpilePackages: ['@speedy/lib', '@speedy/registry', '@speedy/ui'],
};

export default nextConfig;
