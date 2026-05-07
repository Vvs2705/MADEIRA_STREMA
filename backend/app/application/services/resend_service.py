"""ResendService — ponto de entrada para todos os emails transacionais.

Responsabilidades:
- Enviar email quando cotação é criada (notifica cliente que cotação está em análise).
- Enviar email quando cotação é aprovada (notifica cliente com prazo de entrega).
- Enviar email quando pagamento é confirmado (recibo de pagamento).
- Enviar email quando pedido é enviado (rastreamento e previsão de entrega).
- Nunca lançar HTTPException — apenas logging de erros ou exceções de domínio.

Desacoplamento do SDK Resend:
    ResendClient é um Protocol. O adapter concreto (ResendAdapter) e mocks de
    teste satisfazem o mesmo contrato sem herdar desta classe. A injeção ocorre
    via __init__, respeitando Clean Architecture (infra não vaza no application).

Template IDs são constantes desta camada; o adapter concreto os repassa
ao Resend SDK. Nunca hardcoded dentro dos métodos de negócio.
"""

import logging
from datetime import datetime
from typing import Any, Dict, Protocol

from app.domain.entities.freight import Freight
from app.domain.entities.order import Order
from app.domain.entities.payment import Payment
from app.domain.entities.quotation import Quotation

logger = logging.getLogger(__name__)


# ---------------------------------------------------------------------------
# Constantes de template — IDs configurados no painel do Resend
# ---------------------------------------------------------------------------

QUOTATION_CREATED_TEMPLATE_ID = "tmpl_quotation_created"
QUOTATION_APPROVED_TEMPLATE_ID = "tmpl_quotation_approved"
PAYMENT_CONFIRMED_TEMPLATE_ID = "tmpl_payment_confirmed"
ORDER_SHIPPED_TEMPLATE_ID = "tmpl_order_shipped"


# ---------------------------------------------------------------------------
# Protocolo (interface) para o cliente Resend — testável via mock
# ---------------------------------------------------------------------------


class ResendClient(Protocol):
    """Contrato que o ResendAdapter concreto e os mocks de teste devem satisfazer.

    O método send_email encapsula o envio via API do Resend, isolando o
    service de qualquer detalhe do SDK externo.
    """

    async def send_email(
        self,
        to: str,
        template: str,
        context: Dict[str, Any],
    ) -> Dict[str, Any]:
        """Envia um email transacional via Resend.

        Args:
            to: Endereço de email do destinatário.
            template: ID do template configurado no painel do Resend.
            context: Variáveis de substituição no template.

        Returns:
            Resposta da API do Resend (ex: {"id": "email_xxx", "status": "ok"}).

        Raises:
            Exception: Qualquer falha de rede ou API — tratada pelo ResendService.
        """
        ...


# ---------------------------------------------------------------------------
# ResendService
# ---------------------------------------------------------------------------


class ResendService:
    """Orquestra envios de email transacional alinhados com o domínio do Strema.

    Cada método corresponde a um evento de negócio relevante para o cliente:
    criação de cotação, aprovação de cotação, confirmação de pagamento e envio
    do pedido. Erros são logados sem relançar exceções HTTP.

    Args:
        resend_client: Adapter Resend (real ou mock de teste).

    Example::

        service = ResendService(resend_client=ResendAdapter(api_key=settings.RESEND_API_KEY))
        await service.send_quotation_created(quotation, "cliente@empresa.com")
    """

    def __init__(self, resend_client: ResendClient) -> None:
        self._client = resend_client

    # ------------------------------------------------------------------
    # send_quotation_created
    # ------------------------------------------------------------------

    async def send_quotation_created(
        self,
        quotation: Quotation,
        customer_email: str,
    ) -> Dict[str, Any]:
        """Notifica o cliente que sua cotação foi recebida e está em análise.

        Enviado imediatamente após CreateQuotationUseCase persistir a cotação.
        Inclui o valor total para o cliente acompanhar a proposta.

        Args:
            quotation: Entidade Quotation recém-criada (status PENDING).
            customer_email: Email do cliente a ser notificado.

        Returns:
            Resposta da API Resend (dict com 'id' do email enviado).
            Em caso de falha, retorna dict vazio após logar o erro.
        """
        context: Dict[str, Any] = {
            "quotation_id": quotation.id,
            "produto": quotation.product_id,
            "quantidade": quotation.quantity,
            "valor_total": str(quotation.valor_total),
        }

        logger.info(
            "resend_service.sending_quotation_created",
            extra={
                "quotation_id": quotation.id,
                "customer_email": customer_email,
            },
        )

        return await self._send(
            to=customer_email,
            template=QUOTATION_CREATED_TEMPLATE_ID,
            context=context,
            log_event="resend_service.quotation_created_sent",
            log_extra={"quotation_id": quotation.id},
        )

    # ------------------------------------------------------------------
    # send_quotation_approved
    # ------------------------------------------------------------------

    async def send_quotation_approved(
        self,
        quotation: Quotation,
        customer_email: str,
    ) -> Dict[str, Any]:
        """Notifica o cliente que sua cotação foi aprovada pelo time Strema.

        Enviado após ApproveQuotationUseCase alterar o status para APPROVED.
        Exibe prazo de entrega estimado com base nos dias de frete da cotação.

        Args:
            quotation: Entidade Quotation com status APPROVED.
            customer_email: Email do cliente a ser notificado.

        Returns:
            Resposta da API Resend (dict com 'id' do email enviado).
            Em caso de falha, retorna dict vazio após logar o erro.
        """
        # Prazo estimado: usa expires_at da cotação como referência de validade
        # O adapter pode formatar conforme necessário; passamos a data ISO.
        delivery_date = quotation.expires_at.strftime("%d/%m/%Y")

        context: Dict[str, Any] = {
            "quotation_id": quotation.id,
            "product_name": quotation.product_id,
            "delivery_date": delivery_date,
        }

        logger.info(
            "resend_service.sending_quotation_approved",
            extra={
                "quotation_id": quotation.id,
                "customer_email": customer_email,
            },
        )

        return await self._send(
            to=customer_email,
            template=QUOTATION_APPROVED_TEMPLATE_ID,
            context=context,
            log_event="resend_service.quotation_approved_sent",
            log_extra={"quotation_id": quotation.id},
        )

    # ------------------------------------------------------------------
    # send_payment_confirmed
    # ------------------------------------------------------------------

    async def send_payment_confirmed(
        self,
        payment: Payment,
        order: Order,
        customer_email: str,
    ) -> Dict[str, Any]:
        """Envia recibo de pagamento ao cliente após confirmação pelo Stripe.

        Enviado quando StripeService confirma o pagamento (via webhook
        payment_intent.succeeded ou chamada direta). Serve como comprovante.

        Args:
            payment: Entidade Payment com status COMPLETED.
            order: Entidade Order vinculada ao pagamento (para referência do pedido).
            customer_email: Email do cliente a ser notificado.

        Returns:
            Resposta da API Resend (dict com 'id' do email enviado).
            Em caso de falha, retorna dict vazio após logar o erro.
        """
        payment_date = payment.updated_at.strftime("%d/%m/%Y %H:%M")

        context: Dict[str, Any] = {
            "order_id": order.id,
            "payment_id": payment.id,
            "valor": str(payment.valor),
            "data": payment_date,
        }

        logger.info(
            "resend_service.sending_payment_confirmed",
            extra={
                "payment_id": payment.id,
                "order_id": order.id,
                "customer_email": customer_email,
            },
        )

        return await self._send(
            to=customer_email,
            template=PAYMENT_CONFIRMED_TEMPLATE_ID,
            context=context,
            log_event="resend_service.payment_confirmed_sent",
            log_extra={"payment_id": payment.id, "order_id": order.id},
        )

    # ------------------------------------------------------------------
    # send_order_shipped
    # ------------------------------------------------------------------

    async def send_order_shipped(
        self,
        order: Order,
        freight: Freight,
        customer_email: str,
    ) -> Dict[str, Any]:
        """Notifica o cliente que seu pedido foi despachado com código de rastreamento.

        Enviado após Freight.post() registrar o código de rastreamento e o
        status do pedido ser atualizado para SHIPPED. Inclui prazo estimado
        de entrega calculado a partir de hoje + prazo_dias do frete.

        Args:
            order: Entidade Order com status SHIPPED.
            freight: Entidade Freight com rastreamento preenchido (status POSTED).
            customer_email: Email do cliente a ser notificado.

        Returns:
            Resposta da API Resend (dict com 'id' do email enviado).
            Em caso de falha, retorna dict vazio após logar o erro.
        """
        # Calcula data estimada de entrega com base em prazo_dias do frete
        estimated_delivery = _compute_estimated_delivery(freight.prazo_dias)

        context: Dict[str, Any] = {
            "order_id": order.id,
            "tracking_number": freight.rastreamento or "Em processamento",
            "estimated_delivery": estimated_delivery,
        }

        logger.info(
            "resend_service.sending_order_shipped",
            extra={
                "order_id": order.id,
                "freight_id": freight.id,
                "tracking": freight.rastreamento,
                "customer_email": customer_email,
            },
        )

        return await self._send(
            to=customer_email,
            template=ORDER_SHIPPED_TEMPLATE_ID,
            context=context,
            log_event="resend_service.order_shipped_sent",
            log_extra={"order_id": order.id, "freight_id": freight.id},
        )

    # ------------------------------------------------------------------
    # Helper privado — envia e trata falhas sem propagar HTTPException
    # ------------------------------------------------------------------

    async def _send(
        self,
        to: str,
        template: str,
        context: Dict[str, Any],
        log_event: str,
        log_extra: Dict[str, Any],
    ) -> Dict[str, Any]:
        """Envia email via ResendClient com tratamento genérico de erros.

        Centraliza o try/except para que todos os métodos públicos sigam o
        mesmo comportamento: logar falha e retornar dict vazio em vez de
        propagar exceções de infraestrutura para a camada de aplicação.

        Args:
            to: Endereço do destinatário.
            template: ID do template Resend.
            context: Variáveis do template.
            log_event: Nome do evento para log de sucesso.
            log_extra: Dados extras para o log de sucesso.

        Returns:
            Resposta do Resend em caso de sucesso, ou {} em caso de falha.
        """
        try:
            result = await self._client.send_email(
                to=to,
                template=template,
                context=context,
            )
            logger.info(log_event, extra={**log_extra, "resend_email_id": result.get("id")})
            return result
        except Exception as exc:  # noqa: BLE001
            logger.error(
                "resend_service.send_failed",
                extra={
                    **log_extra,
                    "template": template,
                    "to": to,
                    "error": str(exc),
                },
                exc_info=True,
            )
            return {}


# ---------------------------------------------------------------------------
# Helpers de domínio (sem dependência externa)
# ---------------------------------------------------------------------------


def _compute_estimated_delivery(prazo_dias: int | None) -> str:
    """Calcula a data estimada de entrega formatada em pt-BR.

    Se prazo_dias não estiver disponível (frete sem SLA definido),
    retorna string indicativa para o cliente acompanhar via rastreamento.

    Args:
        prazo_dias: Prazo de entrega em dias úteis (pode ser None).

    Returns:
        Data formatada 'DD/MM/YYYY' ou 'A definir' se prazo não disponível.
    """
    if prazo_dias is None:
        return "A definir — acompanhe pelo código de rastreamento"

    from datetime import timedelta

    estimated = datetime.utcnow() + timedelta(days=prazo_dias)
    return estimated.strftime("%d/%m/%Y")
