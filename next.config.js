/** @type {import('next').NextConfig} */
const production = process.env.SHAMA_ENABLE_PRODUCTION_API === 'true';
const nextConfig = {
  images: { unoptimized: true, remotePatterns: [{ protocol: 'https', hostname: 'images.pexels.com' }] },
  env: { NEXT_PUBLIC_API_BASE_URL: production ? 'https://shama.pk' : 'https://prompt-lightcyan-jay-78.hostingersite.com' },
  async headers() {
    return production ? [] : [{ source: '/:path*', headers: [{ key: 'X-Robots-Tag', value: 'noindex, nofollow, noarchive' }] }];
  },
};
module.exports = nextConfig;
