export default {
  experimental: { cpus: 2 },
  poweredByHeader:false,
  async headers(){
    return [{source:'/:path*',headers:[
      {key:'X-Content-Type-Options',value:'nosniff'},
      {key:'X-Frame-Options',value:'DENY'},
      {key:'Referrer-Policy',value:'same-origin'},
      {key:'Content-Security-Policy',value:"frame-ancestors 'none'; object-src 'none'; base-uri 'self'"},
      {key:'Permissions-Policy',value:'camera=(), microphone=(), geolocation=()'}
    ]}]
  },
  devIndicators: false,
  serverExternalPackages: ['@aws-sdk/client-s3'],
  async rewrites() {
    return { beforeFiles: process.env.VERCEL === '1'
      ? [{ source: '/', destination: '/portal' }] : [] }
  }
}
