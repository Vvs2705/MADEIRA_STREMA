"""Service de frete — cálculo via Melhor Envio API (abstração).

Responsabilidades:
- Calcular opções de frete para um CEP + peso.
- Retornar opções estruturadas (ShippingOption).
- Em desenvolvimento: retorna dados mockados para não depender da API externa.

Em produção, o adapter concreto (infrastructure/external/melhor_envio_adapter.py)
implementa a chamada HTTP real. Este service opera sobre a interface.
"""

import logging
from dataclasses import dataclass
from typing import List, Protocol

from app.domain.value_objects.money import Money
from app.domain.exceptions.freight_exceptions import FreightCalculationError

logger = logging.getLogger(__name__)


@dataclass(frozen=True)
class ShippingOption:
    """Opção de envio retornada pelo cálculo de frete."""

    carrier_name: str
    service_name: str
    price: Money
    delivery_days: int
    melhor_envio_service_id: str


class MelhorEnvioClient(Protocol):
    """Protocolo para o cliente da API do Melhor Envio.

    A implementação concreta fica em infrastructure/external/.
    O mock de testes implementa este mesmo protocolo.
    """

    async def calculate_shipping(
        self,
        cep_origem: str,
        cep_destino: str,
        weight_kg: float,
    ) -> List[dict]:
        """Chama API do Melhor Envio e retorna lista de opções raw."""
        ...


class FreightService:
    """Calcula frete usando a API do Melhor Envio via client injetado.

    Args:
        melhor_envio_client: Implementação (real ou mock) do cliente.
        cep_origem: CEP de origem da madeireira (fixo por configuração).
    """

    def __init__(
        self,
        melhor_envio_client: MelhorEnvioClient,
        cep_origem: str = "01310100",  # Padrão Strema — sobrescrito via settings
    ) -> None:
        self._client = melhor_envio_client
        self._cep_origem = cep_origem

    async def get_shipping_options(
        self,
        cep_destino: str,
        weight_kg: float,
    ) -> List[ShippingOption]:
        """Retorna todas as opções de frete disponíveis.

        Args:
            cep_destino: CEP do cliente (8 dígitos).
            weight_kg: Peso total da carga em kg.

        Returns:
            Lista de opções de frete ordenada pelo preço.

        Raises:
            FreightCalculationError: Se a API retornar erro ou não houver opções.
        """
        logger.info(
            "calculating_freight",
            extra={
                "cep_destino_prefix": cep_destino[:5],
                "weight_kg": weight_kg,
            },
        )

        try:
            raw_options = await self._client.calculate_shipping(
                cep_origem=self._cep_origem,
                cep_destino=cep_destino,
                weight_kg=weight_kg,
            )
        except Exception as exc:
            logger.error(
                "freight_api_error",
                extra={"error": str(exc)},
            )
            raise FreightCalculationError(
                f"Falha ao comunicar com Melhor Envio: {exc}"
            )

        if not raw_options:
            raise FreightCalculationError(
                f"Nenhuma opção de frete disponível para CEP '{cep_destino}'."
            )

        options = [
            ShippingOption(
                carrier_name=opt["carrier"]["name"],
                service_name=opt["name"],
                price=Money.from_float(float(opt["price"])),
                delivery_days=int(opt["delivery_time"]),
                melhor_envio_service_id=str(opt["id"]),
            )
            for opt in raw_options
            if not opt.get("error")
        ]

        if not options:
            raise FreightCalculationError(
                "Todas as opções retornaram erros. Tente novamente mais tarde."
            )

        options.sort(key=lambda o: o.price.amount_cents)

        logger.info(
            "freight_options_retrieved",
            extra={"count": len(options)},
        )
        return options

    async def get_cheapest_option(
        self, cep_destino: str, weight_kg: float
    ) -> ShippingOption:
        """Retorna apenas a opção mais barata.

        Raises:
            FreightCalculationError: Se não houver opções.
        """
        options = await self.get_shipping_options(cep_destino, weight_kg)
        return min(options, key=lambda o: o.price.amount_cents)
