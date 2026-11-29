/** @type {import('next').NextConfig} */
const production = process.env.SHAMA_ENABLE_PRODUCTION_API === 'true';
if (production) require('./migration/shared-backend/production-build-guard.cjs').assertProductionBuild(process.env);
const previewHost = 'prompt-lightcyan-jay-78.hostingersite.com';
const noIndex = { key: 'X-Robots-Tag', value: 'noindex, nofollow, noarchive' };
const nextConfig = {
  images: { unoptimized: true, remotePatterns: [{ protocol: 'https', hostname: 'images.pexels.com' }] },
  env: { NEXT_PUBLIC_API_BASE_URL: production ? 'https://shama.pk' : 'https://' + previewHost },
  async headers() {
    return production
      ? [previewHost, 'migration-api.shama.pk', 'api.shama.pk'].map(host => ({
          source: '/:path*', has: [{ type: 'host', value: host.replace(/\./g, '\\.') }], headers: [noIndex],
        }))
      : [{ source: '/:path*', headers: [noIndex] }];
  },
};
module.exports = nextConfig;
