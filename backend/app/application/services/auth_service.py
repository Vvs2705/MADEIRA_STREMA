"""Service de autenticação — criação de clientes e login de admins.

Responsabilidades:
- Cadastrar novo cliente B2B (sem senha — usa Google OAuth).
- Autenticar admin por email + senha (bcrypt).
- Gerar tokens JWT via JWTService.
- Validar tokens para autorização.
"""

import logging

from app.domain.entities.customer import Customer
from app.domain.entities.admin_user import AdminUser, AdminRole
from app.domain.repositories.customer_repository import CustomerRepository
from app.domain.repositories.admin_user_repository import AdminUserRepository
from app.domain.exceptions.customer_exceptions import (
    CustomerAlreadyExistsError,
    CustomerNotFoundError,
)
from app.domain.value_objects.jwt_token import JWTToken
from app.infrastructure.auth.jwt_service import JWTService
from app.infrastructure.auth.password_hasher import verify_password

logger = logging.getLogger(__name__)


class AuthenticationError(Exception):
    """Credenciais inválidas — não revela qual campo está errado (timing-safe)."""

    def __init__(self) -> None:
        super().__init__("Credenciais inválidas.")


class AdminNotActiveError(Exception):
    """Admin existe mas está desativado."""

    def __init__(self, email: str) -> None:
        super().__init__(f"Conta administrativa desativada: '{email}'.")


class AuthService:
    """Orquestra autenticação e cadastro de usuários.

    Args:
        customer_repo: Repositório de clientes.
        admin_repo: Repositório de admins.
        jwt_service: Serviço de geração/validação de tokens.
    """

    def __init__(
        self,
        customer_repo: CustomerRepository,
        admin_repo: AdminUserRepository,
        jwt_service: JWTService,
    ) -> None:
        self._customer_repo = customer_repo
        self._admin_repo = admin_repo
        self._jwt = jwt_service

    async def create_customer(
        self,
        cpf: str,
        email: str,
        nome: str,
        cep: str,
        telefone: str,
    ) -> Customer:
        """Cadastra novo cliente B2B com validação de unicidade.

        Args:
            cpf: CPF normalizado (11 dígitos).
            email: Email de contato.
            nome: Nome completo ou razão social.
            cep: CEP de entrega padrão (8 dígitos).
            telefone: Telefone com DDD (10-11 dígitos).

        Returns:
            Customer criado e persistido.

        Raises:
            CustomerAlreadyExistsError: Se CPF ou email já cadastrado.
        """
        logger.info(
            "registering_customer",
            extra={
                "email_domain": email.split("@")[-1] if "@" in email else "?",
                # Nunca logar CPF ou email completo
            },
        )

        if await self._customer_repo.exists_by_cpf(cpf):
            raise CustomerAlreadyExistsError("CPF", cpf[-3:] + "***")

        if await self._customer_repo.exists_by_email(email):
            raise CustomerAlreadyExistsError("email", email)

        customer = Customer.create(
            cpf=cpf,
            nome=nome,
            email=email,
            cep=cep,
            telefone=telefone,
        )
        persisted = await self._customer_repo.create(customer)

        logger.info(
            "customer_registered",
            extra={"customer_id": persisted.id},
        )
        return persisted

    async def authenticate_admin(
        self, email: str, password: str
    ) -> tuple[AdminUser, JWTToken]:
        """Autentica usuário admin por email + senha.

        Args:
            email: Email do admin.
            password: Senha em plain text (comparada via bcrypt).

        Returns:
            Tupla (AdminUser, JWTToken) em caso de sucesso.

        Raises:
            AuthenticationError: Se credenciais inválidas (timing-safe, sem detalhe).
            AdminNotActiveError: Se conta desativada.
        """
        logger.info(
            "admin_login_attempt",
            extra={"email_domain": email.split("@")[-1] if "@" in email else "?"},
        )

        admin = await self._admin_repo.find_by_email(email.lower())

        # Executa verify_password mesmo se admin=None para resistir a timing attacks
        # Hash fixo dummy (invalido, nunca casa) para mitigacao de timing — nao e credencial.
        dummy_hash = "$2b$12$invalidhashtopreventtimingattacks000000000000000000000"  # nosemgrep: generic.secrets.security.detected-bcrypt-hash
        stored_hash = admin.senha_hash if admin else dummy_hash
        password_valid = verify_password(password, stored_hash)

        if admin is None or not password_valid:
            logger.warning(
                "admin_login_failed",
                extra={"reason": "invalid_credentials"},
            )
            raise AuthenticationError()

        if not admin.ativo:
            raise AdminNotActiveError(email)

        admin.update_last_login()
        await self._admin_repo.update(admin)

        token = self._jwt.create_admin_token(
            admin_id=admin.id, role=admin.role.value
        )

        logger.info(
            "admin_login_success",
            extra={"admin_id": admin.id, "role": admin.role.value},
        )
        return admin, token

    async def validate_admin_token(self, token: str) -> dict:
        """Decodifica e valida token de admin.

        Returns:
            Payload JWT decodificado.

        Raises:
            jwt.PyJWTError: Se token inválido ou expirado.
        """
        return self._jwt.decode_admin_token(token)

    async def validate_customer_token(self, token: str) -> dict:
        """Decodifica e valida token de customer.

        Returns:
            Payload JWT decodificado.

        Raises:
            jwt.PyJWTError: Se token inválido ou expirado.
        """
        return self._jwt.decode_customer_token(token)

    async def get_customer_by_email(self, email: str) -> Customer:
        """Busca customer por email (usado pelo Google OAuth callback).

        Raises:
            CustomerNotFoundError: Se não encontrado.
        """
        customer = await self._customer_repo.find_by_email(email.lower())
        if customer is None:
            raise CustomerNotFoundError(email)
        return customer

    def create_customer_token(self, customer_id: str) -> JWTToken:
        """Gera token JWT para customer autenticado via OAuth."""
        return self._jwt.create_customer_token(customer_id)
