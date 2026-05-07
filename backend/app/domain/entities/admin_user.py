"""Entidade AdminUser — usuário administrativo do sistema Strema.

Regras de negócio:
- Senha nunca é armazenada em plain text (sempre bcrypt).
- Role determina permissões: SUPER_ADMIN > ADMIN > OPERATOR.
- ultimo_login é atualizado a cada autenticação bem-sucedida.
- AdminUser não pode se auto-remover ou rebaixar seu próprio role.
"""

from __future__ import annotations

import uuid
from dataclasses import dataclass, field
from datetime import datetime
from enum import Enum

from app.domain.value_objects.email import Email


class AdminRole(str, Enum):
    """Níveis de acesso do usuário administrativo."""

    SUPER_ADMIN = "super_admin"   # Acesso total, gestão de outros admins
    ADMIN = "admin"               # Gestão de pedidos, cotações, clientes
    OPERATOR = "operator"         # Visualização e atualização de status


# Hierarquia de roles (maior valor = mais permissões)
_ROLE_HIERARCHY = {
    AdminRole.OPERATOR: 1,
    AdminRole.ADMIN: 2,
    AdminRole.SUPER_ADMIN: 3,
}


@dataclass
class AdminUser:
    """Usuário administrativo com controle de acesso por role.

    Attributes:
        id: UUID único.
        nome: Nome completo do administrador.
        email: Email de login (Value Object).
        role: Nível de acesso.
        senha_hash: Hash bcrypt da senha.
        ativo: Se o usuário pode efetuar login.
        ultimo_login: Timestamp do último login bem-sucedido.
        created_at: Timestamp de criação.
        updated_at: Timestamp da última atualização.
    """

    nome: str
    email: Email
    role: AdminRole
    senha_hash: str
    id: str = field(default_factory=lambda: str(uuid.uuid4()))
    ativo: bool = True
    ultimo_login: datetime | None = None
    created_at: datetime = field(default_factory=datetime.utcnow)
    updated_at: datetime = field(default_factory=datetime.utcnow)

    def __post_init__(self) -> None:
        if not self.nome or not self.nome.strip():
            raise ValueError("Nome do administrador não pode ser vazio.")
        if not self.senha_hash:
            raise ValueError(
                "senha_hash não pode ser vazio. Use PasswordHasher.hash() antes de criar AdminUser."
            )

    @classmethod
    def create(
        cls,
        nome: str,
        email: str,
        role: AdminRole,
        senha_hash: str,
    ) -> AdminUser:
        """Factory method para criar novo usuário administrativo.

        A senha DEVE ser hasheada antes de chamar este método.

        Args:
            nome: Nome completo.
            email: Email de login.
            role: Nível de acesso inicial.
            senha_hash: Hash bcrypt gerado pelo PasswordHasher.

        Returns:
            Nova instância de AdminUser.
        """
        return cls(
            nome=nome.strip(),
            email=Email(email),
            role=role,
            senha_hash=senha_hash,
        )

    def update_last_login(self) -> None:
        """Registra timestamp do login bem-sucedido."""
        self.ultimo_login = datetime.utcnow()
        self.updated_at = datetime.utcnow()

    def change_role(self, new_role: AdminRole, changed_by: AdminUser) -> None:
        """Altera o role do usuário.

        Args:
            new_role: Novo role a ser atribuído.
            changed_by: Admin que está realizando a mudança (deve ser SUPER_ADMIN).

        Raises:
            PermissionError: Se o executor não tem permissão para alterar roles.
        """
        if changed_by.role != AdminRole.SUPER_ADMIN:
            raise PermissionError(
                f"Apenas SUPER_ADMIN pode alterar roles. "
                f"'{changed_by.email}' tem role '{changed_by.role}'."
            )
        if changed_by.id == self.id:
            raise PermissionError("Administrador não pode alterar seu próprio role.")
        self.role = new_role
        self.updated_at = datetime.utcnow()

    def deactivate(self, deactivated_by: AdminUser) -> None:
        """Desativa o usuário administrativo."""
        if deactivated_by.id == self.id:
            raise PermissionError("Administrador não pode se auto-desativar.")
        self.ativo = False
        self.updated_at = datetime.utcnow()

    def has_permission(self, required_role: AdminRole) -> bool:
        """Verifica se o usuário tem permissão igual ou superior ao role requerido."""
        return _ROLE_HIERARCHY[self.role] >= _ROLE_HIERARCHY[required_role]

    def __repr__(self) -> str:
        return (
            f"AdminUser(id='{self.id}', "
            f"email='{self.email}', "
            f"role='{self.role}', "
            f"ativo={self.ativo})"
        )
