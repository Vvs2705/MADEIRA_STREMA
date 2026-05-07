"""Configuração de sessão assíncrona do SQLAlchemy.

Usa asyncpg como driver para PostgreSQL em produção.
Testes usam aiosqlite com SQLite em memória.
"""

import logging
from typing import AsyncGenerator

from sqlalchemy.ext.asyncio import (
    AsyncSession,
    async_sessionmaker,
    create_async_engine,
)

from app.core.config import settings

logger = logging.getLogger(__name__)

engine = create_async_engine(
    settings.DATABASE_URL,
    echo=settings.DEBUG,           # Loga SQL apenas em desenvolvimento
    pool_pre_ping=True,            # Valida conexão antes de usar do pool
    pool_size=10,
    max_overflow=20,
    pool_recycle=3600,             # Recicla conexões a cada 1h
)

AsyncSessionLocal = async_sessionmaker(
    bind=engine,
    class_=AsyncSession,
    expire_on_commit=False,        # Evita lazy-load após commit
    autoflush=False,
    autocommit=False,
)


async def get_session() -> AsyncGenerator[AsyncSession, None]:
    """Dependency injection do FastAPI — provê sessão por request.

    Usa context manager para garantir rollback em caso de exceção.

    Yields:
        AsyncSession pronta para uso.
    """
    async with AsyncSessionLocal() as session:
        try:
            yield session
            await session.commit()
        except Exception:
            await session.rollback()
            raise
        finally:
            await session.close()
