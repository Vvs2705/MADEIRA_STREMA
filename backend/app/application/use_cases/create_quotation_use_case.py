"""Use Case: Criar Cotação.

Fluxo:
    1. Valida DTO de entrada.
    2. Calcula frete via FreightService (opção mais barata).
    3. Delega criação ao QuotationService (que calcula preço do produto).
    4. Retorna QuotationResponse.

Input:  CreateQuotationRequest
Output: QuotationResponse
"""

import logging

from app.application.dtos.quotation_dtos import CreateQuotationRequest, QuotationResponse
from app.application.services.quotation_service import QuotationService
from app.application.services.freight_service import FreightService

logger = logging.getLogger(__name__)

# Peso médio por unidade de palete em kg (configurável futuramente)
_WEIGHT_PER_UNIT_KG: float = 25.0


class CreateQuotationUseCase:
    """Orquestra cálculo de frete + criação da cotação.

    Args:
        quotation_service: Service de cotações.
        freight_service: Service de cálculo de frete.
    """

    def __init__(
        self,
        quotation_service: QuotationService,
        freight_service: FreightService,
    ) -> None:
        self._quotation_service = quotation_service
        self._freight_service = freight_service

    async def execute(self, request: CreateQuotationRequest) -> QuotationResponse:
        """Executa criação de cotação com cálculo de frete.

        Args:
            request: DTO de entrada já validado pelo Pydantic.

        Returns:
            QuotationResponse com todos os valores calculados.

        Raises:
            FreightCalculationError: Se API do frete indisponível.
            ValueError: Se dados inválidos.
        """
        logger.info(
            "use_case_create_quotation",
            extra={
                "product_id": request.product_id,
                "quantity": request.quantity,
                "cep_prefix": request.cep[:5],
            },
        )

        # Calcula peso total para estimativa de frete
        weight_kg = request.quantity * _WEIGHT_PER_UNIT_KG

        # Obtém opção mais barata de frete
        cheapest_freight = await self._freight_service.get_cheapest_option(
            cep_destino=request.cep,
            weight_kg=weight_kg,
        )

        # Cria cotação com frete calculado
        quotation = await self._quotation_service.create_quotation(
            customer_id=request.customer_id,
            product_id=request.product_id,
            quantity=request.quantity,
            cep=request.cep,
            valor_frete_cents=cheapest_freight.price.amount_cents,
        )

        return QuotationResponse.from_entity(quotation)
