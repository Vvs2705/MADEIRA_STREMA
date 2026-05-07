"""Hashing de senhas com bcrypt via passlib.

Regras:
- Nunca armazenar senha em plain text.
- Nunca logar o hash (nem em DEBUG).
- Custo padrão do passlib bcrypt: 12 rounds — adequado para 2026.
"""

from passlib.context import CryptContext

_ctx = CryptContext(schemes=["bcrypt"], deprecated="auto")


def hash_password(plain: str) -> str:
    """Retorna hash bcrypt da senha. Nunca logar o retorno."""
    return _ctx.hash(plain)


def verify_password(plain: str, hashed: str) -> bool:
    """Compara senha em plain text contra hash armazenado.

    Retorna True se a senha for correta, False caso contrário.
    Timing-safe internamente pelo passlib.
    """
    return _ctx.verify(plain, hashed)
