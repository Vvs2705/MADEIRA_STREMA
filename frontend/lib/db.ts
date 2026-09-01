/**
 * Prisma Client Singleton
 *
 * Lazy-loads at runtime to avoid build-time Prisma client instantiation issues
 * with Prisma 7.x and SQLite adapter configuration.
 */

let prismaInstance: any = null

function getPrismaClient() {
  if (prismaInstance) return prismaInstance

  // Lazy import at runtime only
  const { PrismaClient } = require('@prisma/client')
  const { PrismaBetterSqlite3 } = require('@prisma/adapter-better-sqlite3')

  // Debug: log environment
  console.log('[Prisma Debug] NODE_ENV:', process.env.NODE_ENV)
  console.log('[Prisma Debug] DATABASE_URL:', process.env.DATABASE_URL)

  const logConfig: any = {
    log:
      process.env.NODE_ENV === 'development'
        ? ['info', 'warn', 'error']
        : ['warn', 'error'],
  }

  // For SQLite: use better-sqlite3 adapter
  const dbPath = process.env.DATABASE_URL?.replace('file:', '') || 'prisma/dev.db'
  console.log('[Prisma Debug] DB Path:', dbPath)
  const adapter = new PrismaBetterSqlite3({ url: dbPath })
  console.log('[Prisma Debug] Adapter created')

  const client = new PrismaClient({ adapter, ...logConfig })
  console.log('[Prisma Debug] PrismaClient created')

  // Graceful shutdown
  process.on('beforeExit', async () => {
    await client.$disconnect()
  })

  return client
}

// Get singleton instance
export const prisma = new Proxy(
  {},
  {
    get: (target, prop) => {
      if (!prismaInstance) {
        prismaInstance = getPrismaClient()
      }
      return Reflect.get(prismaInstance, prop)
    },
  }
) as any

export default prisma
