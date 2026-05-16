import axios, {
  type AxiosInstance,
  type AxiosRequestConfig,
  type AxiosResponse,
} from 'axios'
import { clearAuth, getToken, isTokenValid } from './auth'

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:8000'

function createApiClient(): AxiosInstance {
  const client = axios.create({
    baseURL: API_URL,
    headers: {
      'Content-Type': 'application/json',
    },
  })

  // Injeta JWT em toda request autenticada
  client.interceptors.request.use((config) => {
    const token = getToken()
    if (token && isTokenValid(token)) {
      config.headers.Authorization = `Bearer ${token}`
    }
    return config
  })

  // Limpa sessão em 401 (token expirado ou inválido)
  client.interceptors.response.use(
    (response: AxiosResponse) => response,
    (error: unknown) => {
      if (
        axios.isAxiosError(error) &&
        error.response?.status === 401 &&
        typeof window !== 'undefined'
      ) {
        clearAuth()
        window.location.href = '/login'
      }
      return Promise.reject(error)
    }
  )

  return client
}

const apiClient = createApiClient()

export default apiClient

// Helpers tipados para uso nos hooks
export async function get<T>(
  url: string,
  config?: AxiosRequestConfig
): Promise<T> {
  const res = await apiClient.get<T>(url, config)
  return res.data
}

export async function post<T, D = unknown>(
  url: string,
  data?: D,
  config?: AxiosRequestConfig
): Promise<T> {
  const res = await apiClient.post<T>(url, data, config)
  return res.data
}

export async function put<T, D = unknown>(
  url: string,
  data?: D,
  config?: AxiosRequestConfig
): Promise<T> {
  const res = await apiClient.put<T>(url, data, config)
  return res.data
}

export async function del<T>(
  url: string,
  config?: AxiosRequestConfig
): Promise<T> {
  const res = await apiClient.delete<T>(url, config)
  return res.data
}
