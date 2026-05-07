import { describe, it, expect, vi, beforeEach, type MockedFunction } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { PaymentForm } from '../payment-form'
import { post } from '@/lib/api-client'

// ---- Stripe mock ----

const mockConfirmCardPayment = vi.fn()
const mockGetElement = vi.fn()

vi.mock('@stripe/react-stripe-js', () => ({
  useStripe: () => ({
    confirmCardPayment: mockConfirmCardPayment,
  }),
  useElements: () => ({
    getElement: mockGetElement,
  }),
  CardElement: ({ options: _options }: { options: unknown }) => (
    <div data-testid="card-element" aria-label="Dados do cartão de crédito" />
  ),
}))

// ---- API mock ----

vi.mock('@/lib/api-client', () => ({
  post: vi.fn(),
}))

// ---- Router mock ----

const mockPush = vi.fn()
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: mockPush }),
}))

// ---- UI mocks ----

vi.mock('@/components/ui/button', () => ({
  Button: ({
    children,
    disabled,
    ...props
  }: React.ButtonHTMLAttributes<HTMLButtonElement>) => (
    <button disabled={disabled} {...props}>
      {children}
    </button>
  ),
}))

vi.mock('@/components/ui/card', () => ({
  Card: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  CardContent: ({ children }: { children: React.ReactNode }) => (
    <div>{children}</div>
  ),
  CardHeader: ({ children }: { children: React.ReactNode }) => (
    <div>{children}</div>
  ),
  CardTitle: ({ children }: { children: React.ReactNode }) => (
    <div>{children}</div>
  ),
}))

vi.mock('@/components/ui/alert', () => ({
  Alert: ({
    children,
    ...props
  }: React.HTMLAttributes<HTMLDivElement>) => <div {...props}>{children}</div>,
  AlertDescription: ({ children }: { children: React.ReactNode }) => (
    <span>{children}</span>
  ),
}))

// ---- Helpers ----

const ORDER_ID = 'order-123'
const TOTAL = 1500
const CLIENT_SECRET = 'pi_test_secret_abc'
const PAYMENT_INTENT_ID = 'pi_test_abc'

const mockedPost = post as MockedFunction<typeof post>

function renderForm() {
  return render(<PaymentForm orderId={ORDER_ID} total={TOTAL} />)
}

// ---- Tests ----

describe('PaymentForm', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockGetElement.mockReturnValue({ /* opaque Stripe element */ })
  })

  it('renders card element and submit button', () => {
    renderForm()

    expect(screen.getByTestId('card-element')).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: /pagar/i })
    ).toBeInTheDocument()
  })

  it('formats total in BRL on the submit button', () => {
    renderForm()

    expect(
      screen.getByRole('button', { name: /1\.500,00/i })
    ).toBeInTheDocument()
  })

  it('shows no error message initially', () => {
    renderForm()

    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('calls payment-intent, confirmCardPayment, confirm-payment and redirects on success', async () => {
    const user = userEvent.setup()

    mockedPost
      .mockResolvedValueOnce({ client_secret: CLIENT_SECRET })
      .mockResolvedValueOnce(undefined)

    mockConfirmCardPayment.mockResolvedValue({
      paymentIntent: { id: PAYMENT_INTENT_ID, status: 'succeeded' },
      error: null,
    })

    renderForm()
    await user.click(screen.getByRole('button', { name: /pagar/i }))

    await waitFor(() => {
      expect(mockedPost).toHaveBeenNthCalledWith(
        1,
        `/api/orders/${ORDER_ID}/payment-intent`
      )
    })

    expect(mockConfirmCardPayment).toHaveBeenCalledWith(CLIENT_SECRET, {
      payment_method: { card: mockGetElement.mock.results[0].value },
    })

    await waitFor(() => {
      expect(mockedPost).toHaveBeenNthCalledWith(
        2,
        `/api/orders/${ORDER_ID}/confirm-payment`,
        { payment_id: PAYMENT_INTENT_ID }
      )
    })

    expect(mockPush).toHaveBeenCalledWith(
      `/orders/${ORDER_ID}?payment=success`
    )
  })

  it('shows Stripe error message on card decline', async () => {
    const user = userEvent.setup()

    mockedPost.mockResolvedValueOnce({ client_secret: CLIENT_SECRET })
    mockConfirmCardPayment.mockResolvedValue({
      error: { message: 'Seu cartão foi recusado.' },
      paymentIntent: null,
    })

    renderForm()
    await user.click(screen.getByRole('button', { name: /pagar/i }))

    await waitFor(() => {
      expect(screen.getByRole('alert')).toBeInTheDocument()
      expect(
        screen.getByText('Seu cartão foi recusado.')
      ).toBeInTheDocument()
    })

    expect(mockPush).not.toHaveBeenCalled()
  })

  it('shows generic error when paymentIntent status is not succeeded', async () => {
    const user = userEvent.setup()

    mockedPost.mockResolvedValueOnce({ client_secret: CLIENT_SECRET })
    mockConfirmCardPayment.mockResolvedValue({
      error: null,
      paymentIntent: { id: PAYMENT_INTENT_ID, status: 'requires_action' },
    })

    renderForm()
    await user.click(screen.getByRole('button', { name: /pagar/i }))

    await waitFor(() => {
      expect(
        screen.getByText(/pagamento não confirmado/i)
      ).toBeInTheDocument()
    })
  })

  it('shows server error when payment-intent fetch fails', async () => {
    const user = userEvent.setup()

    mockedPost.mockRejectedValueOnce(new Error('Network error'))

    renderForm()
    await user.click(screen.getByRole('button', { name: /pagar/i }))

    await waitFor(() => {
      expect(
        screen.getByText(/falha na comunicação com o servidor/i)
      ).toBeInTheDocument()
    })

    expect(mockPush).not.toHaveBeenCalled()
  })

  it('shows loading state while processing', async () => {
    const user = userEvent.setup()

    // Never resolves during the test
    mockedPost.mockReturnValue(new Promise(() => {}))

    renderForm()
    await user.click(screen.getByRole('button', { name: /pagar/i }))

    expect(
      screen.getByRole('button', { name: /processando/i })
    ).toBeDisabled()
  })
})
