"""Base declarativa do SQLAlchemy.

Todos os models devem herdar de `Base` para que o Alembic
consiga detectar o schema automaticamente com autogenerate.
"""

from sqlalchemy.orm import DeclarativeBase


class Base(DeclarativeBase):
    """Base declarativa compartilhada por todos os models SQLAlchemy."""
    pass
