'use client'

import { useCallback, useEffect, useState } from 'react'
import axios from 'axios'
import { del, get, post } from '@/lib/api-client'
import {
  AdminUsersListResponseSchema,
  type AdminUser,
  type CreateAdminUserData,
} from '@/lib/admin-validators'

// --- Users list ---

interface UseAdminUsersReturn {
  users: AdminUser[]
  isLoading: boolean
  error: string | null
  refetch: () => Promise<void>
}

export function useAdminUsers(): UseAdminUsersReturn {
  const [users, setUsers] = useState<AdminUser[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const fetchUsers = useCallback(async () => {
    setIsLoading(true)
    setError(null)

    try {
      const raw = await get<unknown>('/api/admin/users')
      const parsed = AdminUsersListResponseSchema.safeParse(raw)

      if (!parsed.success) {
        throw new Error('Resposta inválida do servidor')
      }

      setUsers(parsed.data)
    } catch (err) {
      const message = axios.isAxiosError(err)
        ? (err.response?.data?.detail ?? 'Erro ao buscar usuários')
        : err instanceof Error
          ? err.message
          : 'Erro inesperado'

      setError(message)
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    void fetchUsers()
  }, [fetchUsers])

  return { users, isLoading, error, refetch: fetchUsers }
}

// --- Create admin user ---

interface UseCreateAdminUserReturn {
  createUser: (data: CreateAdminUserData) => Promise<AdminUser>
  isLoading: boolean
  error: string | null
}

export function useCreateAdminUser(): UseCreateAdminUserReturn {
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const createUser = useCallback(
    async (data: CreateAdminUserData): Promise<AdminUser> => {
      setIsLoading(true)
      setError(null)

      try {
        const result = await post<AdminUser>('/api/admin/users', {
          email: data.email,
          password: data.password,
          role: data.role,
        })
        return result
      } catch (err) {
        const message = axios.isAxiosError(err)
          ? err.response?.status === 409
            ? 'E-mail já cadastrado'
            : (err.response?.data?.detail ?? 'Erro ao criar usuário')
          : err instanceof Error
            ? err.message
            : 'Erro inesperado'

        setError(message)
        throw err
      } finally {
        setIsLoading(false)
      }
    },
    []
  )

  return { createUser, isLoading, error }
}

// --- Delete admin user ---

interface UseDeleteAdminUserReturn {
  deleteUser: (id: string) => Promise<void>
  isLoading: boolean
  error: string | null
}

export function useDeleteAdminUser(): UseDeleteAdminUserReturn {
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const deleteUser = useCallback(async (id: string) => {
    setIsLoading(true)
    setError(null)

    try {
      await del(`/api/admin/users/${id}`)
    } catch (err) {
      const message = axios.isAxiosError(err)
        ? (err.response?.data?.detail ?? 'Erro ao excluir usuário')
        : err instanceof Error
          ? err.message
          : 'Erro inesperado'

      setError(message)
      throw err
    } finally {
      setIsLoading(false)
    }
  }, [])

  return { deleteUser, isLoading, error }
}
