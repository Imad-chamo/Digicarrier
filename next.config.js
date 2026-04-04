/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: {
    instrumentationHook: true,
  },
  webpack: (config, { isServer }) => {
    if (isServer) {
      // Externalize Node.js-only packages so webpack doesn't bundle them
      const existing = Array.isArray(config.externals) ? config.externals : [config.externals].filter(Boolean);
      config.externals = [
        ...existing,
        'puppeteer',
        'playwright',
        'node-cron',
        'nodemailer',
        'xml2js',
      ];
    }
    return config;
  },
};

module.exports = nextConfig;
