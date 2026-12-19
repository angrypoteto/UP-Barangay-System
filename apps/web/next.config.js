/** @type {import('next').NextConfig} */
const nextConfig = {
  transpilePackages: ['@barangay/shared'],
  // A `next build` normally overwrites the same .next that `next dev` is
  // serving from, which leaves the running dev server handing out chunk names
  // that no longer exist -- the page then hangs on skeletons with 404s in the
  // console. Set NEXT_DIST_DIR to build somewhere else while dev keeps running.
  distDir: process.env.NEXT_DIST_DIR || '.next',
  experimental: {
    optimizePackageImports: ['@mui/icons-material', '@mui/material'],
  },
};

module.exports = nextConfig;
