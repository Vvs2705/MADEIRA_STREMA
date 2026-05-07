import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, act } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { NotificationsProvider, useNotifications, notify } from '../notifications'

// ─── Helper: componente de teste que acessa o contexto ───────────────────────

function TestConsumer({ onMount }: { onMount?: (api: ReturnType<typeof useNotifications>) => void }) {
  const api = useNotifications()

  // Expõe a API para o teste sem disparar via click (evita problemas de act)
  if (onMount) {
    onMount(api)
  }

  return (
    <div>
      <button
        type="button"
        onClick={() => api.success('Cotação criada', 'Cotacao #abc12345')}
      >
        success
      </button>
      <button
        type="button"
        onClick={() => api.error('Erro na operacao', 'Tente novamente')}
      >
        error
      </button>
      <button
        type="button"
        onClick={() => api.info('Entrega atualizada', 'XY123456789BR')}
      >
        info
      </button>
      <button
        type="button"
        onClick={() => api.dismissAll()}
      >
        dismiss-all
      </button>
    </div>
  )
}

function renderWithProvider(ui?: React.ReactNode) {
  return render(
    <NotificationsProvider>
      <TestConsumer />
      {ui}
    </NotificationsProvider>
  )
}

// ─── Testes ───────────────────────────────────────────────────────────────────

describe('NotificationsProvider', () => {
  it('renderiza children sem toasts inicialmente', () => {
    renderWithProvider()
    // Nenhuma notificação deve aparecer
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('exibe toast de sucesso ao clicar em success', async () => {
    const user = userEvent.setup()
    renderWithProvider()

    await user.click(screen.getByText('success'))

    expect(screen.getByRole('alert')).toBeInTheDocument()
    expect(screen.getByText('Cotação criada')).toBeInTheDocument()
    expect(screen.getByText('Cotacao #abc12345')).toBeInTheDocument()
  })

  it('exibe toast de erro ao clicar em error', async () => {
    const user = userEvent.setup()
    renderWithProvider()

    await user.click(screen.getByText('error'))

    expect(screen.getByRole('alert')).toBeInTheDocument()
    expect(screen.getByText('Erro na operacao')).toBeInTheDocument()
  })

  it('exibe toast de info ao clicar em info', async () => {
    const user = userEvent.setup()
    renderWithProvider()

    await user.click(screen.getByText('info'))

    expect(screen.getByRole('alert')).toBeInTheDocument()
    expect(screen.getByText('Entrega atualizada')).toBeInTheDocument()
  })

  it('remove toast ao clicar em fechar', async () => {
    const user = userEvent.setup()
    renderWithProvider()

    await user.click(screen.getByText('success'))
    expect(screen.getByRole('alert')).toBeInTheDocument()

    await user.click(screen.getByLabelText('Fechar notificação'))
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('remove todos os toasts via dismissAll', async () => {
    const user = userEvent.setup()
    renderWithProvider()

    await user.click(screen.getByText('success'))
    await user.click(screen.getByText('info'))
    expect(screen.getAllByRole('alert')).toHaveLength(2)

    await user.click(screen.getByText('dismiss-all'))
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('exibe múltiplos toasts simultaneamente', async () => {
    const user = userEvent.setup()
    renderWithProvider()

    await user.click(screen.getByText('success'))
    await user.click(screen.getByText('error'))
    await user.click(screen.getByText('info'))

    expect(screen.getAllByRole('alert')).toHaveLength(3)
  })

  it('auto-dismiss após duração configurada', async () => {
    vi.useFakeTimers()
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
    renderWithProvider()

    await user.click(screen.getByText('success'))
    expect(screen.getByRole('alert')).toBeInTheDocument()

    // Avança 5s (duração padrão)
    await act(async () => {
      vi.advanceTimersByTime(5000)
    })

    expect(screen.queryByRole('alert')).toBeNull()
    vi.useRealTimers()
  }, 15000)
})

describe('useNotifications fora do Provider', () => {
  it('lança erro quando usado sem provider', () => {
    // Suprime o console.error do React para este teste
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined)

    expect(() => {
      render(<TestConsumer />)
    }).toThrow('useNotifications deve ser usado dentro de <NotificationsProvider>')

    consoleSpy.mockRestore()
  })
})

describe('notify helpers (mensagens de domínio)', () => {
  it('quotationCreated retorna opções corretas', () => {
    const opts = notify.quotationCreated('abc12345-uuid', 'R$ 1.500,00')
    expect(opts.variant).toBe('success')
    expect(opts.title).toContain('sucesso')
    expect(opts.description).toContain('abc1234')
    expect(opts.description).toContain('R$ 1.500,00')
  })

  it('paymentProcessed retorna opções corretas', () => {
    const opts = notify.paymentProcessed('order-uuid-1234')
    expect(opts.variant).toBe('success')
    expect(opts.description).toContain('order-uui')
  })

  it('deliveryUpdated retorna opções corretas com código', () => {
    const opts = notify.deliveryUpdated('XY123456789BR')
    expect(opts.variant).toBe('info')
    expect(opts.description).toContain('XY123456789BR')
  })

  it('operationError retorna destructive com duração longa', () => {
    const opts = notify.operationError('Falha ao processar')
    expect(opts.variant).toBe('destructive')
    expect(opts.duration).toBeGreaterThanOrEqual(6000)
    expect(opts.description).toBe('Falha ao processar')
  })

  it('operationError sem detail usa mensagem padrão', () => {
    const opts = notify.operationError()
    expect(opts.description).toBeTruthy()
  })

  it('networkError retorna destructive', () => {
    const opts = notify.networkError()
    expect(opts.variant).toBe('destructive')
    expect(opts.title).toContain('conexao')
  })
})
