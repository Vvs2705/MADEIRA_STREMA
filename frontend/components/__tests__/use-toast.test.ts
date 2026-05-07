import { describe, it, expect } from 'vitest'
import { renderHook, act } from '@testing-library/react'
import { useToast } from '@/hooks/use-toast'

describe('useToast', () => {
  it('começa sem toasts', () => {
    const { result } = renderHook(() => useToast())
    expect(result.current.toasts).toHaveLength(0)
  })

  it('adiciona toast via toast()', () => {
    const { result } = renderHook(() => useToast())

    act(() => {
      result.current.toast({ title: 'Teste', variant: 'default' })
    })

    expect(result.current.toasts).toHaveLength(1)
    expect(result.current.toasts[0].title).toBe('Teste')
    expect(result.current.toasts[0].variant).toBe('default')
  })

  it('adiciona toast de sucesso via success()', () => {
    const { result } = renderHook(() => useToast())

    act(() => {
      result.current.success('Operação ok', 'Detalhes aqui')
    })

    const t = result.current.toasts[0]
    expect(t.variant).toBe('success')
    expect(t.title).toBe('Operação ok')
    expect(t.description).toBe('Detalhes aqui')
  })

  it('adiciona toast de erro via error() com duração 7000', () => {
    const { result } = renderHook(() => useToast())

    act(() => {
      result.current.error('Falhou')
    })

    const t = result.current.toasts[0]
    expect(t.variant).toBe('destructive')
    expect(t.duration).toBe(7000)
  })

  it('adiciona toast de info via info()', () => {
    const { result } = renderHook(() => useToast())

    act(() => {
      result.current.info('Informação')
    })

    expect(result.current.toasts[0].variant).toBe('info')
  })

  it('remove toast pelo id via dismiss()', () => {
    const { result } = renderHook(() => useToast())

    act(() => {
      result.current.toast({ title: 'A' })
      result.current.toast({ title: 'B' })
    })

    const idA = result.current.toasts[0].id

    act(() => {
      result.current.dismiss(idA)
    })

    expect(result.current.toasts).toHaveLength(1)
    expect(result.current.toasts[0].title).toBe('B')
  })

  it('remove todos os toasts via dismissAll()', () => {
    const { result } = renderHook(() => useToast())

    act(() => {
      result.current.toast({ title: 'A' })
      result.current.toast({ title: 'B' })
      result.current.toast({ title: 'C' })
    })

    expect(result.current.toasts).toHaveLength(3)

    act(() => {
      result.current.dismissAll()
    })

    expect(result.current.toasts).toHaveLength(0)
  })

  it('limita a 5 toasts (MAX_TOASTS)', () => {
    const { result } = renderHook(() => useToast())

    act(() => {
      for (let i = 0; i < 8; i++) {
        result.current.toast({ title: `Toast ${i}` })
      }
    })

    // Deve manter apenas os 5 mais recentes
    expect(result.current.toasts).toHaveLength(5)
    expect(result.current.toasts[0].title).toBe('Toast 3')
    expect(result.current.toasts[4].title).toBe('Toast 7')
  })

  it('cada toast tem id único', () => {
    const { result } = renderHook(() => useToast())

    act(() => {
      result.current.toast({ title: 'A' })
      result.current.toast({ title: 'B' })
      result.current.toast({ title: 'C' })
    })

    const ids = result.current.toasts.map((t) => t.id)
    const unique = new Set(ids)
    expect(unique.size).toBe(3)
  })

  it('toast sem duration usa 5000ms como padrão', () => {
    const { result } = renderHook(() => useToast())

    act(() => {
      result.current.toast({ title: 'Padrão' })
    })

    expect(result.current.toasts[0].duration).toBe(5000)
  })
})
