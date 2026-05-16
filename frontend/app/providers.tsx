'use client'

import { NotificationsProvider } from '@/components/notifications'

interface ProvidersProps {
  children: React.ReactNode
}

export function Providers({ children }: ProvidersProps) {
  return (
    <NotificationsProvider>
      {children}
    </NotificationsProvider>
  )
}
