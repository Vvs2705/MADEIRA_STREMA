"""Endpoints administrativos — gestão de quotações, pedidos, relatórios e usuários.

Segurança:
- Todos os endpoints exigem JWT admin válido via require_admin_role().
- ADMIN_MASTER tem acesso irrestrito.
- ADMIN pode aprovar/rejeitar quotações e atualizar status de pedidos.
- VENDEDOR/GERENTES têm acesso de leitura dentro de suas áreas.
- Ações sensíveis são logadas com admin_id para auditoria.

Arquitetura:
- Handlers traduzem exceções de domínio para HTTP (sem HTTPException nas camadas internas).
- Queries diretas via SQLAlchemy apenas para relatórios/analytics (sem lógica de negócio).
- Services do domínio são usados para ações que envolvem transições de estado.

Nota sobre AdminRole:
- `dependencies.AdminRole` (JWT): ADMIN_MASTER | ADMIN | VENDEDOR | GERENTE_PRODUCAO | GERENTE_LOGISTICA
- `domain.AdminRole` (entidade): SUPER_ADMIN | ADMIN | OPERATOR
- O mapeamento JWT → domínio é feito em _JWT_ROLE_TO_DOMAIN_ROLE abaixo.
"""

import logging
from datetime import datetime
from typing import Dict, List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.application.dtos.admin_dtos import (
    AdminUserResponse,
    ApproveQuotationAdminRequest,
    CreateAdminUserRequest,
    DashboardReportResponse,
    OrderAdminListResponse,
    OrderAdminResponse,
    QuotationAdminListResponse,
    QuotationAdminResponse,
    QuotationReportResponse,
    RejectQuotationAdminRequest,
    UpdateAdminUserRoleRequest,
    UpdateOrderStatusAdminRequest,
)
from app.application.dtos.quotation_dtos import QuotationResponse
from app.application.dtos.order_dtos import OrderResponse
from app.application.services.quotation_service import QuotationService
from app.application.services.order_service import OrderService
from app.application.services.pricing_service import PricingService
from app.domain.entities.admin_user import AdminUser
from app.domain.entities.admin_user import AdminRole as DomainAdminRole
from app.domain.entities.order import OrderStatus
from app.domain.entities.quotation import QuotationStatus
from app.domain.exceptions.order_exceptions import (
    InvalidOrderStatusTransitionError,
    OrderNotFoundError,
)
from app.domain.exceptions.quotation_exceptions import (
    QuotationExpiredError,
    QuotationNotFoundError,
)
from app.infrastructure.auth.dependencies import AdminRole, require_admin_role
from app.infrastructure.auth.password_hasher import hash_password
from app.infrastructure.database.models import (
    AdminUserModel,
    CustomerModel,
    FreightModel,
    OrderModel,
    PaymentModel,
    QuotationModel,
)
from app.infrastructure.database.session import get_session
from app.infrastructure.repositories.admin_user_repository_impl import (
    SQLAlchemyAdminUserRepository,
)
from app.infrastructure.repositories.order_repository_impl import (
    SQLAlchemyOrderRepository,
)
from app.infrastructure.repositories.quotation_repository_impl import (
    SQLAlchemyQuotationRepository,
)

logger = logging.getLogger(__name__)

router = APIRouter(tags=["admin"])

# Mapeamento de roles do JWT (string usada no DTO/token) para roles do domínio.
# ADMIN_MASTER e ADMIN → SUPER_ADMIN e ADMIN respectivamente.
# Roles funcionais (VENDEDOR, GERENTES) são persistidos como OPERATOR no domínio.
_JWT_ROLE_TO_DOMAIN_ROLE: Dict[str, DomainAdminRole] = {
    "admin_master": DomainAdminRole.SUPER_ADMIN,
    "admin": DomainAdminRole.ADMIN,
    "vendedor": DomainAdminRole.OPERATOR,
    "gerente_producao": DomainAdminRole.OPERATOR,
    "gerente_logistica": DomainAdminRole.OPERATOR,
}


# ---------------------------------------------------------------------------
# Helpers de construção de services
# ---------------------------------------------------------------------------


def _build_quotation_service(session: AsyncSession) -> QuotationService:
    return QuotationService(
        quotation_repo=SQLAlchemyQuotationRepository(session),
        pricing_service=PricingService(),
    )


def _build_order_service(session: AsyncSession) -> OrderService:
    return OrderService(
        order_repo=SQLAlchemyOrderRepository(session),
        quotation_repo=SQLAlchemyQuotationRepository(session),
    )


# ---------------------------------------------------------------------------
# Quotations
# ---------------------------------------------------------------------------


@router.get(
    "/admin/quotations",
    response_model=QuotationAdminListResponse,
    summary="Listar todas as cotações (admin)",
    description=(
        "Lista cotações com filtro opcional por status. "
        "Retorna email do cliente em cada item para facilitar triagem."
    ),
)
async def list_quotations_admin(
    status_filter: Optional[str] = Query(
        None,
        alias="status",
        description="Filtrar por status: pending | approved | rejected | expired",
    ),
    limit: int = Query(20, ge=1, le=100),
    offset: int = Query(0, ge=0),
    admin: dict = Depends(require_admin_role(AdminRole.VENDEDOR)),
    session: AsyncSession = Depends(get_session),
) -> QuotationAdminListResponse:
    """VENDEDOR, ADMIN e ADMIN_MASTER podem listar cotações."""
    # Valida e converte status_filter
    quotation_status: Optional[QuotationStatus] = None
    if status_filter:
        try:
            quotation_status = QuotationStatus(status_filter.lower())
        except ValueError:
            valid = [s.value for s in QuotationStatus]
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Status inválido: '{status_filter}'. Aceitos: {valid}",
            )

    # Query com join para trazer email do cliente
    query = (
        select(QuotationModel, CustomerModel.email.label("customer_email"))
        .join(CustomerModel, QuotationModel.customer_id == CustomerModel.id)
        .order_by(QuotationModel.data_cotacao.desc())
    )
    if quotation_status:
        query = query.where(QuotationModel.status == quotation_status)

    # Contar total antes de paginar
    count_query = select(func.count()).select_from(
        query.subquery()
    )
    total_result = await session.execute(count_query)
    total = total_result.scalar_one()

    # Paginar
    paginated = query.limit(limit).offset(offset)
    rows = await session.execute(paginated)

    items: List[QuotationAdminResponse] = []
    for row in rows:
        q: QuotationModel = row[0]
        customer_email: str = row[1]
        items.append(
            QuotationAdminResponse(
                id=q.id,
                customer_id=q.customer_id,
                customer_email=customer_email,
                product_id=q.product_id,
                quantity=q.quantity,
                cep=q.cep,
                valor_produto=q.valor_produto_cents / 100,
                valor_frete=q.valor_frete_cents / 100,
                valor_total=(q.valor_produto_cents + q.valor_frete_cents) / 100,
                status=q.status.value,
                data_cotacao=q.data_cotacao,
                expires_at=q.expires_at,
            )
        )

    return QuotationAdminListResponse(
        items=items,
        total=total,
        limit=limit,
        offset=offset,
    )


@router.get(
    "/admin/quotations/{quotation_id}",
    response_model=QuotationAdminResponse,
    summary="Detalhe de cotação (admin)",
)
async def get_quotation_admin(
    quotation_id: str,
    admin: dict = Depends(require_admin_role(AdminRole.VENDEDOR)),
    session: AsyncSession = Depends(get_session),
) -> QuotationAdminResponse:
    """Retorna detalhes de uma cotação com email do cliente."""
    result = await session.execute(
        select(QuotationModel, CustomerModel.email.label("customer_email"))
        .join(CustomerModel, QuotationModel.customer_id == CustomerModel.id)
        .where(QuotationModel.id == quotation_id)
    )
    row = result.one_or_none()
    if row is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Cotação '{quotation_id}' não encontrada.",
        )

    q: QuotationModel = row[0]
    customer_email: str = row[1]

    return QuotationAdminResponse(
        id=q.id,
        customer_id=q.customer_id,
        customer_email=customer_email,
        product_id=q.product_id,
        quantity=q.quantity,
        cep=q.cep,
        valor_produto=q.valor_produto_cents / 100,
        valor_frete=q.valor_frete_cents / 100,
        valor_total=(q.valor_produto_cents + q.valor_frete_cents) / 100,
        status=q.status.value,
        data_cotacao=q.data_cotacao,
        expires_at=q.expires_at,
    )


@router.patch(
    "/admin/quotations/{quotation_id}/approve",
    response_model=QuotationResponse,
    summary="Aprovar cotação (ADMIN+)",
)
async def approve_quotation(
    quotation_id: str,
    request: ApproveQuotationAdminRequest,
    admin: dict = Depends(require_admin_role(AdminRole.ADMIN)),
    session: AsyncSession = Depends(get_session),
) -> QuotationResponse:
    """Aprova cotação com status PENDING. Exige role ADMIN ou ADMIN_MASTER."""
    admin_id: str = admin["sub"]

    logger.info(
        "admin_approving_quotation",
        extra={
            "quotation_id": quotation_id,
            "admin_id": admin_id,
            "admin_role": admin.get("role"),
            "notes": request.notes,
        },
    )

    service = _build_quotation_service(session)
    try:
        quotation = await service.approve_quotation(
            quotation_id=quotation_id,
            admin_id=admin_id,
        )
    except QuotationNotFoundError:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Cotação '{quotation_id}' não encontrada.",
        )
    except QuotationExpiredError:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Cotação expirada. Não é possível aprovar.",
        )
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(exc),
        )

    logger.info(
        "admin_quotation_approved",
        extra={"quotation_id": quotation_id, "admin_id": admin_id},
    )

    return QuotationResponse.from_entity(quotation)


@router.patch(
    "/admin/quotations/{quotation_id}/reject",
    summary="Rejeitar cotação (ADMIN+)",
    response_model=dict,
)
async def reject_quotation(
    quotation_id: str,
    request: RejectQuotationAdminRequest,
    admin: dict = Depends(require_admin_role(AdminRole.ADMIN)),
    session: AsyncSession = Depends(get_session),
) -> dict:
    """Rejeita cotação com status PENDING. Exige role ADMIN ou ADMIN_MASTER."""
    admin_id: str = admin["sub"]

    logger.info(
        "admin_rejecting_quotation",
        extra={
            "quotation_id": quotation_id,
            "admin_id": admin_id,
            "admin_role": admin.get("role"),
            "reason": request.reason,
        },
    )

    service = _build_quotation_service(session)
    try:
        await service.reject_quotation(
            quotation_id=quotation_id,
            admin_id=admin_id,
        )
    except QuotationNotFoundError:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Cotação '{quotation_id}' não encontrada.",
        )
    except QuotationExpiredError:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Cotação expirada. Não é possível rejeitar.",
        )
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(exc),
        )

    logger.info(
        "admin_quotation_rejected",
        extra={
            "quotation_id": quotation_id,
            "admin_id": admin_id,
            "reason": request.reason,
        },
    )

    return {"success": True}


# ---------------------------------------------------------------------------
# Orders
# ---------------------------------------------------------------------------


@router.get(
    "/admin/orders",
    response_model=OrderAdminListResponse,
    summary="Listar todos os pedidos (admin)",
)
async def list_orders_admin(
    status_filter: Optional[str] = Query(
        None,
        alias="status",
        description=(
            "Filtrar por status: pending | confirmed | processing | shipped | "
            "delivered | cancelled"
        ),
    ),
    limit: int = Query(20, ge=1, le=100),
    offset: int = Query(0, ge=0),
    admin: dict = Depends(
        require_admin_role(AdminRole.GERENTE_PRODUCAO)
    ),
    session: AsyncSession = Depends(get_session),
) -> OrderAdminListResponse:
    """GERENTE_PRODUCAO, GERENTE_LOGISTICA, ADMIN e ADMIN_MASTER podem listar pedidos."""
    order_status: Optional[OrderStatus] = None
    if status_filter:
        try:
            order_status = OrderStatus(status_filter.lower())
        except ValueError:
            valid = [s.value for s in OrderStatus]
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Status inválido: '{status_filter}'. Aceitos: {valid}",
            )

    query = (
        select(
            OrderModel,
            CustomerModel.email.label("customer_email"),
            PaymentModel.status.label("payment_status"),
            FreightModel.status.label("freight_status"),
        )
        .join(CustomerModel, OrderModel.customer_id == CustomerModel.id)
        .outerjoin(PaymentModel, OrderModel.id == PaymentModel.order_id)
        .outerjoin(FreightModel, OrderModel.id == FreightModel.order_id)
        .order_by(OrderModel.data_pedido.desc())
    )
    if order_status:
        query = query.where(OrderModel.status == order_status)

    count_query = select(func.count()).select_from(query.subquery())
    total_result = await session.execute(count_query)
    total = total_result.scalar_one()

    paginated = query.limit(limit).offset(offset)
    rows = await session.execute(paginated)

    items: List[OrderAdminResponse] = []
    for row in rows:
        o: OrderModel = row[0]
        customer_email: str = row[1]
        payment_status = row[2]
        freight_status = row[3]
        items.append(
            OrderAdminResponse(
                id=o.id,
                quotation_id=o.quotation_id,
                customer_id=o.customer_id,
                customer_email=customer_email,
                total=o.total_cents / 100,
                status=o.status.value,
                data_pedido=o.data_pedido,
                updated_at=o.updated_at,
                observacoes=o.observacoes,
                payment_status=payment_status.value if payment_status else None,
                freight_status=freight_status.value if freight_status else None,
            )
        )

    return OrderAdminListResponse(
        items=items,
        total=total,
        limit=limit,
        offset=offset,
    )


@router.get(
    "/admin/orders/{order_id}",
    response_model=OrderAdminResponse,
    summary="Detalhe de pedido (admin)",
)
async def get_order_admin(
    order_id: str,
    admin: dict = Depends(require_admin_role(AdminRole.GERENTE_PRODUCAO)),
    session: AsyncSession = Depends(get_session),
) -> OrderAdminResponse:
    """Retorna detalhes de pedido com status de pagamento e frete."""
    result = await session.execute(
        select(
            OrderModel,
            CustomerModel.email.label("customer_email"),
            PaymentModel.status.label("payment_status"),
            FreightModel.status.label("freight_status"),
        )
        .join(CustomerModel, OrderModel.customer_id == CustomerModel.id)
        .outerjoin(PaymentModel, OrderModel.id == PaymentModel.order_id)
        .outerjoin(FreightModel, OrderModel.id == FreightModel.order_id)
        .where(OrderModel.id == order_id)
    )
    row = result.one_or_none()
    if row is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Pedido '{order_id}' não encontrado.",
        )

    o: OrderModel = row[0]
    customer_email: str = row[1]
    payment_status = row[2]
    freight_status = row[3]

    return OrderAdminResponse(
        id=o.id,
        quotation_id=o.quotation_id,
        customer_id=o.customer_id,
        customer_email=customer_email,
        total=o.total_cents / 100,
        status=o.status.value,
        data_pedido=o.data_pedido,
        updated_at=o.updated_at,
        observacoes=o.observacoes,
        payment_status=payment_status.value if payment_status else None,
        freight_status=freight_status.value if freight_status else None,
    )


@router.patch(
    "/admin/orders/{order_id}/status",
    response_model=OrderResponse,
    summary="Atualizar status de pedido (ADMIN+)",
)
async def update_order_status(
    order_id: str,
    request: UpdateOrderStatusAdminRequest,
    admin: dict = Depends(require_admin_role(AdminRole.ADMIN)),
    session: AsyncSession = Depends(get_session),
) -> OrderResponse:
    """Avança o status do pedido. Exige role ADMIN ou ADMIN_MASTER."""
    admin_id: str = admin["sub"]

    logger.info(
        "admin_updating_order_status",
        extra={
            "order_id": order_id,
            "new_status": request.status,
            "admin_id": admin_id,
            "admin_role": admin.get("role"),
            "notes": request.notes,
        },
    )

    try:
        new_status = OrderStatus(request.status)
    except ValueError:
        valid = [s.value for s in OrderStatus]
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Status inválido: '{request.status}'. Aceitos: {valid}",
        )

    service = _build_order_service(session)
    try:
        order = await service.update_order_status(
            order_id=order_id,
            new_status=new_status,
            admin_id=admin_id,
        )
    except OrderNotFoundError:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Pedido '{order_id}' não encontrado.",
        )
    except InvalidOrderStatusTransitionError as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=str(exc),
        )

    logger.info(
        "admin_order_status_updated",
        extra={
            "order_id": order_id,
            "new_status": order.status.value,
            "admin_id": admin_id,
        },
    )

    return OrderResponse.from_entity(order)


# ---------------------------------------------------------------------------
# Reports / Analytics
# ---------------------------------------------------------------------------


@router.get(
    "/admin/reports/dashboard",
    response_model=DashboardReportResponse,
    summary="KPIs do dashboard administrativo",
)
async def get_dashboard_report(
    admin: dict = Depends(require_admin_role(AdminRole.VENDEDOR)),
    session: AsyncSession = Depends(get_session),
) -> DashboardReportResponse:
    """Retorna métricas agregadas para o painel administrativo."""
    # Totais de cotações por status
    quotation_counts_result = await session.execute(
        select(QuotationModel.status, func.count(QuotationModel.id))
        .group_by(QuotationModel.status)
    )
    quotation_counts: dict[str, int] = {
        row[0].value: row[1] for row in quotation_counts_result
    }

    total_quotations = sum(quotation_counts.values())
    approved_count = quotation_counts.get("approved", 0)
    pending_count = quotation_counts.get("pending", 0)
    conversion_rate = (
        approved_count / total_quotations if total_quotations > 0 else 0.0
    )

    # Receita total: pedidos CONFIRMED, PROCESSING, SHIPPED ou DELIVERED
    revenue_statuses = [
        OrderStatus.CONFIRMED,
        OrderStatus.PROCESSING,
        OrderStatus.SHIPPED,
        OrderStatus.DELIVERED,
    ]
    revenue_result = await session.execute(
        select(func.coalesce(func.sum(OrderModel.total_cents), 0)).where(
            OrderModel.status.in_(revenue_statuses)
        )
    )
    total_revenue_cents: int = revenue_result.scalar_one()

    # Pedidos em trânsito (SHIPPED)
    shipped_result = await session.execute(
        select(func.count(OrderModel.id)).where(
            OrderModel.status == OrderStatus.SHIPPED
        )
    )
    shipments_in_transit: int = shipped_result.scalar_one()

    # Média de dias entre criação e entrega
    delivered_result = await session.execute(
        select(OrderModel.data_pedido, OrderModel.updated_at).where(
            OrderModel.status == OrderStatus.DELIVERED
        )
    )
    delivered_rows = delivered_result.all()
    if delivered_rows:
        total_days = sum(
            (row.updated_at - row.data_pedido).total_seconds() / 86400
            for row in delivered_rows
        )
        average_delivery_days = round(total_days / len(delivered_rows), 2)
    else:
        average_delivery_days = 0.0

    return DashboardReportResponse(
        total_quotations=total_quotations,
        approved_quotations=approved_count,
        rejected_quotations=quotation_counts.get("rejected", 0),
        pending_quotations=pending_count,
        conversion_rate=round(conversion_rate, 4),
        total_revenue=round(total_revenue_cents / 100, 2),
        pending_approvals=pending_count,
        shipments_in_transit=shipments_in_transit,
        average_delivery_days=average_delivery_days,
    )


@router.get(
    "/admin/reports/quotations",
    response_model=QuotationReportResponse,
    summary="Relatório detalhado de cotações",
)
async def get_quotation_report(
    start_date: Optional[datetime] = Query(None, description="Data inicial (ISO 8601)"),
    end_date: Optional[datetime] = Query(None, description="Data final (ISO 8601)"),
    status_filter: Optional[str] = Query(
        None,
        alias="status",
        description="Filtrar por status: pending | approved | rejected | expired",
    ),
    admin: dict = Depends(require_admin_role(AdminRole.VENDEDOR)),
    session: AsyncSession = Depends(get_session),
) -> QuotationReportResponse:
    """Relatório de cotações com filtros opcionais de período e status."""
    # Valida status_filter
    quotation_status: Optional[QuotationStatus] = None
    if status_filter:
        try:
            quotation_status = QuotationStatus(status_filter.lower())
        except ValueError:
            valid = [s.value for s in QuotationStatus]
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Status inválido: '{status_filter}'. Aceitos: {valid}",
            )

    # Base query
    base_filter = []
    if start_date:
        base_filter.append(QuotationModel.data_cotacao >= start_date)
    if end_date:
        base_filter.append(QuotationModel.data_cotacao <= end_date)
    if quotation_status:
        base_filter.append(QuotationModel.status == quotation_status)

    # Contagem por status
    counts_result = await session.execute(
        select(QuotationModel.status, func.count(QuotationModel.id))
        .where(*base_filter)
        .group_by(QuotationModel.status)
    )
    by_status: dict[str, int] = {
        row[0].value: row[1] for row in counts_result
    }

    total = sum(by_status.values())

    # Soma e média dos valores totais
    agg_result = await session.execute(
        select(
            func.coalesce(
                func.sum(
                    QuotationModel.valor_produto_cents + QuotationModel.valor_frete_cents
                ),
                0,
            ).label("total_cents"),
            func.coalesce(
                func.avg(
                    QuotationModel.valor_produto_cents + QuotationModel.valor_frete_cents
                ),
                0,
            ).label("avg_cents"),
        ).where(*base_filter)
    )
    agg_row = agg_result.one()
    total_value = round(float(agg_row.total_cents) / 100, 2)
    average_value = round(float(agg_row.avg_cents) / 100, 2)

    return QuotationReportResponse(
        total=total,
        by_status=by_status,
        average_value=average_value,
        total_value=total_value,
        start_date=start_date,
        end_date=end_date,
    )


# ---------------------------------------------------------------------------
# Admin Users
# ---------------------------------------------------------------------------


@router.post(
    "/admin/users",
    response_model=AdminUserResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Criar usuário admin (ADMIN_MASTER only)",
)
async def create_admin_user(
    request: CreateAdminUserRequest,
    admin: dict = Depends(require_admin_role(AdminRole.ADMIN_MASTER)),
    session: AsyncSession = Depends(get_session),
) -> AdminUserResponse:
    """Cria novo usuário administrativo. Exclusivo para ADMIN_MASTER."""
    admin_id: str = admin["sub"]

    logger.info(
        "admin_creating_user",
        extra={
            "new_user_email": request.email,
            "new_user_role": request.role,
            "created_by": admin_id,
        },
    )

    repo = SQLAlchemyAdminUserRepository(session)

    if await repo.exists_by_email(request.email):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Usuário com email '{request.email}' já existe.",
        )

    # Mapeia role JWT string → DomainAdminRole (ADMIN_MASTER → SUPER_ADMIN, etc.)
    domain_role = _JWT_ROLE_TO_DOMAIN_ROLE.get(request.role)
    if domain_role is None:
        # Não deve ocorrer pois o DTO valida o Literal — defesa extra
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Role inválido: '{request.role}'.",
        )

    senha_hash = hash_password(request.password)

    new_admin = AdminUser.create(
        nome=request.nome,
        email=request.email,
        role=domain_role,
        senha_hash=senha_hash,
    )

    try:
        persisted = await repo.create(new_admin)
    except ValueError as exc:
        # Repositório lança ValueError se email duplicado (race condition)
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=str(exc),
        )

    logger.info(
        "admin_user_created",
        extra={
            "new_user_id": persisted.id,
            "new_user_email": persisted.email.value,
            "new_user_role": persisted.role.value,
            "created_by": admin_id,
        },
    )

    return AdminUserResponse(
        id=persisted.id,
        nome=persisted.nome,
        email=persisted.email.value,
        role=persisted.role.value,
        ativo=persisted.ativo,
        ultimo_login=persisted.ultimo_login,
        created_at=persisted.created_at,
        updated_at=persisted.updated_at,
    )


@router.get(
    "/admin/users",
    response_model=List[AdminUserResponse],
    summary="Listar usuários administrativos (ADMIN_MASTER only)",
)
async def list_admin_users(
    admin: dict = Depends(require_admin_role(AdminRole.ADMIN_MASTER)),
    session: AsyncSession = Depends(get_session),
) -> List[AdminUserResponse]:
    """Lista todos os usuários administrativos do sistema."""
    result = await session.execute(
        select(AdminUserModel).order_by(AdminUserModel.created_at.asc())
    )
    models = result.scalars().all()

    return [
        AdminUserResponse(
            id=m.id,
            nome=m.nome,
            email=m.email,
            role=m.role.value,
            ativo=m.ativo,
            ultimo_login=m.ultimo_login,
            created_at=m.created_at,
            updated_at=m.updated_at,
        )
        for m in models
    ]


@router.patch(
    "/admin/users/{user_id}/role",
    response_model=AdminUserResponse,
    summary="Atualizar role de usuário admin (ADMIN_MASTER only)",
)
async def update_admin_user_role(
    user_id: str,
    request: UpdateAdminUserRoleRequest,
    admin: dict = Depends(require_admin_role(AdminRole.ADMIN_MASTER)),
    session: AsyncSession = Depends(get_session),
) -> AdminUserResponse:
    """Altera o role de um usuário administrativo. Exclusivo para ADMIN_MASTER."""
    admin_id: str = admin["sub"]

    if admin_id == user_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Administrador não pode alterar seu próprio role.",
        )

    logger.info(
        "admin_updating_user_role",
        extra={
            "target_user_id": user_id,
            "new_role": request.role,
            "changed_by": admin_id,
        },
    )

    repo = SQLAlchemyAdminUserRepository(session)
    target = await repo.find_by_id(user_id)
    if target is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Usuário admin '{user_id}' não encontrado.",
        )

    new_domain_role = _JWT_ROLE_TO_DOMAIN_ROLE.get(request.role)
    if new_domain_role is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Role inválido: '{request.role}'.",
        )

    target.role = new_domain_role
    target.updated_at = datetime.utcnow()

    updated = await repo.update(target)

    logger.info(
        "admin_user_role_updated",
        extra={
            "target_user_id": user_id,
            "new_role": updated.role.value,
            "changed_by": admin_id,
        },
    )

    return AdminUserResponse(
        id=updated.id,
        nome=updated.nome,
        email=updated.email.value,
        role=updated.role.value,
        ativo=updated.ativo,
        ultimo_login=updated.ultimo_login,
        created_at=updated.created_at,
        updated_at=updated.updated_at,
    )
