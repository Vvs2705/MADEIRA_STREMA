"""Service de frete — cálculo via Melhor Envio API e seleção de opção para pedido.

Responsabilidades:
- Calcular opções de frete para um CEP + peso via MelhorEnvioClient.
- Cache em memória com TTL de 1 hora para evitar chamadas repetidas.
- Persistir frete selecionado para um pedido via FreightRepository.
- Lançar exceções de domínio (nunca HTTPException).
"""

import logging
import time
from dataclasses import dataclass
from typing import Dict, List, Optional, Protocol, Tuple

from app.domain.entities.freight import Freight
from app.domain.repositories.freight_repository import FreightRepository
from app.domain.value_objects.money import Money
from app.domain.exceptions.freight_exceptions import FreightCalculationError

logger = logging.getLogger(__name__)

# TTL do cache de cotações de frete em segundos (1 hora).
_CACHE_TTL_SECONDS = 3600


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

    A implementação concreta fica em infrastructure/external/melhor_envio_adapter.py.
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


# Cache entry: (resultado, timestamp de inserção)
_CacheKey = Tuple[str, float]  # (cep_destino, weight_kg)
_CacheEntry = Tuple[List[ShippingOption], float]  # (options, inserted_at)


class FreightService:
    """Calcula frete e persiste opção selecionada para um pedido.

    Args:
        melhor_envio_client: Implementação (real ou mock) do cliente.
        freight_repo: Repositório de fretes para persistência.
        cep_origem: CEP de origem da madeireira (fixo por configuração).
        cache_ttl_seconds: TTL do cache de cotações em segundos.
    """

    def __init__(
        self,
        melhor_envio_client: MelhorEnvioClient,
        freight_repo: FreightRepository,
        cep_origem: str = "01310100",  # Padrão Strema — sobrescrito via settings
        cache_ttl_seconds: int = _CACHE_TTL_SECONDS,
    ) -> None:
        self._client = melhor_envio_client
        self._repo = freight_repo
        self._cep_origem = cep_origem
        self._cache_ttl = cache_ttl_seconds
        # _cache: dict de (cep_destino, weight_kg) → (List[ShippingOption], timestamp)
        self._cache: Dict[_CacheKey, _CacheEntry] = {}

    def _cache_key(self, cep_destino: str, weight_kg: float) -> _CacheKey:
        return (cep_destino, round(weight_kg, 3))

    def _get_cached(
        self, cep_destino: str, weight_kg: float
    ) -> Optional[List[ShippingOption]]:
        """Retorna resultado do cache se ainda válido, ou None."""
        key = self._cache_key(cep_destino, weight_kg)
        entry = self._cache.get(key)
        if entry is None:
            return None
        options, inserted_at = entry
        if time.monotonic() - inserted_at > self._cache_ttl:
            del self._cache[key]
            logger.debug("freight_cache_expired", extra={"key": key})
            return None
        logger.debug("freight_cache_hit", extra={"key": key})
        return options

    def _set_cache(
        self, cep_destino: str, weight_kg: float, options: List[ShippingOption]
    ) -> None:
        key = self._cache_key(cep_destino, weight_kg)
        self._cache[key] = (options, time.monotonic())

    async def get_shipping_options(
        self,
        cep_destino: str,
        weight_kg: float,
    ) -> List[ShippingOption]:
        """Retorna todas as opções de frete disponíveis.

        Resultados são cacheados por TTL para evitar chamadas repetidas
        à API do Melhor Envio para a mesma combinação (CEP, peso).

        Args:
            cep_destino: CEP do cliente (8 dígitos).
            weight_kg: Peso total da carga em kg.

        Returns:
            Lista de opções de frete ordenada pelo preço (menor primeiro).

        Raises:
            FreightCalculationError: Se a API retornar erro ou não houver opções.
        """
        cached = self._get_cached(cep_destino, weight_kg)
        if cached is not None:
            return cached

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

        self._set_cache(cep_destino, weight_kg, options)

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

    async def select_shipping(
        self,
        order_id: str,
        shipping_option: ShippingOption,
    ) -> Freight:
        """Registra a opção de frete selecionada para um pedido.

        Cria um Freight persistido com status QUOTED vinculado ao pedido.

        Args:
            order_id: UUID do pedido.
            shipping_option: Opção de frete escolhida pelo cliente.

        Returns:
            Entidade Freight persistida com status QUOTED.
        """
        # Verificar se já existe frete para o pedido
        existing = await self._repo.find_by_order_id(order_id)
        if existing is not None:
            from app.domain.exceptions.freight_exceptions import FreightAlreadyExistsError
            raise FreightAlreadyExistsError(order_id)

        logger.info(
            "selecting_shipping",
            extra={
                "order_id": order_id,
                "melhor_envio_service_id": shipping_option.melhor_envio_service_id,
                "carrier": shipping_option.carrier_name,
            },
        )

        freight = Freight.create(
            order_id=order_id,
            melhor_envio_id=shipping_option.melhor_envio_service_id,
            valor_cents=shipping_option.price.amount_cents,
            transportadora=f"{shipping_option.carrier_name} – {shipping_option.service_name}",
            prazo_dias=shipping_option.delivery_days,
        )

        persisted = await self._repo.create(freight)

        logger.info(
            "shipping_selected",
            extra={
                "freight_id": persisted.id,
                "order_id": order_id,
                "valor_cents": persisted.valor.amount_cents,
            },
        )
        return persisted
