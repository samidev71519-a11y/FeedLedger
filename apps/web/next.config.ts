import type { NextConfig } from 'next';

const embeddedApi = process.env.FEEDLEDGER_EMBEDDED_API === '1';
const api = process.env.FEEDLEDGER_API_URL ?? 'http://127.0.0.1:4000';

const config: NextConfig = {
  poweredByHeader: false,
  env: { FEEDLEDGER_BACKEND_EMBEDDED: embeddedApi ? '1' : '0' },
  serverExternalPackages: ['@feedledger/api', '@nestjs/common', '@nestjs/core', '@nestjs/platform-express'],
  async rewrites() {
    return {
      beforeFiles: embeddedApi ? [] : [{ source: '/api/:path*', destination: api + '/api/:path*' }],
    };
  },
};

export default config;
