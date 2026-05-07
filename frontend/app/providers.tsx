'use client'

/**
 * Providers client-side que envolvem toda a aplicação.
 *
 * Separado do layout.tsx (Server Component) pois GoogleOAuthProvider
 * exige 'use client'.
 */

import { GoogleOAuthProvider } from '@react-oauth/google'
import { NotificationsProvider } from '@/components/notifications'

const GOOGLE_CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ?? ''

interface ProvidersProps {
  children: React.ReactNode
}

export function Providers({ children }: ProvidersProps) {
  return (
    <GoogleOAuthProvider clientId={GOOGLE_CLIENT_ID}>
      <NotificationsProvider>
        {children}
      </NotificationsProvider>
    </GoogleOAuthProvider>
  )
}
