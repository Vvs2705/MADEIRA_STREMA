"""Service de cotação — orquestra criação, consulta e aprovação de cotações.

Responsabilidades:
- Coordenar PricingService + FreightService para compor valor_total.
- Persistir via QuotationRepository.
- Lançar exceções de domínio (nunca HTTPException).
"""

import logging
from typing import List, Optional

from app.domain.entities.quotation import Quotation, QuotationStatus
from app.domain.repositories.quotation_repository import QuotationRepository
from app.domain.exceptions.quotation_exceptions import (
    QuotationNotFoundError,
    QuotationExpiredError,
)
from app.domain.value_objects.money import Money
from app.application.services.pricing_service import PricingService

logger = logging.getLogger(__name__)


class QuotationService:
    """Orquestra operações sobre cotações.

    Args:
        quotation_repo: Implementação concreta do repositório.
        pricing_service: Serviço de precificação por volume.
    """

    def __init__(
        self,
        quotation_repo: QuotationRepository,
        pricing_service: PricingService,
    ) -> None:
        self._repo = quotation_repo
        self._pricing = pricing_service

    async def create_quotation(
        self,
        customer_id: str,
        product_id: str,
        quantity: int,
        cep: str,
        valor_frete_cents: int,
    ) -> Quotation:
        """Cria nova cotação calculando o valor do produto.

        Args:
            customer_id: ID do cliente.
            product_id: ID do produto.
            quantity: Quantidade solicitada.
            cep: CEP de destino (8 dígitos).
            valor_frete_cents: Frete pré-calculado em centavos.

        Returns:
            Cotação criada com status PENDING.

        Raises:
            ValueError: Se quantity <= 0 ou cep inválido.
        """
        logger.info(
            "creating_quotation",
            extra={
                "customer_id": customer_id,
                "product_id": product_id,
                "quantity": quantity,
                # Nunca logar cep completo (contém dados de localização)
                "cep_prefix": cep[:5] if len(cep) >= 5 else "?",
            },
        )

        valor_produto: Money = self._pricing.calculate_total(quantity)

        quotation = Quotation.create(
            customer_id=customer_id,
            product_id=product_id,
            quantity=quantity,
            cep=cep,
            valor_produto_cents=valor_produto.amount_cents,
            valor_frete_cents=valor_frete_cents,
        )

        persisted = await self._repo.create(quotation)

        logger.info(
            "quotation_created",
            extra={"quotation_id": persisted.id, "status": persisted.status.value},
        )
        return persisted

    async def get_quotation(self, quotation_id: str) -> Quotation:
        """Busca cotação por ID.

        Raises:
            QuotationNotFoundError: Se não existir.
        """
        quotation = await self._repo.find_by_id(quotation_id)
        if quotation is None:
            raise QuotationNotFoundError(quotation_id)
        return quotation

    async def list_quotations(
        self,
        customer_id: str,
        status: Optional[QuotationStatus] = None,
        limit: int = 20,
        offset: int = 0,
    ) -> List[Quotation]:
        """Lista cotações de um cliente com paginação opcional por status."""
        return await self._repo.list_by_customer(
            customer_id=customer_id,
            status=status,
            limit=limit,
            offset=offset,
        )

    async def approve_quotation(self, quotation_id: str, admin_id: str) -> Quotation:
        """Admin aprova cotação PENDING.

        Args:
            quotation_id: ID da cotação.
            admin_id: ID do admin executor (para log de auditoria).

        Returns:
            Cotação com status APPROVED.

        Raises:
            QuotationNotFoundError: Se não existir.
            QuotationExpiredError: Se cotação expirou.
            ValueError: Se cotação não está PENDING.
        """
        quotation = await self.get_quotation(quotation_id)

        logger.info(
            "approving_quotation",
            extra={"quotation_id": quotation_id, "admin_id": admin_id},
        )

        quotation.approve()  # levanta exceção se inválido
        updated = await self._repo.update(quotation)

        logger.info(
            "quotation_approved",
            extra={"quotation_id": updated.id, "admin_id": admin_id},
        )
        return updated

    async def reject_quotation(
        self, quotation_id: str, admin_id: str
    ) -> Quotation:
        """Admin rejeita cotação PENDING.

        Raises:
            QuotationNotFoundError: Se não existir.
            QuotationExpiredError: Se cotação expirou.
            ValueError: Se cotação não está PENDING.
        """
        quotation = await self.get_quotation(quotation_id)

        logger.info(
            "rejecting_quotation",
            extra={"quotation_id": quotation_id, "admin_id": admin_id},
        )

        quotation.reject()
        updated = await self._repo.update(quotation)

        logger.info(
            "quotation_rejected",
            extra={"quotation_id": updated.id, "admin_id": admin_id},
        )
        return updated

    async def expire_overdue_quotations(self) -> int:
        """Marca como EXPIRED todas as cotações PENDING vencidas.

        Destinado a ser chamado por job schedulado (cron).

        Returns:
            Número de cotações marcadas como expiradas.
        """
        overdue = await self._repo.list_pending_expired()
        count = 0
        for q in overdue:
            q.expire()
            await self._repo.update(q)
            count += 1

        if count:
            logger.info("quotations_expired_batch", extra={"count": count})
        return count
