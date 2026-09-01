/**
 * Next.js Configuration — Strema
 *
 * Headers de segurança aplicados a nível de configuração (complementam middleware.ts).
 * Algumas plataformas (CDN, Vercel Edge) leem headers diretamente do next.config.js.
 */

/** @type {import('next').NextConfig} */
const nextConfig = {
  // ---------------------------------------------------------------------------
  // Images
  // ---------------------------------------------------------------------------
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'lh3.googleusercontent.com',
        pathname: '/a/**',
      },
      {
        protocol: 'https',
        hostname: '**.supabase.co',
      },
      {
        protocol: 'https',
        hostname: '**.cloudinary.com',
      },
    ],
  },

  // ---------------------------------------------------------------------------
  // Security Headers (aplicados via next.config — nível de CDN/Vercel)
  // ---------------------------------------------------------------------------
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'X-XSS-Protection', value: '1; mode=block' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          {
            key: 'Permissions-Policy',
            value: 'geolocation=(), microphone=(), camera=(), payment=(self)',
          },
          // HSTS — browsers memorizam HTTPS por 1 ano
          {
            key: 'Strict-Transport-Security',
            value: 'max-age=31536000; includeSubDomains; preload',
          },
        ],
      },
      // Headers específicos para rotas de API
      {
        source: '/api/:path*',
        headers: [
          { key: 'Cache-Control', value: 'no-store, no-cache, must-revalidate' },
          { key: 'Pragma', value: 'no-cache' },
          // CORS Headers — permitir requisições cross-origin para Stripe webhook e integrations
          { key: 'Access-Control-Allow-Credentials', value: 'true' },
          {
            key: 'Access-Control-Allow-Origin',
            value: process.env.NEXT_PUBLIC_FRONTEND_URL || process.env.NEXT_PUBLIC_API_URL || '*'
          },
          { key: 'Access-Control-Allow-Methods', value: 'GET,DELETE,PATCH,POST,PUT,OPTIONS' },
          { key: 'Access-Control-Allow-Headers', value: 'Content-Type,Authorization,stripe-signature' },
          { key: 'Access-Control-Max-Age', value: '86400' },
        ],
      },
      // CORS preflight
      {
        source: '/api/:path*',
        has: [
          {
            type: 'header',
            key: 'Origin',
          },
        ],
        headers: [
          { key: 'Access-Control-Allow-Credentials', value: 'true' },
          {
            key: 'Access-Control-Allow-Origin',
            value: process.env.NEXT_PUBLIC_FRONTEND_URL || '*'
          },
          { key: 'Access-Control-Allow-Methods', value: 'GET,DELETE,PATCH,POST,PUT,OPTIONS' },
          { key: 'Access-Control-Allow-Headers', value: 'Content-Type,Authorization,stripe-signature' },
        ],
      },
    ]
  },

  // ---------------------------------------------------------------------------
  // Redirects de segurança
  // ---------------------------------------------------------------------------
  async redirects() {
    return [
      // Bloquear acesso a arquivos de configuração sensíveis
      {
        source: '/.env',
        destination: '/404',
        permanent: false,
      },
      {
        source: '/.env.local',
        destination: '/404',
        permanent: false,
      },
    ]
  },

  // ---------------------------------------------------------------------------
  // Configurações de produção
  // ---------------------------------------------------------------------------

  // Remover header X-Powered-By
  poweredByHeader: false,

  // Strict Mode para detectar problemas cedo
  reactStrictMode: true,

  // Compressão
  compress: true,

  // TypeScript strict em build
  typescript: {
    ignoreBuildErrors: false,
  },

  // ESLint em build
  eslint: {
    ignoreDuringBuilds: false,
  },
}

module.exports = nextConfig
