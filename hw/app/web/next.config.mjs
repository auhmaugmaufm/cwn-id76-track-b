/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true, poweredByHeader: false, serverExternalPackages: ['pg'],
  // middleware.ts matches /api/submit; Next 15.5 otherwise truncates the body at 10 MB (FR-02 needs ≥ 160 MB).
  experimental: { middlewareClientMaxBodySize: '200mb' },
};
export default nextConfig;
