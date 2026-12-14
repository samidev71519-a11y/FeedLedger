import type { NextConfig } from 'next';

const api = process.env.FEEDLEDGER_API_URL ?? 'http://127.0.0.1:4000';
const config: NextConfig = {
  poweredByHeader: false,
  async rewrites() {
    return [{ source: '/api/:path*', destination: api + '/api/:path*' }];
  },
};

export default config;
