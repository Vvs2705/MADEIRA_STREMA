'use client'

import { useRouter } from 'next/navigation'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { QuotationForm } from '@/components/quotation-form'
import { useQuotation } from '@/hooks/use-quotation'
import { useNotifications, notify } from '@/components/notifications'
import { type QuotationFormData } from '@/lib/validators'

export default function QuotationPage() {
  const { isLoading, error, createQuotation } = useQuotation()
  const { toast } = useNotifications()
  const router = useRouter()

  async function handleSubmit(data: QuotationFormData) {
    try {
      const quotation = await createQuotation(data)

      const valorFormatado = quotation.total.toLocaleString('pt-BR', {
        style: 'currency',
        currency: 'BRL',
      })
      toast(notify.quotationCreated(quotation.id, valorFormatado))

      // Redireciona para confirmação/checkout com o ID da cotação
      router.push(`/quotation/${quotation.id}`)
    } catch {
      // Erro já tratado pelo hook use-quotation e exibido no form
      // Toast adicional para visibilidade imediata
      toast(notify.operationError())
    }
  }

  return (
    <div className="mx-auto max-w-lg px-4 py-12">
      <Card>
        <CardHeader>
          <CardTitle>Nova Cotação</CardTitle>
          <CardDescription>
            Informe o produto, quantidade e CEP para receber o preço e prazo de
            entrega.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <QuotationForm
            onSubmit={handleSubmit}
            isLoading={isLoading}
            error={error}
          />
        </CardContent>
      </Card>
    </div>
  )
}
