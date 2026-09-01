'use client'

import { useCallback, useState } from 'react'
import Link from 'next/link'
import { useParams, useRouter } from 'next/navigation'
import {
  ArrowLeft,
  Calendar,
  Mail,
  Shield,
  Trash2,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Separator } from '@/components/ui/separator'
import { Skeleton } from '@/components/ui/skeleton'
import { StatusBadge } from '@/components/admin/status-badge'
import { ConfirmDialog } from '@/components/admin/confirm-dialog'
import {
  useAdminUsers,
  useDeleteAdminUser,
} from '@/hooks/use-admin-users'
import type { AdminUser } from '@/lib/admin-validators'

// --- Helpers ---

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

const ROLE_DESCRIPTIONS: Record<AdminUser['role'], string> = {
  ADMIN: 'Acesso total ao sistema, incluindo gerenciamento de usuários e configurações críticas.',
  MANAGER: 'Pode aprovar cotações, gerenciar pedidos e visualizar relatórios.',
  OPERATOR: 'Pode atualizar status de pedidos e visualizar cotações.',
  VIEWER: 'Apenas leitura — visualiza dados sem poder fazer alterações.',
  CUSTOMER: 'Usuário cliente (acesso ao portal do cliente).',
}

// --- Skeleton ---

function PageSkeleton() {
  return (
    <div className="space-y-6">
      <Skeleton className="h-8 w-48" />
      <Card>
        <CardContent className="p-6 space-y-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="flex items-center gap-3">
              <Skeleton className="h-5 w-5 rounded" />
              <Skeleton className="h-4 w-full" />
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  )
}

// --- Page ---

export default function AdminUserDetailPage() {
  const params = useParams()
  const router = useRouter()
  const id = typeof params.id === 'string' ? params.id : ''

  // Re-use the list hook and find by ID (no dedicated detail endpoint in schema)
  const { users, isLoading, error } = useAdminUsers()
  const { deleteUser, isLoading: isDeleting } = useDeleteAdminUser()

  const [showDeleteDialog, setShowDeleteDialog] = useState(false)

  const user = users.find((u) => u.id === id)

  const handleDelete = useCallback(async () => {
    if (!user) return
    try {
      await deleteUser(user.id)
      setShowDeleteDialog(false)
      router.push('/admin/users')
    } catch {
      // error handled by hook
    }
  }, [user, deleteUser, router])

  if (isLoading) {
    return (
      <div className="mx-auto max-w-2xl space-y-6">
        <PageSkeleton />
      </div>
    )
  }

  if (error || (!isLoading && !user)) {
    return (
      <div className="mx-auto max-w-2xl">
        <Link
          href="/admin/users"
          className="mb-6 flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Voltar para usuários
        </Link>
        <Card>
          <CardContent className="py-12 text-center">
            <p className="text-destructive text-sm" role="alert">
              {error ?? 'Usuário não encontrado.'}
            </p>
          </CardContent>
        </Card>
      </div>
    )
  }

  if (!user) return null

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      {/* Header */}
      <div>
        <Link
          href="/admin/users"
          className="mb-4 flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Voltar para usuários
        </Link>

        <div className="flex flex-wrap items-start justify-between gap-3">
          <h2 className="text-2xl font-bold tracking-tight">Perfil do usuário</h2>
          <StatusBadge status={user.role} type="role" />
        </div>
      </div>

      {/* User info */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Informações</CardTitle>
        </CardHeader>
        <CardContent>
          <dl className="space-y-4 text-sm">
            <div className="flex items-center gap-3">
              <Mail className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              <div>
                <dt className="text-xs text-muted-foreground">E-mail</dt>
                <dd className="font-medium">{user.email}</dd>
              </div>
            </div>
            <Separator />
            <div className="flex items-center gap-3">
              <Shield className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              <div>
                <dt className="text-xs text-muted-foreground">Papel</dt>
                <dd className="font-medium">
                  <StatusBadge status={user.role} type="role" />
                </dd>
              </div>
            </div>
            <div className="ml-7 rounded-md bg-muted/50 p-3">
              <p className="text-xs text-muted-foreground">
                {ROLE_DESCRIPTIONS[user.role]}
              </p>
            </div>
            <Separator />
            <div className="flex items-center gap-3">
              <Calendar className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              <div>
                <dt className="text-xs text-muted-foreground">Criado em</dt>
                <dd className="font-medium">{formatDate(user.created_at)}</dd>
              </div>
            </div>
            <Separator />
            <div className="flex items-center gap-3">
              <div
                className="h-4 w-4 shrink-0 rounded-full bg-muted"
                aria-hidden="true"
              />
              <div>
                <dt className="text-xs text-muted-foreground">ID</dt>
                <dd className="font-mono text-xs text-muted-foreground">{user.id}</dd>
              </div>
            </div>
          </dl>
        </CardContent>
      </Card>

      {/* Danger zone */}
      {user.role !== 'ADMIN' && (
        <Card className="border-destructive/30">
          <CardHeader>
            <CardTitle className="text-base text-destructive">Zona de risco</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="mb-4 text-sm text-muted-foreground">
              Excluir o usuário é permanente. O usuário perderá acesso imediatamente.
            </p>
            <Button
              variant="destructive"
              size="sm"
              className="gap-2"
              onClick={() => setShowDeleteDialog(true)}
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
              Excluir usuário
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Delete confirm */}
      <ConfirmDialog
        open={showDeleteDialog}
        onOpenChange={setShowDeleteDialog}
        title="Excluir usuário"
        message={`Tem certeza que deseja excluir "${user.email}"? Esta ação não pode ser desfeita e o usuário perderá acesso imediatamente.`}
        confirmLabel="Excluir permanentemente"
        variant="destructive"
        isLoading={isDeleting}
        onConfirm={() => void handleDelete()}
      />
    </div>
  )
}
