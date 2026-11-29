/** @type {import('next').NextConfig} */
const nextConfig = {
  eslint: { ignoreDuringBuilds: true },
  images: {
    // Hostinger's Node proxy cannot currently optimize local images reliably.
    unoptimized: true,
    remotePatterns: [{ protocol: 'https', hostname: 'images.pexels.com' }],
  },
  // This isolated build must never submit student information to production.
  env: { NEXT_PUBLIC_API_BASE_URL: 'https://shama-staging.invalid' },
  async headers() {
    return [{
      source: '/:path*',
      headers: [{ key: 'X-Robots-Tag', value: 'noindex, nofollow, noarchive' }],
    }];
  },
};

module.exports = nextConfig;
