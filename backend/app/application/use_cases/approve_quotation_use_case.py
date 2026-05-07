"""Use Case: Aprovar Cotação (admin action).

Fluxo:
    1. Admin informa quotation_id + admin_id.
    2. Valida que cotação existe e está PENDING.
    3. Chama quotation.approve() no domínio.
    4. Persiste e retorna QuotationResponse.

Input:  quotation_id (str), ApproveQuotationRequest
Output: QuotationResponse
"""

import logging

from app.application.dtos.quotation_dtos import ApproveQuotationRequest, QuotationResponse
from app.application.services.quotation_service import QuotationService

logger = logging.getLogger(__name__)


class ApproveQuotationUseCase:
    """Aprova cotação PENDING.

    Args:
        quotation_service: Service de cotações.
    """

    def __init__(self, quotation_service: QuotationService) -> None:
        self._service = quotation_service

    async def execute(
        self,
        quotation_id: str,
        request: ApproveQuotationRequest,
    ) -> QuotationResponse:
        """Executa aprovação de cotação.

        Args:
            quotation_id: ID da cotação a aprovar.
            request: DTO com admin_id para auditoria.

        Returns:
            QuotationResponse com status APPROVED.

        Raises:
            QuotationNotFoundError: Se cotação não existir.
            QuotationExpiredError: Se cotação expirou.
            ValueError: Se cotação não está PENDING.
        """
        logger.info(
            "use_case_approve_quotation",
            extra={"quotation_id": quotation_id, "admin_id": request.admin_id},
        )

        quotation = await self._service.approve_quotation(
            quotation_id=quotation_id,
            admin_id=request.admin_id,
        )
        return QuotationResponse.from_entity(quotation)
