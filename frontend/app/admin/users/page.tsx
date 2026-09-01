'use client'

import { useCallback, useState } from 'react'
import { Plus, Search, Trash2 } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { DataTable, type ColumnDef } from '@/components/admin/data-table'
import { StatusBadge } from '@/components/admin/status-badge'
import { ConfirmDialog } from '@/components/admin/confirm-dialog'
import {
  useAdminUsers,
  useCreateAdminUser,
  useDeleteAdminUser,
} from '@/hooks/use-admin-users'
import {
  CreateAdminUserSchema,
  USER_ROLES,
  type AdminUser,
  type CreateAdminUserData,
  type UserRole,
} from '@/lib/admin-validators'

// --- Helpers ---

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  })
}

const ROLE_LABELS: Record<UserRole, string> = {
  ADMIN: 'Admin',
  MANAGER: 'Gerente',
  OPERATOR: 'Operador',
  VIEWER: 'Visualizador',
  CUSTOMER: 'Cliente',
}

// --- Create User Dialog ---

interface CreateUserDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onCreated: () => void
}

function CreateUserDialog({ open, onOpenChange, onCreated }: CreateUserDialogProps) {
  const { createUser, isLoading, error } = useCreateAdminUser()

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    reset,
    formState: { errors },
  } = useForm<CreateAdminUserData>({
    resolver: zodResolver(CreateAdminUserSchema),
    defaultValues: { role: 'OPERATOR' },
  })

  const roleValue = watch('role')

  const handleClose = () => {
    reset()
    onOpenChange(false)
  }

  const onSubmit = async (data: CreateAdminUserData) => {
    try {
      await createUser(data)
      reset()
      onCreated()
      onOpenChange(false)
    } catch {
      // error shown inline
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Novo usuário admin</DialogTitle>
          <DialogDescription>
            Crie um novo usuário com acesso ao painel administrativo.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="email">E-mail</Label>
            <Input
              id="email"
              type="email"
              placeholder="colaborador@strema.com.br"
              {...register('email')}
              aria-describedby={errors.email ? 'email-err' : undefined}
            />
            {errors.email && (
              <p id="email-err" className="text-xs text-destructive" role="alert">
                {errors.email.message}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="password">Senha</Label>
            <Input
              id="password"
              type="password"
              placeholder="Mínimo 8 caracteres, 1 maiúscula, 1 número"
              {...register('password')}
              aria-describedby={errors.password ? 'pwd-err' : undefined}
            />
            {errors.password && (
              <p id="pwd-err" className="text-xs text-destructive" role="alert">
                {errors.password.message}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="confirm_password">Confirmar senha</Label>
            <Input
              id="confirm_password"
              type="password"
              {...register('confirm_password')}
              aria-describedby={errors.confirm_password ? 'cpwd-err' : undefined}
            />
            {errors.confirm_password && (
              <p id="cpwd-err" className="text-xs text-destructive" role="alert">
                {errors.confirm_password.message}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="role">Papel</Label>
            <Select
              value={roleValue}
              onValueChange={(val) => setValue('role', val as UserRole)}
            >
              <SelectTrigger id="role">
                <SelectValue placeholder="Selecione o papel" />
              </SelectTrigger>
              <SelectContent>
                {USER_ROLES.filter((r) => r !== 'CUSTOMER').map((role) => (
                  <SelectItem key={role} value={role}>
                    {ROLE_LABELS[role]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {errors.role && (
              <p className="text-xs text-destructive" role="alert">
                {errors.role.message}
              </p>
            )}
          </div>

          {error && (
            <p className="text-sm text-destructive" role="alert">
              {error}
            </p>
          )}

          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={handleClose}
              disabled={isLoading}
            >
              Cancelar
            </Button>
            <Button type="submit" disabled={isLoading} aria-busy={isLoading}>
              {isLoading ? 'Criando...' : 'Criar usuário'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

// --- Page ---

export default function AdminUsersPage() {
  const { users, isLoading, error, refetch } = useAdminUsers()
  const { deleteUser, isLoading: isDeleting } = useDeleteAdminUser()

  const [search, setSearch] = useState('')
  const [roleFilter, setRoleFilter] = useState<UserRole | 'ALL'>('ALL')
  const [showCreateDialog, setShowCreateDialog] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<AdminUser | null>(null)

  const handleDeleteConfirm = useCallback(async () => {
    if (!deleteTarget) return
    try {
      await deleteUser(deleteTarget.id)
      setDeleteTarget(null)
      await refetch()
    } catch {
      // error handled by hook
    }
  }, [deleteTarget, deleteUser, refetch])

  // Client-side filtering (list is not paginated in API)
  const filtered = users.filter((u) => {
    const matchesSearch =
      !search ||
      u.email.toLowerCase().includes(search.toLowerCase())
    const matchesRole = roleFilter === 'ALL' || u.role === roleFilter
    return matchesSearch && matchesRole
  })

  const columns: ColumnDef<AdminUser>[] = [
    {
      key: 'email',
      header: 'E-mail',
      cell: (row) => (
        <span className="text-sm font-medium">{row.email}</span>
      ),
    },
    {
      key: 'role',
      header: 'Papel',
      cell: (row) => <StatusBadge status={row.role} type="role" />,
    },
    {
      key: 'created_at',
      header: 'Criado em',
      cell: (row) => (
        <span className="text-sm text-muted-foreground">
          {formatDate(row.created_at)}
        </span>
      ),
    },
    {
      key: 'actions',
      header: 'Ações',
      cell: (row) => (
        <Button
          variant="ghost"
          size="sm"
          className="text-destructive hover:text-destructive hover:bg-destructive/10"
          onClick={() => setDeleteTarget(row)}
          aria-label={`Excluir usuário ${row.email}`}
          disabled={row.role === 'ADMIN'}
          title={row.role === 'ADMIN' ? 'Usuários ADMIN não podem ser excluídos aqui' : undefined}
        >
          <Trash2 className="h-4 w-4" aria-hidden="true" />
        </Button>
      ),
      className: 'w-16',
    },
  ]

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Usuários</h2>
          <p className="text-muted-foreground">
            Gerencie os usuários com acesso ao painel administrativo.
          </p>
        </div>
        <Button
          className="gap-2"
          onClick={() => setShowCreateDialog(true)}
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          Novo usuário
        </Button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px] max-w-xs">
          <Search
            className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            placeholder="Buscar por e-mail..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
            aria-label="Buscar usuários por e-mail"
          />
        </div>

        <Select
          value={roleFilter}
          onValueChange={(val) => setRoleFilter(val as UserRole | 'ALL')}
        >
          <SelectTrigger className="w-44" aria-label="Filtrar por papel">
            <SelectValue placeholder="Todos os papéis" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">Todos os papéis</SelectItem>
            {USER_ROLES.map((role) => (
              <SelectItem key={role} value={role}>
                {ROLE_LABELS[role]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {error && (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      )}

      <DataTable
        columns={columns}
        data={filtered}
        isLoading={isLoading}
        emptyMessage="Nenhum usuário encontrado."
        getRowKey={(row) => row.id}
      />

      <p className="text-xs text-muted-foreground">
        {!isLoading && `${filtered.length} usuário${filtered.length !== 1 ? 's' : ''} encontrado${filtered.length !== 1 ? 's' : ''}`}
      </p>

      {/* Create dialog */}
      <CreateUserDialog
        open={showCreateDialog}
        onOpenChange={setShowCreateDialog}
        onCreated={() => void refetch()}
      />

      {/* Delete confirm */}
      <ConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title="Excluir usuário"
        message={`Tem certeza que deseja excluir o usuário "${deleteTarget?.email}"? Esta ação não pode ser desfeita.`}
        confirmLabel="Excluir"
        variant="destructive"
        isLoading={isDeleting}
        onConfirm={() => void handleDeleteConfirm()}
      />
    </div>
  )
}
