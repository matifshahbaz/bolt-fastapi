/** @type {import('next').NextConfig} */
const nextConfig = {
  eslint: { ignoreDuringBuilds: true },
  images: { unoptimized: true, remotePatterns: [{ protocol: 'https', hostname: 'images.pexels.com' }] },
  // This isolated branch has only read-only finder endpoints, no production backend.
  env: { NEXT_PUBLIC_API_BASE_URL: 'https://groovy-pink-panther-31.hostingersite.com' },
  async headers() {
    return [{ source: '/:path*', headers: [{ key: 'X-Robots-Tag', value: 'noindex, nofollow, noarchive' }] }];
  },
};
module.exports = nextConfig;
