export default {
  experimental: { cpus: 2 },
  devIndicators: false,
  async rewrites() {
    return { beforeFiles: process.env.VERCEL === '1'
      ? [{ source: '/', destination: '/catalog' }] : [] }
  }
}
