import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import AdminQuotationsPage from '@/app/(admin)/quotations/page'
import type { AdminQuotationListResponse, AdminQuotationSummary } from '@/lib/admin-validators'

// Mock API setup with MSW
const mockQuotations: AdminQuotationSummary[] = [
  {
    id: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
    customer_email: 'cliente@example.com',
    product_id: 'PALET-001',
    quantity: 100,
    total: 5000.0,
    status: 'PENDING',
    created_at: '2026-05-07T10:30:00Z',
  },
  {
    id: 'b2c3d4e5-f6a7-8901-bcde-f12345678901',
    customer_email: 'outro@example.com',
    product_id: 'PALET-002',
    quantity: 250,
    total: 12500.0,
    status: 'PENDING',
    created_at: '2026-05-07T09:15:00Z',
  },
]

const mockListResponse: AdminQuotationListResponse = {
  items: mockQuotations,
  total: 2,
  page: 1,
  page_size: 10,
  total_pages: 1,
}

const server = setupServer(
  // GET /api/admin/quotations
  http.get('*/api/admin/quotations', ({ request }) => {
    const url = new URL(request.url)
    const status = url.searchParams.get('status')

    // Filter by status if provided
    if (status && status !== 'ALL') {
      const filtered = mockQuotations.filter(q => q.status === status)
      return HttpResponse.json<AdminQuotationListResponse>({
        ...mockListResponse,
        items: filtered,
        total: filtered.length,
      })
    }

    return HttpResponse.json(mockListResponse)
  }),

  // POST /api/admin/quotations/{id}/approve
  http.post('*/api/admin/quotations/:id/approve', ({ params }) => {
    const quotationId = params.id as string
    const quotation = mockQuotations.find(q => q.id === quotationId)

    if (!quotation) {
      return HttpResponse.json({ detail: 'Quotation not found' }, { status: 404 })
    }

    // Update quotation status to APPROVED
    quotation.status = 'APPROVED'

    return HttpResponse.json({
      id: quotationId,
      status: 'APPROVED',
      message: 'Quotation approved successfully',
    })
  }),

  // POST /api/admin/quotations/{id}/reject
  http.post('*/api/admin/quotations/:id/reject', ({ params }) => {
    const quotationId = params.id as string
    const quotation = mockQuotations.find(q => q.id === quotationId)

    if (!quotation) {
      return HttpResponse.json({ detail: 'Quotation not found' }, { status: 404 })
    }

    // Update quotation status to REJECTED
    quotation.status = 'REJECTED'

    return HttpResponse.json({
      id: quotationId,
      status: 'REJECTED',
      message: 'Quotation rejected successfully',
    })
  })
)

describe('Admin Quotation Approval Flow', () => {
  beforeEach(() => {
    // Reset quotation statuses before each test
    mockQuotations[0].status = 'PENDING'
    mockQuotations[1].status = 'PENDING'

    // Enable request interception
    server.listen({ onUnhandledRequest: 'error' })
  })

  afterEach(() => {
    server.resetHandlers()
    server.close()
  })

  it('should list pending quotations and approve the first one', async () => {
    const user = userEvent.setup()

    // 1. Render the admin quotations page
    render(<AdminQuotationsPage />)

    // 2. Verify the page title and description render
    expect(screen.getByText('Cotações')).toBeInTheDocument()
    expect(
      screen.getByText('Gerencie e aprove as cotações dos clientes.')
    ).toBeInTheDocument()

    // 3. Wait for quotations table to load
    await waitFor(() => {
      expect(screen.queryByText('Nenhuma cotação encontrada.')).not.toBeInTheDocument()
    })

    // 4. Verify first quotation appears in the table
    expect(screen.getByText('cliente@example.com')).toBeInTheDocument()
    expect(screen.getByText('PALET-001')).toBeInTheDocument()
    expect(screen.getByText('R$ 5.000,00')).toBeInTheDocument()

    // 5. Find and click approve button for the first quotation (CheckCircle icon)
    const approveButtons = screen.getAllByRole('button', { name: 'Aprovar cotação' })
    await user.click(approveButtons[0])

    // 6. Verify confirm dialog appears
    await waitFor(() => {
      expect(
        screen.getByText('Tem certeza que deseja aprovar esta cotação?')
      ).toBeInTheDocument()
    })

    // 7. Confirm approval in dialog
    const confirmButton = screen.getByRole('button', { name: 'Aprovar' })
    await user.click(confirmButton)

    // 8. Wait for API call to complete and dialog to close
    await waitFor(() => {
      expect(
        screen.queryByText('Tem certeza que deseja aprovar esta cotação?')
      ).not.toBeInTheDocument()
    })

    // 9. Verify the quotation list is still visible
    expect(screen.getByText('cliente@example.com')).toBeInTheDocument()
  })

  it('should reject a quotation with confirmation dialog', async () => {
    const user = userEvent.setup()

    render(<AdminQuotationsPage />)

    // Wait for quotations to load
    await waitFor(() => {
      expect(screen.getByText('cliente@example.com')).toBeInTheDocument()
    })

    // Click reject button (XCircle icon) for first quotation
    const rejectButtons = screen.getAllByRole('button', { name: 'Rejeitar cotação' })
    await user.click(rejectButtons[0])

    // Verify rejection confirmation dialog
    await waitFor(() => {
      expect(
        screen.getByText(
          /Para rejeitar com um motivo detalhado, acesse a página da cotação/
        )
      ).toBeInTheDocument()
    })

    // Click confirm reject
    const confirmButton = screen.getByRole('button', { name: 'Rejeitar' })
    await user.click(confirmButton)

    // Verify dialog closes
    await waitFor(() => {
      expect(
        screen.queryByText(
          /Para rejeitar com um motivo detalhado, acesse a página da cotação/
        )
      ).not.toBeInTheDocument()
    })

    expect(screen.getByText('cliente@example.com')).toBeInTheDocument()
  })

  it('should filter quotations by status', async () => {
    const user = userEvent.setup()

    render(<AdminQuotationsPage />)

    // Wait for initial load
    await waitFor(() => {
      expect(screen.getByText('cliente@example.com')).toBeInTheDocument()
    })

    // Change status filter to APPROVED
    const statusSelect = screen.getByRole('combobox', {
      name: 'Filtrar por status',
    })
    await user.click(statusSelect)

    const approvedOption = screen.getByRole('option', { name: 'Aprovada' })
    await user.click(approvedOption)

    // Wait for filter to apply
    await waitFor(() => {
      expect(screen.queryByText('Nenhuma cotação encontrada.')).toBeInTheDocument()
    })
  })

  it('should search quotations by customer email', async () => {
    const user = userEvent.setup()

    render(<AdminQuotationsPage />)

    // Wait for initial load
    await waitFor(() => {
      expect(screen.getByText('cliente@example.com')).toBeInTheDocument()
    })

    // Type in search field
    const searchInput = screen.getByRole('textbox', {
      name: 'Buscar cotações por e-mail',
    })
    await user.clear(searchInput)
    await user.type(searchInput, 'outro@example.com')

    // Click apply button
    const applyButton = screen.getByRole('button', { name: 'Aplicar' })
    await user.click(applyButton)

    // Wait for results to update (note: with MSW mock, search filtering would happen on backend)
    await waitFor(() => {
      expect(screen.getByText('outro@example.com')).toBeInTheDocument()
    })
  })

  it('should handle empty quotation list gracefully', async () => {
    // Intercept list request to return empty results
    server.use(
      http.get('*/api/admin/quotations', () => {
        return HttpResponse.json<AdminQuotationListResponse>({
          items: [],
          total: 0,
          page: 1,
          page_size: 10,
          total_pages: 0,
        })
      })
    )

    render(<AdminQuotationsPage />)

    // Wait for empty state message
    await waitFor(() => {
      expect(screen.getByText('Nenhuma cotação encontrada.')).toBeInTheDocument()
    })
  })

  it('should handle API errors gracefully', async () => {
    server.use(
      http.get('*/api/admin/quotations', () => {
        return HttpResponse.json(
          { detail: 'Internal server error' },
          { status: 500 }
        )
      })
    )

    render(<AdminQuotationsPage />)

    // Wait for error message to appear
    await waitFor(() => {
      expect(
        screen.getByText('Internal server error')
      ).toBeInTheDocument()
    })
  })
})
