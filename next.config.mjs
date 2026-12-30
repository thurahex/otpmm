export default {
  experimental: { cpus: 2 },
  devIndicators: false,
  serverExternalPackages: ['@aws-sdk/client-s3'],
  async rewrites() {
    return { beforeFiles: process.env.VERCEL === '1'
      ? [{ source: '/', destination: '/portal' }] : [] }
  }
}
