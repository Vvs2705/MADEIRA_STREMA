"""Adapter concreto para a API do Melhor Envio v2.

Implementa o protocolo MelhorEnvioClient definido em
application/services/freight_service.py. Nunca deve ser importado
diretamente pela camada de domínio ou de aplicação — apenas via
injeção de dependência do FastAPI.

Referência: https://docs.melhorenvio.com.br/reference/calculo-de-fretes-por-CEP
"""

import logging
from typing import Any, Dict, List

import httpx

from app.core.config import settings

logger = logging.getLogger(__name__)

_CALCULATE_ENDPOINT = "/shipment/calculate"

# Dimensões padrão de paletes em cm (embalagem genérica para cálculo).
# Melhor Envio exige ao menos um produto com dimensões na requisição.
_DEFAULT_HEIGHT_CM = 15
_DEFAULT_WIDTH_CM = 120
_DEFAULT_LENGTH_CM = 100


class MelhorEnvioAdapter:
    """Implementação concreta do protocolo MelhorEnvioClient.

    Usa httpx.AsyncClient para chamadas HTTP assíncronas. Em testes,
    esta classe é substituída por um mock que implementa o mesmo protocolo.

    Args:
        api_key: Bearer token da API do Melhor Envio. Padrão vem de settings.
        base_url: URL base da API. Padrão vem de settings.
        timeout_seconds: Timeout das chamadas HTTP em segundos.
    """

    def __init__(
        self,
        api_key: str | None = None,
        base_url: str | None = None,
        timeout_seconds: float = 10.0,
    ) -> None:
        self._api_key = api_key or settings.MELHOR_ENVIO_API_KEY
        self._base_url = (base_url or settings.MELHOR_ENVIO_BASE_URL).rstrip("/")
        self._timeout = timeout_seconds

    def _build_headers(self) -> Dict[str, str]:
        return {
            "Authorization": f"Bearer {self._api_key}",
            "Content-Type": "application/json",
            "Accept": "application/json",
            "User-Agent": "Strema/1.0 (contato@strema.com.br)",
        }

    def _build_payload(
        self,
        cep_origem: str,
        cep_destino: str,
        weight_kg: float,
    ) -> Dict[str, Any]:
        """Monta payload no formato esperado pela API do Melhor Envio."""
        return {
            "from": {"postal_code": cep_origem},
            "to": {"postal_code": cep_destino},
            "products": [
                {
                    "id": "palete",
                    "width": _DEFAULT_WIDTH_CM,
                    "height": _DEFAULT_HEIGHT_CM,
                    "length": _DEFAULT_LENGTH_CM,
                    "weight": weight_kg,
                    "insurance_value": 0,
                    "quantity": 1,
                }
            ],
            "options": {
                "receipt": False,
                "own_hand": False,
            },
        }

    async def calculate_shipping(
        self,
        cep_origem: str,
        cep_destino: str,
        weight_kg: float,
    ) -> List[dict]:
        """Chama a API do Melhor Envio e retorna lista de opções raw.

        Args:
            cep_origem: CEP do remetente (8 dígitos, sem hífen).
            cep_destino: CEP do destinatário (8 dígitos, sem hífen).
            weight_kg: Peso total da carga em kg.

        Returns:
            Lista de dicts com opções de frete retornadas pela API.
            Cada item pode conter um campo 'error' se a transportadora
            não atender o CEP — o caller deve filtrar esses casos.

        Raises:
            httpx.HTTPStatusError: Resposta HTTP 4xx ou 5xx.
            httpx.RequestError: Falha de rede ou timeout.
        """
        payload = self._build_payload(cep_origem, cep_destino, weight_kg)

        logger.info(
            "melhor_envio_calculate_request",
            extra={
                "cep_origem": cep_origem[:5],
                "cep_destino_prefix": cep_destino[:5],
                "weight_kg": weight_kg,
            },
        )

        async with httpx.AsyncClient(timeout=self._timeout) as client:
            response = await client.post(
                f"{self._base_url}{_CALCULATE_ENDPOINT}",
                json=payload,
                headers=self._build_headers(),
            )

        response.raise_for_status()
        data: List[dict] = response.json()

        logger.info(
            "melhor_envio_calculate_response",
            extra={"option_count": len(data)},
        )
        return data
